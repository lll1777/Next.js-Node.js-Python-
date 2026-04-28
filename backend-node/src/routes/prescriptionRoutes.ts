import { Router } from 'express';
import {
  createPrescription,
  getPrescriptions,
  getPrescriptionById,
  submitForReview,
  reviewPrescription,
  dispensePrescription,
  cancelPrescription,
  getMedicineRecommendations,
  setPendingPayment,
} from '../controllers/prescriptionController';
import { authenticate, requireDoctor, requirePharmacist, requirePatientOrDoctor, requirePatientOrPharmacist } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.post('/recommend', requireDoctor, getMedicineRecommendations);

router.route('/')
  .get(getPrescriptions)
  .post(requireDoctor, createPrescription);

router.route('/:id')
  .get(getPrescriptionById);

router.post('/:id/submit', requireDoctor, submitForReview);
router.post('/:id/review', requirePharmacist, reviewPrescription);
router.post('/:id/set-pending-payment', requirePatientOrPharmacist, setPendingPayment);
router.post('/:id/dispense', requirePharmacist, dispensePrescription);
router.post('/:id/cancel', requirePatientOrDoctor, cancelPrescription);

export default router;
