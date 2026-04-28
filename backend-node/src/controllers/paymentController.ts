import { Request, Response } from 'express';
import { Payment, Consultation, Prescription, Patient } from '../models';
import { successResponse, errorResponse, createdResponse, calculatePagination, getPaginationParams } from '../utils/response';
import { asyncHandler } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { PaymentStatus, OrderType } from '../models/Payment';
import { PrescriptionStatus } from '../models/Prescription';
import { isDevelopment } from '../config/env';
import PrescriptionStateMachine, { PrescriptionSecurityErrorCode, createAuditLog, PrescriptionStateEventType } from '../services/prescriptionStateMachine';
import { logPaymentAttempt, validatePrescriptionPayment, PaymentValidationContext } from '../middleware/paymentGuard';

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
  
  const context: PaymentValidationContext = {
    userId: req.userId,
    userRole: req.user.role,
    orderType: orderType as any,
    prescriptionId: orderType === 'prescription' ? orderId : undefined,
    consultationId: orderType === 'consultation' ? orderId : undefined,
    ip: req.ip || req.socket.remoteAddress,
    userAgent: req.get('User-Agent'),
  };
  
  if (orderType === 'prescription') {
    const validationResult = await validatePrescriptionPayment(context);
    
    if (!validationResult.success) {
      const error = validationResult.error!;
      
      const responseDetails: Record<string, unknown> = {
        errorCode: error.code,
      };
      
      if (validationResult.context) {
        responseDetails.paymentLockStatus = validationResult.context.paymentLockStatus;
        responseDetails.reviewStatus = {
          complete: validationResult.context.reviewStatus.complete,
        };
        
        const nextAction = PrescriptionStateMachine.getNextRequiredAction(
          validationResult.context.prescription?.status as any
        );
        if (nextAction) {
          responseDetails.nextRequiredAction = nextAction;
        }
        
        const statusDisplay = PrescriptionStateMachine.getStatusDisplay(
          validationResult.context.prescription?.status as any
        );
        responseDetails.currentStatus = statusDisplay;
      }
      
      if (error.suggestion) {
        responseDetails.suggestion = error.suggestion;
      }
      
      logPaymentAttempt(
        req.userId,
        req.user.role,
        'CREATE_PAYMENT',
        false,
        orderId,
        error.code,
        context.ip
      );
      
      errorResponse(res, error.userMessage, {
        statusCode: 400,
        ...responseDetails,
      });
      return;
    }
    
    if (validationResult.context?.prescription) {
      const prescription = validationResult.context.prescription as any;
      
      if (prescription.totalPrice !== amount && prescription.totalPrice !== amount / 100) {
        logPaymentAttempt(
          req.userId,
          req.user.role,
          'CREATE_PAYMENT',
          false,
          orderId,
          PrescriptionSecurityErrorCode.SECURITY_VIOLATION,
          context.ip
        );
        
        errorResponse(res, '支付金额与处方金额不匹配', {
          statusCode: 400,
          errorCode: PrescriptionSecurityErrorCode.SECURITY_VIOLATION,
        });
        return;
      }
    }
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
      logPaymentAttempt(
        req.userId,
        req.user.role,
        'CREATE_PAYMENT',
        false,
        orderId,
        PrescriptionSecurityErrorCode.PRESCRIPTION_NOT_FOUND,
        context.ip
      );
      
      errorResponse(res, '处方订单不存在', { statusCode: 404 });
      return;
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
  
  logPaymentAttempt(
    req.userId,
    req.user.role,
    'CREATE_PAYMENT',
    true,
    orderType === 'prescription' ? orderId : undefined,
    undefined,
    context.ip
  );
  
  if (isDevelopment) {
    console.log(`支付订单创建成功: ${payment.id}, 订单类型: ${orderType}, 订单ID: ${orderId}`);
  }
  
  const statusDisplay = orderType === 'prescription' && order 
    ? PrescriptionStateMachine.getStatusDisplay((order as any).status)
    : undefined;
  
  createdResponse(res, {
    payment,
    paymentUrl: `/payments/${payment.id}/process`,
    orderType,
    currentStatus: statusDisplay,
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
  
  let prescriptionStatusInfo: Record<string, unknown> | undefined;
  
  if (payment.prescriptionId) {
    const prescription = await Prescription.findById(payment.prescriptionId);
    if (prescription) {
      const statusDisplay = PrescriptionStateMachine.getStatusDisplay(prescription.status as any);
      const paymentLockStatus = PrescriptionStateMachine.getPaymentLockStatus(prescription.status as any);
      const nextAction = PrescriptionStateMachine.getNextRequiredAction(prescription.status as any);
      
      prescriptionStatusInfo = {
        status: prescription.status,
        statusDisplay,
        paymentLockStatus,
        nextRequiredAction: nextAction,
      };
    }
  }
  
  successResponse(res, { 
    payment,
    prescriptionStatusInfo,
  });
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
  const ip = req.ip || req.socket.remoteAddress;
  const userAgent = req.get('User-Agent');
  
  const payment = await Payment.findById(id)
    .populate('prescription');
  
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
  
  if (payment.orderType === 'prescription' && payment.prescriptionId) {
    const context: PaymentValidationContext = {
      userId: req.userId,
      userRole: req.user.role,
      orderType: 'prescription',
      prescriptionId: payment.prescriptionId.toString(),
      ip,
      userAgent,
    };
    
    const validationResult = await validatePrescriptionPayment(context);
    
    if (!validationResult.success) {
      const error = validationResult.error!;
      
      logPaymentAttempt(
        req.userId,
        req.user.role,
        'PROCESS_PAYMENT',
        false,
        payment.prescriptionId.toString(),
        error.code,
        ip
      );
      
      const responseDetails: Record<string, unknown> = {
        errorCode: error.code,
      };
      
      if (validationResult.context) {
        responseDetails.paymentLockStatus = validationResult.context.paymentLockStatus;
        responseDetails.reviewStatus = {
          complete: validationResult.context.reviewStatus.complete,
        };
        
        const nextAction = PrescriptionStateMachine.getNextRequiredAction(
          validationResult.context.prescription?.status as any
        );
        if (nextAction) {
          responseDetails.nextRequiredAction = nextAction;
        }
        
        const statusDisplay = PrescriptionStateMachine.getStatusDisplay(
          validationResult.context.prescription?.status as any
        );
        responseDetails.currentStatus = statusDisplay;
      }
      
      errorResponse(res, error.userMessage, {
        statusCode: 400,
        ...responseDetails,
      });
      return;
    }
    
    if (payment.prescription) {
      const prescription = payment.prescription as any;
      
      const auditLog = createAuditLog(
        'PAY',
        payment.prescriptionId.toString(),
        req.userId,
        req.user.role,
        prescription.status,
        'paid' as PrescriptionStatus,
        ip,
        userAgent
      );
      
      if (isDevelopment) {
        console.log('[PAYMENT AUDIT]', JSON.stringify(auditLog, null, 2));
      }
    }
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
        
        logPaymentAttempt(
          req.userId,
          req.user.role,
          'PROCESS_PAYMENT',
          true,
          payment.prescriptionId.toString(),
          undefined,
          ip
        );
      }
    }
    
    const statusDisplay = payment.prescription 
      ? PrescriptionStateMachine.getStatusDisplay('paid')
      : undefined;
    
    successResponse(res, { 
      payment,
      currentStatus: statusDisplay,
      nextAction: payment.orderType === 'prescription' 
        ? { action: '等待发药', description: '药师将尽快为您发药' }
        : undefined,
    }, { message: '支付成功' });
  } else {
    payment.status = 'failed';
    payment.failureReason = '支付失败';
    payment.failedAt = new Date();
    await payment.save();
    
    logPaymentAttempt(
      req.userId,
      req.user.role,
      'PROCESS_PAYMENT',
      false,
      payment.prescriptionId?.toString(),
      undefined,
      ip
    );
    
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
  const ip = req.ip || req.socket.remoteAddress;
  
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
  
  if (payment.orderType === 'prescription' && payment.prescriptionId) {
    const prescription = await Prescription.findById(payment.prescriptionId);
    if (prescription) {
      prescription.status = 'refunded';
      await prescription.save();
      
      logPaymentAttempt(
        req.userId,
        req.user.role,
        'REFUND',
        true,
        payment.prescriptionId.toString(),
        undefined,
        ip
      );
      
      const auditLog = createAuditLog(
        'REFUND',
        payment.prescriptionId.toString(),
        req.userId,
        req.user.role,
        'paid',
        'refunded',
        ip,
        req.get('User-Agent'),
        { refundAmount, reason }
      );
      
      if (isDevelopment) {
        console.log('[REFUND AUDIT]', JSON.stringify(auditLog, null, 2));
      }
    }
  }
  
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

export const getPaymentStatusInfo = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { prescriptionId } = req.params;
  
  if (!prescriptionId) {
    errorResponse(res, '缺少处方ID', { statusCode: 400 });
    return;
  }
  
  const prescription = await Prescription.findById(prescriptionId);
  
  if (!prescription) {
    errorResponse(res, '处方不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== (prescription as any).patientId.toString()) {
      errorResponse(res, '无权访问该处方', { statusCode: 403 });
      return;
    }
  }
  
  const currentStatus = prescription.status as PrescriptionStatus;
  
  const statusDisplay = PrescriptionStateMachine.getStatusDisplay(currentStatus);
  const paymentLockStatus = PrescriptionStateMachine.getPaymentLockStatus(currentStatus);
  const nextAction = PrescriptionStateMachine.getNextRequiredAction(currentStatus);
  const reviewComplete = PrescriptionStateMachine.REVIEW_COMPLETE_STATUSES.includes(currentStatus);
  
  let paymentInfo: Record<string, unknown> | undefined;
  if ((prescription as any).paymentId) {
    const payment = await Payment.findById((prescription as any).paymentId);
    if (payment) {
      paymentInfo = {
        id: payment.id,
        status: payment.status,
        amount: payment.amount,
        paidAt: payment.paidAt,
        transactionId: payment.transactionId,
      };
    }
  }
  
  const response: Record<string, unknown> = {
    prescriptionId,
    currentStatus,
    statusDisplay,
    paymentLockStatus,
    nextRequiredAction: nextAction,
    reviewComplete,
    isPayable: PrescriptionStateMachine.PAYABLE_STATUSES.includes(currentStatus),
    isPaymentLocked: PrescriptionStateMachine.PAYMENT_LOCKED_STATUSES.includes(currentStatus),
    paymentInfo,
  };
  
  if (paymentLockStatus.locked) {
    response.unlockInstructions = getUnlockInstructions(currentStatus);
  }
  
  successResponse(res, response);
});

function getUnlockInstructions(status: PrescriptionStatus): { steps: string[]; responsibleRole: string } {
  switch (status) {
    case 'draft':
      return {
        steps: [
          '医生需要将处方提交审核',
          '药师审核处方',
          '审核通过后解锁支付入口',
        ],
        responsibleRole: 'doctor',
      };
    case 'pending_review':
      return {
        steps: [
          '药师正在审核处方，请耐心等待',
          '审核通过后解锁支付入口',
        ],
        responsibleRole: 'pharmacist',
      };
    case 'reviewed':
      return {
        steps: [
          '点击"准备支付"按钮解锁支付入口',
          '或联系药师协助解锁',
        ],
        responsibleRole: 'patient',
      };
    default:
      return {
        steps: [],
        responsibleRole: 'system',
      };
  }
}
