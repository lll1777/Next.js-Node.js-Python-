import { Router } from 'express';
import {
  createPayment,
  getPaymentById,
  getPayments,
  processPayment,
  requestRefund,
  getPaymentMethods,
  getPaymentStatusInfo,
} from '../controllers/paymentController';
import { authenticate, requirePatient } from '../middleware/auth';
import { createPaymentGlobalGuard } from '../middleware/paymentGuard';

const router = Router();

router.use(authenticate);

router.get('/methods', getPaymentMethods);

router.route('/')
  .get(getPayments)
  .post(requirePatient, createPaymentGlobalGuard(), createPayment);

router.get('/status/:prescriptionId', getPaymentStatusInfo);

router.route('/:id')
  .get(getPaymentById);

router.post('/:id/process', requirePatient, createPaymentGlobalGuard(), processPayment);
router.post('/:id/refund', requirePatient, requestRefund);

export default router;
