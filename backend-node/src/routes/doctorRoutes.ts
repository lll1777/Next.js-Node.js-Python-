import { Router } from 'express';
import { Doctor, Department, Consultation } from '../models';
import { successResponse, errorResponse, getPaginationParams, calculatePagination } from '../utils/response';
import { asyncHandler } from '../middleware/errorHandler';
import { authenticate, optionalAuth } from '../middleware/auth';

const router = Router();

router.get('/', optionalAuth, asyncHandler(async (req, res): Promise<void> => {
  const { page, limit, skip } = getPaginationParams(req.query as { page?: string; limit?: string });
  const { department, specialization, online } = req.query;
  
  const filter: Record<string, unknown> = {};
  
  if (department) {
    filter.department = department;
  }
  
  if (specialization) {
    filter.specialization = { $in: [specialization] };
  }
  
  if (online === 'true') {
    filter.isOnline = true;
  }
  
  const [doctors, total] = await Promise.all([
    Doctor.find(filter)
      .sort({ rating: -1, reviewCount: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user'),
    Doctor.countDocuments(filter),
  ]);
  
  const pagination = calculatePagination(page, limit, total);
  
  successResponse(res, { doctors, pagination });
}));

router.get('/departments', optionalAuth, asyncHandler(async (_req, res): Promise<void> => {
  const departments = await Department.findAllActive();
  
  successResponse(res, { departments });
}));

router.get('/:id', optionalAuth, asyncHandler(async (req, res): Promise<void> => {
  const { id } = req.params;
  
  const doctor = await Doctor.findById(id).populate('user');
  
  if (!doctor) {
    errorResponse(res, '医生不存在', { statusCode: 404 });
    return;
  }
  
  const consultationCount = await Consultation.countDocuments({
    doctorId: doctor.id,
    status: 'completed',
  });
  
  successResponse(res, {
    doctor,
    stats: {
      consultationCount,
      rating: doctor.rating,
      reviewCount: doctor.reviewCount,
    },
  });
}));

router.get('/:id/slots', optionalAuth, asyncHandler(async (req, res): Promise<void> => {
  const { id } = req.params;
  const { date } = req.query;
  
  const doctor = await Doctor.findById(id);
  
  if (!doctor) {
    errorResponse(res, '医生不存在', { statusCode: 404 });
    return;
  }
  
  let slots = doctor.availableSlots;
  
  if (date) {
    const targetDate = new Date(date as string);
    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);
    
    slots = slots.filter(slot => {
      const slotDate = new Date(slot.date);
      return slotDate >= targetDate && slotDate < nextDay;
    });
  }
  
  successResponse(res, { slots });
}));

export default router;
