import { Router } from 'express';
import authRoutes from './authRoutes';
import consultationRoutes from './consultationRoutes';
import prescriptionRoutes from './prescriptionRoutes';
import medicineRoutes from './medicineRoutes';
import paymentRoutes from './paymentRoutes';
import doctorRoutes from './doctorRoutes';
import { successResponse } from '../utils/response';

const router = Router();

router.get('/health', (_req, res) => {
  successResponse(res, {
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/consultations', consultationRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/medicines', medicineRoutes);
router.use('/payments', paymentRoutes);
router.use('/doctors', doctorRoutes);

export default router;
