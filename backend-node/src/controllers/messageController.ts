import { Request, Response } from 'express';
import { Message, Consultation, Patient, Doctor } from '../models';
import { successResponse, errorResponse, calculatePagination, getPaginationParams } from '../utils/response';
import { asyncHandler } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { MessageType } from '../models/Message';
import { isDevelopment } from '../config/env';

export const getMessages = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { consultationId } = req.params;
  const { page, limit, skip } = getPaginationParams(req.query as { page?: string; limit?: string });
  const { before } = req.query;
  
  const consultation = await Consultation.findById(consultationId);
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== consultation.patientId.toString()) {
      errorResponse(res, '无权访问该问诊的消息', { statusCode: 403 });
      return;
    }
  } else if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (!doctor || doctor.id !== consultation.doctorId.toString()) {
      errorResponse(res, '无权访问该问诊的消息', { statusCode: 403 });
      return;
    }
  } else if (req.user.role !== 'admin') {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  const filter: Record<string, unknown> = { consultationId };
  
  if (before) {
    filter.createdAt = { $lt: new Date(before as string) };
  }
  
  const [messages, total] = await Promise.all([
    Message.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('sender'),
    Message.countDocuments({ consultationId }),
  ]);
  
  const sortedMessages = messages.reverse();
  
  if (req.userId) {
    await Message.markAsRead(consultationId, req.userId);
  }
  
  const pagination = calculatePagination(page, limit, total);
  
  successResponse(res, { messages: sortedMessages, pagination });
});

export const sendMessage = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { consultationId } = req.params;
  const { type, content, attachments, replyTo } = req.body;
  
  if (!content && (!attachments || attachments.length === 0)) {
    errorResponse(res, '消息内容或附件不能为空', { statusCode: 400 });
    return;
  }
  
  const consultation = await Consultation.findById(consultationId);
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== consultation.patientId.toString()) {
      errorResponse(res, '无权在该问诊中发送消息', { statusCode: 403 });
      return;
    }
  } else if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (!doctor || doctor.id !== consultation.doctorId.toString()) {
      errorResponse(res, '无权在该问诊中发送消息', { statusCode: 403 });
      return;
    }
  } else {
    errorResponse(res, '只有患者和医生可以发送消息', { statusCode: 403 });
    return;
  }
  
  if (!['in_consultation', 'doctor_reviewing'].includes(consultation.status)) {
    errorResponse(res, '当前状态无法发送消息', { statusCode: 400 });
    return;
  }
  
  const message = await Message.create({
    consultationId,
    senderId: req.userId,
    senderRole: req.user.role,
    type: (type as MessageType) || 'text',
    content: content || '',
    attachments: attachments || [],
    readBy: [req.userId],
    replyTo,
  });
  
  await message.populate('sender');
  
  if (isDevelopment) {
    console.log(`消息发送: ${consultationId} - ${req.user.name}`);
  }
  
  successResponse(res, { message }, { message: '消息发送成功' });
});

export const markAsRead = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { consultationId } = req.params;
  const { messageIds } = req.body;
  
  const count = await Message.markAsRead(consultationId, req.userId, messageIds);
  
  successResponse(res, { markedCount: count }, { message: '消息已标记为已读' });
});

export const getUnreadCount = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  let consultationIds: string[] = [];
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (patient) {
      const consultations = await Consultation.find({ patientId: patient.id }).select('_id');
      consultationIds = consultations.map(c => c.id);
    }
  } else if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (doctor) {
      const consultations = await Consultation.find({ doctorId: doctor.id }).select('_id');
      consultationIds = consultations.map(c => c.id);
    }
  }
  
  if (consultationIds.length === 0) {
    successResponse(res, { totalUnread: 0, consultations: [] });
    return;
  }
  
  const unreadCounts: { consultationId: string; unreadCount: number }[] = [];
  
  for (const consultationId of consultationIds) {
    const count = await Message.getUnreadCount(consultationId, req.userId);
    if (count > 0) {
      unreadCounts.push({ consultationId, unreadCount: count });
    }
  }
  
  const totalUnread = unreadCounts.reduce((sum, item) => sum + item.unreadCount, 0);
  
  successResponse(res, { totalUnread, consultations: unreadCounts });
});

export const getLatestMessage = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { consultationId } = req.params;
  
  const consultation = await Consultation.findById(consultationId);
  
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
  
  const latestMessage = await Message.findOne({ consultationId })
    .sort({ createdAt: -1 })
    .populate('sender');
  
  successResponse(res, { latestMessage });
});
