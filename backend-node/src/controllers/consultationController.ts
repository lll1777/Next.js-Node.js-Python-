import { Request, Response } from 'express';
import { Consultation, Patient, Doctor, Payment, User, Prescription } from '../models';
import { successResponse, errorResponse, createdResponse, calculatePagination, getPaginationParams } from '../utils/response';
import { asyncHandler } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { ConsultationStatus } from '../models/Consultation';
import { isDevelopment } from '../config/env';
import axios from 'axios';
import { env } from '../config/env';

export const createConsultation = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  if (req.user.role !== 'patient') {
    errorResponse(res, '只有患者可以发起问诊', { statusCode: 403 });
    return;
  }
  
  const { doctorId, type, chiefComplaint, symptoms, symptomDuration, medicalRecords, attachments } = req.body;
  
  if (!doctorId || !type || !chiefComplaint) {
    errorResponse(res, '请提供医生ID、问诊类型和主诉', { statusCode: 400 });
    return;
  }
  
  const doctor = await Doctor.findById(doctorId).populate('user');
  
  if (!doctor) {
    errorResponse(res, '医生不存在', { statusCode: 404 });
    return;
  }
  
  const patient = await Patient.findOne({ userId: req.userId });
  
  if (!patient) {
    errorResponse(res, '患者信息不存在', { statusCode: 404 });
    return;
  }
  
  let triageResult = null;
  
  if (symptoms && symptoms.length > 0) {
    try {
      const triageResponse = await axios.post(`${env.PYTHON_API_URL}/api/triage/analyze`, {
        symptoms,
        duration: symptomDuration,
      });
      
      if (triageResponse.data?.success && triageResponse.data?.data) {
        triageResult = triageResponse.data.data;
      }
    } catch (error) {
      if (isDevelopment) {
        console.log('分诊服务不可用，跳过分诊');
      }
    }
  }
  
  const consultationFee = doctor.consultationFee || 2000;
  
  const consultation = await Consultation.create({
    patientId: patient.id,
    doctorId: doctor.id,
    status: 'pending_payment' as ConsultationStatus,
    type,
    chiefComplaint,
    symptoms: symptoms || [],
    symptomDuration,
    triageResult,
    medicalRecords: medicalRecords || [],
    attachments: attachments || [],
    consultationFee,
  });
  
  createdResponse(res, {
    consultation: {
      ...consultation.toJSON(),
      patient: patient.toJSON(),
      doctor: doctor.toJSON(),
    },
  }, '问诊创建成功，请完成支付');
});

export const getConsultations = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { page, limit, skip } = getPaginationParams(req.query as { page?: string; limit?: string });
  const { status, doctorId, patientId } = req.query;
  
  const filter: Record<string, unknown> = {};
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient) {
      errorResponse(res, '患者信息不存在', { statusCode: 404 });
      return;
    }
    filter.patientId = patient.id;
  } else if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (!doctor) {
      errorResponse(res, '医生信息不存在', { statusCode: 404 });
      return;
    }
    filter.doctorId = doctor.id;
  } else if (req.user.role === 'admin') {
    if (doctorId) filter.doctorId = doctorId;
    if (patientId) filter.patientId = patientId;
  } else {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  if (status) {
    filter.status = status;
  }
  
  const [consultations, total] = await Promise.all([
    Consultation.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('patient')
      .populate('doctor')
      .populate('prescription'),
    Consultation.countDocuments(filter),
  ]);
  
  const pagination = calculatePagination(page, limit, total);
  
  successResponse(res, { consultations, pagination });
});

export const getConsultationById = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  
  const consultation = await Consultation.findById(id)
    .populate('patient')
    .populate('doctor')
    .populate('prescription')
    .populate('medicalRecord')
    .populate('payment');
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== consultation.patientId.toString()) {
      errorResponse(res, '无权访问该问诊', { statusCode: 403 });
      return;
    }
  } else if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (!doctor || doctor.id !== consultation.doctorId.toString()) {
      errorResponse(res, '无权访问该问诊', { statusCode: 403 });
      return;
    }
  } else if (req.user.role !== 'admin') {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  successResponse(res, { consultation });
});

export const updateConsultationStatus = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  const { status } = req.body;
  
  if (!status) {
    errorResponse(res, '请提供状态', { statusCode: 400 });
    return;
  }
  
  const consultation = await Consultation.findById(id);
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  const validTransitions: Record<string, string[]> = {
    pending_payment: ['paid', 'cancelled'],
    paid: ['waiting_doctor', 'cancelled'],
    waiting_doctor: ['in_consultation', 'cancelled', 'refund_pending'],
    in_consultation: ['doctor_reviewing', 'completed'],
    doctor_reviewing: ['completed'],
    completed: ['refund_pending'],
    cancelled: [],
    refund_pending: ['refunded'],
    refunded: [],
  };
  
  if (!validTransitions[consultation.status]?.includes(status)) {
    errorResponse(res, `无法从状态 ${consultation.status} 转换到 ${status}`, { statusCode: 400 });
    return;
  }
  
  if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (!doctor || doctor.id !== consultation.doctorId.toString()) {
      errorResponse(res, '无权操作该问诊', { statusCode: 403 });
      return;
    }
    
    if (!['in_consultation', 'doctor_reviewing', 'completed'].includes(status)) {
      errorResponse(res, '医生无权执行此操作', { statusCode: 403 });
      return;
    }
  } else if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== consultation.patientId.toString()) {
      errorResponse(res, '无权操作该问诊', { statusCode: 403 });
      return;
    }
    
    if (!['cancelled', 'refund_pending'].includes(status)) {
      errorResponse(res, '患者无权执行此操作', { statusCode: 403 });
      return;
    }
  } else if (req.user.role !== 'admin') {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  const updatedConsultation = await Consultation.updateStatus(id, status as ConsultationStatus);
  
  successResponse(res, { consultation: updatedConsultation }, { message: '状态更新成功' });
});

export const cancelConsultation = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  const { reason } = req.body;
  
  const consultation = await Consultation.findById(id);
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== consultation.patientId.toString()) {
      errorResponse(res, '无权操作该问诊', { statusCode: 403 });
      return;
    }
  } else if (req.user.role !== 'admin') {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  if (!['pending_payment', 'paid', 'waiting_doctor'].includes(consultation.status)) {
    errorResponse(res, '当前状态无法取消问诊', { statusCode: 400 });
    return;
  }
  
  consultation.status = 'cancelled';
  consultation.cancellationReason = reason;
  consultation.cancelledAt = new Date();
  await consultation.save();
  
  successResponse(res, { consultation }, { message: '问诊已取消' });
});

export const requestRefund = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  const { reason } = req.body;
  
  if (!reason) {
    errorResponse(res, '请提供退款原因', { statusCode: 400 });
    return;
  }
  
  const consultation = await Consultation.findById(id);
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== consultation.patientId.toString()) {
      errorResponse(res, '无权操作该问诊', { statusCode: 403 });
      return;
    }
  } else {
    errorResponse(res, '只有患者可以申请退款', { statusCode: 403 });
    return;
  }
  
  if (!['completed'].includes(consultation.status)) {
    errorResponse(res, '当前状态无法申请退款', { statusCode: 400 });
    return;
  }
  
  consultation.status = 'refund_pending';
  consultation.refundReason = reason;
  await consultation.save();
  
  successResponse(res, { consultation }, { message: '退款申请已提交，等待审核' });
});

export const payConsultation = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  const { paymentMethod } = req.body;
  
  const consultation = await Consultation.findById(id);
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  if (consultation.status !== 'pending_payment') {
    errorResponse(res, '当前状态无法支付', { statusCode: 400 });
    return;
  }
  
  const patient = await Patient.findOne({ userId: req.userId });
  
  if (!patient || patient.id !== consultation.patientId.toString()) {
    errorResponse(res, '无权支付该问诊', { statusCode: 403 });
    return;
  }
  
  const payment = await Payment.create({
    orderId: consultation.id,
    orderType: 'consultation',
    consultationId: consultation.id,
    payerId: req.userId,
    payerRole: 'patient',
    amount: consultation.consultationFee,
    status: 'paid',
    paymentMethod: paymentMethod || 'alipay',
    paidAt: new Date(),
  });
  
  consultation.status = 'paid';
  consultation.paymentId = payment.id;
  await consultation.save();
  
  successResponse(res, { consultation, payment }, { message: '支付成功' });
});
