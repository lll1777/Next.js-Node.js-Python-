import { Router } from 'express';
import {
  createConsultation,
  getConsultations,
  getConsultationById,
  updateConsultationStatus,
  cancelConsultation,
  requestRefund,
  payConsultation,
} from '../controllers/consultationController';
import {
  getMessages,
  sendMessage,
  markAsRead,
  getUnreadCount,
  getLatestMessage,
} from '../controllers/messageController';
import { authenticate, requirePatient, requirePatientOrDoctor } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.route('/')
  .get(getConsultations)
  .post(requirePatient, createConsultation);

router.get('/unread-count', getUnreadCount);

router.route('/:id')
  .get(getConsultationById)
  .put(requirePatientOrDoctor, updateConsultationStatus);

router.post('/:id/cancel', requirePatient, cancelConsultation);
router.post('/:id/refund', requirePatient, requestRefund);
router.post('/:id/pay', requirePatient, payConsultation);

router.route('/:consultationId/messages')
  .get(requirePatientOrDoctor, getMessages)
  .post(requirePatientOrDoctor, sendMessage);

router.post('/:consultationId/messages/read', requirePatientOrDoctor, markAsRead);
router.get('/:consultationId/messages/latest', requirePatientOrDoctor, getLatestMessage);

export default router;
