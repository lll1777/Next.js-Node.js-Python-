import { Router } from 'express';
import {
  createPayment,
  getPaymentById,
  getPayments,
  processPayment,
  requestRefund,
  getPaymentMethods,
} from '../controllers/paymentController';
import { authenticate, requirePatient } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/methods', getPaymentMethods);

router.route('/')
  .get(getPayments)
  .post(requirePatient, createPayment);

router.route('/:id')
  .get(getPaymentById);

router.post('/:id/process', requirePatient, processPayment);
router.post('/:id/refund', requirePatient, requestRefund);

export default router;
