import { Request, Response } from 'express';
import { Payment, Consultation, Prescription, Patient } from '../models';
import { successResponse, errorResponse, createdResponse, calculatePagination, getPaginationParams } from '../utils/response';
import { asyncHandler } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { PaymentStatus, OrderType } from '../models/Payment';
import { isDevelopment } from '../config/env';
import ValidationService, { PrescriptionAction, ValidationErrorCode } from '../services/validationService';

export const createPayment = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { orderId, orderType, amount, paymentMethod } = req.body;
  
  if (!orderId || !orderType || !amount) {
    errorResponse(res, '请提供订单ID、订单类型和金额', { statusCode: 400 });
    return;
  }
  
  if (!['consultation', 'prescription', 'service'].includes(orderType)) {
    errorResponse(res, '无效的订单类型', { statusCode: 400 });
    return;
  }
  
  let order: Consultation | Prescription | null = null;
  
  if (orderType === 'consultation') {
    order = await Consultation.findById(orderId);
    
    if (!order) {
      errorResponse(res, '问诊订单不存在', { statusCode: 404 });
      return;
    }
    
    if (order.status !== 'pending_payment') {
      errorResponse(res, '问诊状态不允许支付', { statusCode: 400 });
      return;
    }
    
    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ userId: req.userId });
      if (!patient || patient.id !== order.patientId.toString()) {
        errorResponse(res, '无权支付该订单', { statusCode: 403 });
        return;
      }
    }
  } else if (orderType === 'prescription') {
    order = await Prescription.findById(orderId);
    
    if (!order) {
      errorResponse(res, '处方订单不存在', { statusCode: 404 });
      return;
    }
    
    const actionValidation = ValidationService.validatePrescriptionAction(
      order.status,
      'pay'
    );
    
    if (!actionValidation.success) {
      const payableStatuses = ['pending_payment'];
      let errorMessage = actionValidation.error?.message || '处方状态不允许支付';
      
      if (order.status === 'reviewed') {
        errorMessage = '处方已审核通过，但需要先设置为等待支付状态才能支付。请先调用 /prescriptions/:id/set-pending-payment 接口，或联系药师确认处方状态。';
      } else if (order.status === 'pending_review') {
        errorMessage = '处方正在药师审核中，请等待审核通过后再支付。';
      } else if (order.status === 'draft') {
        errorMessage = '处方为草稿状态，需要医生提交审核，药师审核通过后才能支付。';
      }
      
      errorResponse(res, errorMessage, { 
        statusCode: 400,
        errorCode: actionValidation.error?.code,
        details: {
          currentStatus: order.status,
          requiredStatuses: payableStatuses,
          availableActions: getPrescriptionAvailableActions(order.status)
        }
      });
      return;
    }
    
    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ userId: req.userId });
      if (!patient || patient.id !== order.patientId.toString()) {
        errorResponse(res, '无权支付该订单', { statusCode: 403 });
        return;
      }
    }
  }
  
  const payment = await Payment.create({
    orderId,
    orderType: orderType as OrderType,
    consultationId: orderType === 'consultation' ? orderId : undefined,
    prescriptionId: orderType === 'prescription' ? orderId : undefined,
    payerId: req.userId,
    payerRole: req.user.role,
    amount,
    paymentMethod: paymentMethod || 'alipay',
    status: 'pending' as PaymentStatus,
  });
  
  createdResponse(res, {
    payment,
    paymentUrl: `/payments/${payment.id}/process`,
  }, '支付订单创建成功');
});

export const getPaymentById = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  
  const payment = await Payment.findById(id)
    .populate('payer')
    .populate('consultation')
    .populate('prescription');
  
  if (!payment) {
    errorResponse(res, '支付订单不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role !== 'admin' && payment.payerId.toString() !== req.userId) {
    errorResponse(res, '无权访问该支付订单', { statusCode: 403 });
    return;
  }
  
  successResponse(res, { payment });
});

export const getPayments = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { page, limit, skip } = getPaginationParams(req.query as { page?: string; limit?: string });
  const { status, orderType } = req.query;
  
  const filter: Record<string, unknown> = {};
  
  if (req.user.role === 'patient') {
    filter.payerId = req.userId;
  } else if (req.user.role !== 'admin') {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  if (status) {
    filter.status = status;
  }
  
  if (orderType) {
    filter.orderType = orderType;
  }
  
  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('payer')
      .populate('consultation')
      .populate('prescription'),
    Payment.countDocuments(filter),
  ]);
  
  const pagination = calculatePagination(page, limit, total);
  
  successResponse(res, { payments, pagination });
});

export const processPayment = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  
  const payment = await Payment.findById(id);
  
  if (!payment) {
    errorResponse(res, '支付订单不存在', { statusCode: 404 });
    return;
  }
  
  if (payment.payerId.toString() !== req.userId && req.user.role !== 'admin') {
    errorResponse(res, '无权操作该支付订单', { statusCode: 403 });
    return;
  }
  
  if (payment.status !== 'pending') {
    errorResponse(res, '支付订单状态不允许处理', { statusCode: 400 });
    return;
  }
  
  payment.status = 'processing';
  await payment.save();
  
  if (isDevelopment) {
    console.log(`模拟支付处理: ${payment.id}, 金额: ${payment.amount}`);
  }
  
  const success = true;
  const transactionId = `TXN${Date.now()}`;
  
  if (success) {
    payment.status = 'paid';
    payment.transactionId = transactionId;
    payment.paidAt = new Date();
    await payment.save();
    
    if (payment.orderType === 'consultation' && payment.consultationId) {
      const consultation = await Consultation.findById(payment.consultationId);
      if (consultation) {
        consultation.status = 'paid';
        consultation.paymentId = payment.id;
        await consultation.save();
      }
    } else if (payment.orderType === 'prescription' && payment.prescriptionId) {
      const prescription = await Prescription.findById(payment.prescriptionId);
      if (prescription) {
        prescription.status = 'paid';
        prescription.paymentId = payment.id;
        await prescription.save();
      }
    }
    
    successResponse(res, { payment }, { message: '支付成功' });
  } else {
    payment.status = 'failed';
    payment.failureReason = '支付失败';
    payment.failedAt = new Date();
    await payment.save();
    
    errorResponse(res, '支付失败', { statusCode: 400 });
  }
});

export const requestRefund = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  const { reason, amount } = req.body;
  
  if (!reason) {
    errorResponse(res, '请提供退款原因', { statusCode: 400 });
    return;
  }
  
  const payment = await Payment.findById(id);
  
  if (!payment) {
    errorResponse(res, '支付订单不存在', { statusCode: 404 });
    return;
  }
  
  if (payment.payerId.toString() !== req.userId && req.user.role !== 'admin') {
    errorResponse(res, '无权操作该支付订单', { statusCode: 403 });
    return;
  }
  
  if (payment.status !== 'paid') {
    errorResponse(res, '只有已支付的订单可以申请退款', { statusCode: 400 });
    return;
  }
  
  const refundAmount = amount ? Math.min(amount, payment.amount) : payment.amount;
  
  payment.status = 'refunded';
  payment.refundAmount = refundAmount;
  payment.refundReason = reason;
  payment.refundedAt = new Date();
  await payment.save();
  
  successResponse(res, { payment }, { message: '退款成功' });
});

export const getPaymentMethods = asyncHandler(async (_req: AuthRequest, res: Response): Promise<void> => {
  const methods = [
    { id: 'alipay', name: '支付宝', icon: 'alipay' },
    { id: 'wechat_pay', name: '微信支付', icon: 'wechat' },
    { id: 'balance', name: '余额支付', icon: 'wallet' },
    { id: 'insurance', name: '医保支付', icon: 'insurance' },
  ];
  
  successResponse(res, { methods });
});

function getPrescriptionAvailableActions(status: string): { action: string; description: string }[] {
  const actions: { action: string; description: string }[] = [];
  
  switch (status) {
    case 'draft':
      actions.push({ action: 'submit_for_review', description: '提交审核（医生）' });
      actions.push({ action: 'cancel', description: '取消处方（医生）' });
      break;
    case 'pending_review':
      actions.push({ action: 'review_approve', description: '审核通过（药师）' });
      actions.push({ action: 'review_reject', description: '审核不通过（药师）' });
      break;
    case 'reviewed':
      actions.push({ action: 'set_pending_payment', description: '设置为等待支付（患者/药师）' });
      actions.push({ action: 'cancel', description: '取消处方（患者）' });
      break;
    case 'pending_payment':
      actions.push({ action: 'pay', description: '支付处方（患者）' });
      actions.push({ action: 'cancel', description: '取消处方（患者）' });
      break;
    case 'paid':
      actions.push({ action: 'dispense', description: '发药（药师）' });
      actions.push({ action: 'refund', description: '申请退款（患者）' });
      break;
  }
  
  return actions;
}
