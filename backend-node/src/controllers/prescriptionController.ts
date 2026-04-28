import { Request, Response } from 'express';
import { Prescription, Consultation, Doctor, Patient, Pharmacist, Payment, Medicine } from '../models';
import { successResponse, errorResponse, createdResponse, calculatePagination, getPaginationParams } from '../utils/response';
import { asyncHandler } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { PrescriptionStatus, IPrescriptionItem } from '../models/Prescription';
import { isDevelopment, env } from '../config/env';
import axios from 'axios';
import ValidationService, { PrescriptionAction, ValidationErrorCode } from '../services/validationService';

export const createPrescription = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  if (req.user.role !== 'doctor') {
    errorResponse(res, '只有医生可以开具处方', { statusCode: 403 });
    return;
  }
  
  const { consultationId, items, diagnosis, notes } = req.body;
  
  if (!consultationId || !items || items.length === 0 || !diagnosis) {
    errorResponse(res, '请提供问诊ID、药品列表和诊断', { statusCode: 400 });
    return;
  }
  
  const consultation = await Consultation.findById(consultationId);
  
  if (!consultation) {
    errorResponse(res, '问诊不存在', { statusCode: 404 });
    return;
  }
  
  const createActionValidation = ValidationService.validateConsultationAction(
    consultation.status,
    'create_prescription'
  );
  
  if (!createActionValidation.success) {
    errorResponse(res, createActionValidation.error?.message || '当前状态无法开具处方', {
      statusCode: 400,
      errorCode: createActionValidation.error?.code
    });
    return;
  }
  
  const doctor = await Doctor.findOne({ userId: req.userId });
  
  if (!doctor || doctor.id !== consultation.doctorId.toString()) {
    errorResponse(res, '无权为该问诊开具处方', { statusCode: 403 });
    return;
  }
  
  const existingPrescription = await Prescription.findOne({ consultationId });
  
  if (existingPrescription) {
    errorResponse(res, '该问诊已存在处方', { statusCode: 400 });
    return;
  }
  
  const validatedItems: IPrescriptionItem[] = [];
  let totalPrice = 0;
  
  for (const item of items) {
    if (!item.medicineId || !item.medicineName || !item.dosage || !item.frequency || !item.duration || !item.quantity) {
      errorResponse(res, '药品信息不完整', { statusCode: 400 });
      return;
    }
    
    const medicine = await Medicine.findById(item.medicineId);
    
    if (!medicine) {
      errorResponse(res, `药品 ${item.medicineName} 不存在`, { statusCode: 400 });
      return;
    }
    
    if (medicine.stock < item.quantity) {
      errorResponse(res, `药品 ${item.medicineName} 库存不足`, { statusCode: 400 });
      return;
    }
    
    const unitPrice = medicine.price;
    const itemTotalPrice = unitPrice * item.quantity;
    totalPrice += itemTotalPrice;
    
    validatedItems.push({
      medicineId: item.medicineId,
      medicineName: item.medicineName,
      genericName: medicine.genericName,
      dosage: item.dosage,
      frequency: item.frequency,
      duration: item.duration,
      quantity: item.quantity,
      unitPrice,
      totalPrice: itemTotalPrice,
      instructions: item.instructions,
      warnings: medicine.warnings,
    });
  }
  
  const patient = await Patient.findById(consultation.patientId);
  
  if (!patient) {
    errorResponse(res, '患者信息不存在', { statusCode: 404 });
    return;
  }
  
  const prescription = await Prescription.create({
    consultationId,
    patientId: patient.id,
    doctorId: doctor.id,
    status: 'draft' as PrescriptionStatus,
    items: validatedItems,
    diagnosis,
    notes,
    totalPrice,
  });
  
  consultation.prescriptionId = prescription.id;
  await consultation.save();
  
  if (isDevelopment) {
    console.log(`处方已创建: ${prescription.id}, 问诊: ${consultationId}, 状态: draft`);
  }
  
  createdResponse(res, {
    prescription,
    nextAction: 'submit_for_review',
    nextActionDescription: '提交处方供药师审核'
  }, '处方创建成功（草稿状态），请提交审核');
});

export const getPrescriptions = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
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
  } else if (req.user.role === 'pharmacist') {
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
  
  const [prescriptions, total] = await Promise.all([
    Prescription.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('doctor')
      .populate('pharmacist')
      .populate('patient'),
    Prescription.countDocuments(filter),
  ]);
  
  const pagination = calculatePagination(page, limit, total);
  
  successResponse(res, { prescriptions, pagination });
});

export const getPrescriptionById = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  
  const prescription = await Prescription.findById(id)
    .populate('doctor')
    .populate('pharmacist')
    .populate('patient')
    .populate('consultation')
    .populate('payment');
  
  if (!prescription) {
    errorResponse(res, '处方不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== prescription.patientId.toString()) {
      errorResponse(res, '无权访问该处方', { statusCode: 403 });
      return;
    }
  } else if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (!doctor || doctor.id !== prescription.doctorId.toString()) {
      errorResponse(res, '无权访问该处方', { statusCode: 403 });
      return;
    }
  } else if (!['pharmacist', 'admin'].includes(req.user.role)) {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  const nextActions = getNextAvailableActions(prescription.status, req.user.role);
  
  successResponse(res, {
    prescription,
    availableActions: nextActions,
  });
});

function getNextAvailableActions(status: PrescriptionStatus, role: string): { action: PrescriptionAction; description: string }[] {
  const actions: { action: PrescriptionAction; description: string }[] = [];
  
  if (role === 'doctor') {
    if (status === 'draft') {
      actions.push({ action: 'submit_for_review', description: '提交审核' });
      actions.push({ action: 'cancel', description: '取消处方' });
    }
  }
  
  if (role === 'pharmacist') {
    if (status === 'pending_review') {
      actions.push({ action: 'review_approve', description: '审核通过' });
      actions.push({ action: 'review_reject', description: '审核不通过' });
    }
    if (status === 'paid') {
      actions.push({ action: 'dispense', description: '发药' });
    }
  }
  
  if (role === 'patient') {
    if (status === 'pending_payment') {
      actions.push({ action: 'pay', description: '支付处方' });
    }
  }
  
  return actions;
}

export const submitForReview = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  if (req.user.role !== 'doctor') {
    errorResponse(res, '只有医生可以提交处方审核', { statusCode: 403 });
    return;
  }
  
  const { id } = req.params;
  
  const prescription = await Prescription.findById(id);
  
  if (!prescription) {
    errorResponse(res, '处方不存在', { statusCode: 404 });
    return;
  }
  
  const doctor = await Doctor.findOne({ userId: req.userId });
  
  if (!doctor || doctor.id !== prescription.doctorId.toString()) {
    errorResponse(res, '无权操作该处方', { statusCode: 403 });
    return;
  }
  
  const actionValidation = ValidationService.validatePrescriptionAction(
    prescription.status,
    'submit_for_review'
  );
  
  if (!actionValidation.success) {
    errorResponse(res, actionValidation.error?.message || '当前状态无法提交审核', {
      statusCode: 400,
      errorCode: actionValidation.error?.code
    });
    return;
  }
  
  const consultation = await Consultation.findById(prescription.consultationId);
  if (consultation) {
    const statusValidation = ValidationService.validatePrescriptionToConsultationStatus(
      'pending_review',
      consultation.status
    );
    
    if (!statusValidation.success) {
      errorResponse(res, statusValidation.error?.message || '问诊状态不允许提交处方审核', {
        statusCode: 400,
        errorCode: statusValidation.error?.code
      });
      return;
    }
  }
  
  const updatedPrescription = await Prescription.findByIdAndUpdate(
    id,
    { 
      status: 'pending_review' as PrescriptionStatus,
      updatedAt: new Date()
    },
    { new: true }
  );
  
  if (isDevelopment) {
    console.log(`处方 ${id} 已提交审核，状态: pending_review`);
  }
  
  successResponse(res, { 
    prescription: updatedPrescription,
    nextAction: '等待药师审核',
    availableActions: getNextAvailableActions('pending_review', 'pharmacist')
  }, { message: '处方已提交审核，等待药师审核' });
});

export const reviewPrescription = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  if (req.user.role !== 'pharmacist') {
    errorResponse(res, '只有药师可以审核处方', { statusCode: 403 });
    return;
  }
  
  const { id } = req.params;
  const { approved, notes } = req.body;
  
  if (approved === undefined) {
    errorResponse(res, '请提供审核结果', { statusCode: 400 });
    return;
  }
  
  const prescription = await Prescription.findById(id);
  
  if (!prescription) {
    errorResponse(res, '处方不存在', { statusCode: 404 });
    return;
  }
  
  const actionType: PrescriptionAction = approved ? 'review_approve' : 'review_reject';
  
  const actionValidation = ValidationService.validatePrescriptionAction(
    prescription.status,
    actionType
  );
  
  if (!actionValidation.success) {
    errorResponse(res, actionValidation.error?.message || '当前状态无法审核', {
      statusCode: 400,
      errorCode: actionValidation.error?.code
    });
    return;
  }
  
  const pharmacist = await Pharmacist.findOne({ userId: req.userId });
  
  if (!pharmacist) {
    errorResponse(res, '药师信息不存在', { statusCode: 404 });
    return;
  }
  
  if (approved) {
    const stockValidation = await validateMedicineStock(prescription.items as unknown as IPrescriptionItem[]);
    
    if (!stockValidation.success) {
      errorResponse(res, stockValidation.error?.message || '药品库存不足', {
        statusCode: 400,
        errorCode: stockValidation.error?.code
      });
      return;
    }
    
    prescription.status = 'reviewed' as PrescriptionStatus;
    prescription.pharmacistId = pharmacist.id;
    prescription.reviewNotes = notes;
    prescription.reviewedAt = new Date();
    await prescription.save();
    
    await prescription.populate('pharmacist');
    
    if (isDevelopment) {
      console.log(`处方 ${id} 审核通过，状态: reviewed（等待支付）`);
    }
    
    successResponse(res, {
      prescription,
      nextAction: 'pending_payment',
      nextActionDescription: '处方已审核通过，等待患者支付',
      availableActions: getNextAvailableActions('reviewed', 'patient')
    }, { message: '处方审核通过，等待患者支付' });
  } else {
    prescription.status = 'draft';
    prescription.reviewNotes = notes;
    await prescription.save();
    
    if (isDevelopment) {
      console.log(`处方 ${id} 审核不通过，退回草稿状态`);
    }
    
    successResponse(res, {
      prescription,
      nextAction: '修改处方后重新提交',
      availableActions: getNextAvailableActions('draft', 'doctor')
    }, { message: '处方审核不通过，已退回医生' });
  }
});

async function validateMedicineStock(items: IPrescriptionItem[]): Promise<{ success: boolean; error?: { message: string; code?: string } }> {
  for (const item of items) {
    const medicine = await Medicine.findById(item.medicineId);
    
    if (!medicine) {
      return {
        success: false,
        error: { message: `药品 ${item.medicineName} 不存在`, code: ValidationErrorCode.INVALID_STATE }
      };
    }
    
    if (medicine.stock < item.quantity) {
      return {
        success: false,
        error: { message: `药品 ${item.medicineName} 库存不足 (库存: ${medicine.stock}, 需要: ${item.quantity})`, code: ValidationErrorCode.INVALID_STATE }
      };
    }
  }
  
  return { success: true };
}

export const setPendingPayment = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  
  const prescription = await Prescription.findById(id);
  
  if (!prescription) {
    errorResponse(res, '处方不存在', { statusCode: 404 });
    return;
  }
  
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (!patient || patient.id !== prescription.patientId.toString()) {
      errorResponse(res, '无权操作该处方', { statusCode: 403 });
      return;
    }
  } else if (req.user.role === 'pharmacist') {
  } else if (req.user.role !== 'admin') {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  if (prescription.status !== 'reviewed') {
    errorResponse(res, '只有已审核通过的处方才能设置为等待支付', {
      statusCode: 400,
      errorCode: ValidationErrorCode.INVALID_PRESCRIPTION_STATUS
    });
    return;
  }
  
  const updatedPrescription = await Prescription.findByIdAndUpdate(
    id,
    {
      status: 'pending_payment' as PrescriptionStatus,
      updatedAt: new Date()
    },
    { new: true }
  );
  
  if (isDevelopment) {
    console.log(`处方 ${id} 状态已更新为 pending_payment（等待支付）`);
  }
  
  successResponse(res, {
    prescription: updatedPrescription,
    nextAction: 'pay',
    nextActionDescription: '支付处方费用'
  }, { message: '处方已设置为等待支付状态' });
});

export const dispensePrescription = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  if (req.user.role !== 'pharmacist') {
    errorResponse(res, '只有药师可以发药', { statusCode: 403 });
    return;
  }
  
  const { id } = req.params;
  
  const prescription = await Prescription.findById(id);
  
  if (!prescription) {
    errorResponse(res, '处方不存在', { statusCode: 404 });
    return;
  }
  
  const actionValidation = ValidationService.validatePrescriptionAction(
    prescription.status,
    'dispense'
  );
  
  if (!actionValidation.success) {
    errorResponse(res, actionValidation.error?.message || '当前状态无法发药', {
      statusCode: 400,
      errorCode: actionValidation.error?.code
    });
    return;
  }
  
  prescription.status = 'dispensed';
  prescription.dispensedAt = new Date();
  await prescription.save();
  
  for (const item of prescription.items) {
    await Medicine.findByIdAndUpdate(
      item.medicineId,
      { $inc: { stock: -item.quantity } }
    );
  }
  
  if (isDevelopment) {
    console.log(`处方 ${id} 已发药，状态: dispensed`);
  }
  
  successResponse(res, {
    prescription,
    nextAction: '处方已完成',
  }, { message: '处方已发药' });
});

export const cancelPrescription = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { id } = req.params;
  const { reason } = req.body;
  
  const prescription = await Prescription.findById(id);
  
  if (!prescription) {
    errorResponse(res, '处方不存在', { statusCode: 404 });
    return;
  }
  
  const actionValidation = ValidationService.validatePrescriptionAction(
    prescription.status,
    'cancel'
  );
  
  if (!actionValidation.success) {
    errorResponse(res, actionValidation.error?.message || '当前状态无法取消处方', {
      statusCode: 400,
      errorCode: actionValidation.error?.code
    });
    return;
  }
  
  let isAllowed = false;
  
  if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.userId });
    if (doctor && doctor.id === prescription.doctorId.toString()) {
      isAllowed = ['draft', 'pending_review'].includes(prescription.status);
    }
  } else if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.userId });
    if (patient && patient.id === prescription.patientId.toString()) {
      isAllowed = ['reviewed', 'pending_payment'].includes(prescription.status);
    }
  } else if (req.user.role === 'admin') {
    isAllowed = true;
  }
  
  if (!isAllowed) {
    errorResponse(res, '无权操作该处方', { statusCode: 403 });
    return;
  }
  
  prescription.status = 'cancelled';
  prescription.cancellationReason = reason;
  prescription.cancelledAt = new Date();
  await prescription.save();
  
  if (isDevelopment) {
    console.log(`处方 ${id} 已取消，状态: cancelled`);
  }
  
  successResponse(res, { prescription }, { message: '处方已取消' });
});

export const getMedicineRecommendations = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  if (req.user.role !== 'doctor') {
    errorResponse(res, '只有医生可以获取药品推荐', { statusCode: 403 });
    return;
  }
  
  const { diagnosis, symptoms, patientAge, patientGender } = req.body;
  
  if (!diagnosis) {
    errorResponse(res, '请提供诊断信息', { statusCode: 400 });
    return;
  }
  
  try {
    const response = await axios.post(`${env.PYTHON_API_URL}/api/medicine/recommend`, {
      diagnosis,
      symptoms: symptoms || [],
      patientAge,
      patientGender,
    });
    
    if (response.data?.success) {
      successResponse(res, response.data.data);
    } else {
      errorResponse(res, response.data?.message || '获取药品推荐失败', { statusCode: 500 });
    }
  } catch (error) {
    if (isDevelopment) {
      console.log('药品推荐服务不可用，返回空结果');
    }
    successResponse(res, { recommendations: [] });
  }
});
