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
} from '../controllers/prescriptionController';
import { authenticate, requireDoctor, requirePharmacist, requirePatientOrDoctor } from '../middleware/auth';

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
router.post('/:id/dispense', requirePharmacist, dispensePrescription);
router.post('/:id/cancel', requirePatientOrDoctor, cancelPrescription);

export default router;
