import { ConsultationStatus } from '../models/Consultation';
import { PrescriptionStatus } from '../models/Prescription';

export enum ValidationErrorCode {
  INVALID_CONSULTATION_STATUS = 'INVALID_CONSULTATION_STATUS',
  INVALID_PRESCRIPTION_STATUS = 'INVALID_PRESCRIPTION_STATUS',
  INVALID_TRANSITION = 'INVALID_TRANSITION',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  CONSULTATION_NOT_FOUND = 'CONSULTATION_NOT_FOUND',
  PRESCRIPTION_NOT_FOUND = 'PRESCRIPTION_NOT_FOUND',
  INVALID_STATE = 'INVALID_STATE',
  USER_NOT_FOUND = 'USER_NOT_FOUND',
}

export interface ValidationError {
  code: ValidationErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export interface ValidationResult<T = void> {
  success: boolean;
  error?: ValidationError;
  data?: T;
}

export type ConsultationAction = 
  | 'create'
  | 'pay'
  | 'accept'
  | 'start_consultation'
  | 'send_message'
  | 'create_prescription'
  | 'complete'
  | 'cancel'
  | 'refund';

export type PrescriptionAction =
  | 'create'
  | 'submit_for_review'
  | 'review_approve'
  | 'review_reject'
  | 'pay'
  | 'dispense'
  | 'cancel'
  | 'refund';

export const CONSULTATION_STATUS_TRANSITIONS: Record<ConsultationStatus, ConsultationStatus[]> = {
  pending_payment: ['paid', 'cancelled'],
  paid: ['waiting_doctor', 'cancelled', 'refund_pending'],
  waiting_doctor: ['in_consultation', 'cancelled', 'refund_pending'],
  in_consultation: ['doctor_reviewing', 'cancelled'],
  doctor_reviewing: ['completed', 'cancelled'],
  completed: ['refund_pending'],
  cancelled: ['refunded'],
  refund_pending: ['refunded', 'paid'],
  refunded: [],
};

export const PRESCRIPTION_STATUS_TRANSITIONS: Record<PrescriptionStatus, PrescriptionStatus[]> = {
  draft: ['pending_review', 'cancelled'],
  pending_review: ['reviewed', 'draft', 'cancelled'],
  reviewed: ['pending_payment', 'cancelled'],
  pending_payment: ['paid', 'cancelled'],
  paid: ['dispensed', 'refunded'],
  dispensed: ['refunded'],
  cancelled: ['refunded'],
  refunded: [],
};

export const CONSULTATION_ACTION_REQUIRED_STATUS: Record<ConsultationAction, ConsultationStatus[]> = {
  create: [],
  pay: ['pending_payment'],
  accept: ['paid'],
  start_consultation: ['waiting_doctor'],
  send_message: ['in_consultation', 'doctor_reviewing'],
  create_prescription: ['in_consultation', 'doctor_reviewing', 'completed'],
  complete: ['doctor_reviewing'],
  cancel: ['pending_payment', 'paid', 'waiting_doctor', 'in_consultation', 'doctor_reviewing'],
  refund: ['completed', 'paid', 'waiting_doctor'],
};

export const PRESCRIPTION_ACTION_REQUIRED_STATUS: Record<PrescriptionAction, PrescriptionStatus[]> = {
  create: [],
  submit_for_review: ['draft'],
  review_approve: ['pending_review'],
  review_reject: ['pending_review'],
  pay: ['pending_payment'],
  dispense: ['paid'],
  cancel: ['draft', 'pending_review', 'reviewed', 'pending_payment'],
  refund: ['paid', 'dispensed'],
};

export const PRESCRIPTION_TO_CONSULTATION_STATUS_MAP: Record<PrescriptionStatus, ConsultationStatus[]> = {
  draft: ['in_consultation', 'doctor_reviewing', 'completed'],
  pending_review: ['in_consultation', 'doctor_reviewing', 'completed'],
  reviewed: ['in_consultation', 'doctor_reviewing', 'completed'],
  pending_payment: ['in_consultation', 'doctor_reviewing', 'completed'],
  paid: ['in_consultation', 'doctor_reviewing', 'completed'],
  dispensed: ['completed'],
  cancelled: ['in_consultation', 'doctor_reviewing', 'completed'],
  refunded: ['completed', 'refunded'],
};

export function canTransitionConsultation(
  currentStatus: ConsultationStatus,
  nextStatus: ConsultationStatus
): boolean {
  const allowedTransitions = CONSULTATION_STATUS_TRANSITIONS[currentStatus];
  return allowedTransitions?.includes(nextStatus) || false;
}

export function canTransitionPrescription(
  currentStatus: PrescriptionStatus,
  nextStatus: PrescriptionStatus
): boolean {
  const allowedTransitions = PRESCRIPTION_STATUS_TRANSITIONS[currentStatus];
  return allowedTransitions?.includes(nextStatus) || false;
}

export function validateConsultationAction(
  currentStatus: ConsultationStatus,
  action: ConsultationAction
): ValidationResult {
  const requiredStatuses = CONSULTATION_ACTION_REQUIRED_STATUS[action];
  
  if (!requiredStatuses || requiredStatuses.length === 0) {
    return { success: true };
  }
  
  if (requiredStatuses.includes(currentStatus)) {
    return { success: true };
  }
  
  return {
    success: false,
    error: {
      code: ValidationErrorCode.INVALID_CONSULTATION_STATUS,
      message: `问诊状态 ${currentStatus} 不允许执行操作 ${action}`,
      details: {
        currentStatus,
        action,
        requiredStatuses,
      },
    },
  };
}

export function validatePrescriptionAction(
  currentStatus: PrescriptionStatus,
  action: PrescriptionAction
): ValidationResult {
  const requiredStatuses = PRESCRIPTION_ACTION_REQUIRED_STATUS[action];
  
  if (!requiredStatuses || requiredStatuses.length === 0) {
    return { success: true };
  }
  
  if (requiredStatuses.includes(currentStatus)) {
    return { success: true };
  }
  
  return {
    success: false,
    error: {
      code: ValidationErrorCode.INVALID_PRESCRIPTION_STATUS,
      message: `处方状态 ${currentStatus} 不允许执行操作 ${action}`,
      details: {
        currentStatus,
        action,
        requiredStatuses,
      },
    },
  };
}

export function validatePrescriptionToConsultationStatus(
  prescriptionStatus: PrescriptionStatus,
  consultationStatus: ConsultationStatus
): ValidationResult {
  const allowedConsultationStatuses = PRESCRIPTION_TO_CONSULTATION_STATUS_MAP[prescriptionStatus];
  
  if (!allowedConsultationStatuses || allowedConsultationStatuses.length === 0) {
    return { success: true };
  }
  
  if (allowedConsultationStatuses.includes(consultationStatus)) {
    return { success: true };
  }
  
  return {
    success: false,
    error: {
      code: ValidationErrorCode.INVALID_STATE,
      message: `处方状态 ${prescriptionStatus} 与问诊状态 ${consultationStatus} 不匹配`,
      details: {
        prescriptionStatus,
        consultationStatus,
        allowedConsultationStatuses,
      },
    },
  };
}

export class ValidationService {
  static canTransitionConsultation = canTransitionConsultation;
  static canTransitionPrescription = canTransitionPrescription;
  static validateConsultationAction = validateConsultationAction;
  static validatePrescriptionAction = validatePrescriptionAction;
  static validatePrescriptionToConsultationStatus = validatePrescriptionToConsultationStatus;

  static getNextStatusForAction(
    action: PrescriptionAction
  ): PrescriptionStatus | null {
    const actionToStatusMap: Record<PrescriptionAction, PrescriptionStatus> = {
      create: 'draft',
      submit_for_review: 'pending_review',
      review_approve: 'reviewed',
      review_reject: 'draft',
      pay: 'paid',
      dispense: 'dispensed',
      cancel: 'cancelled',
      refund: 'refunded',
    };
    return actionToStatusMap[action] || null;
  }

  static checkPrescriptionPayable(
    prescriptionStatus: PrescriptionStatus
  ): ValidationResult {
    const payableStatuses: PrescriptionStatus[] = ['pending_payment'];
    
    if (payableStatuses.includes(prescriptionStatus)) {
      return { success: true };
    }
    
    if (prescriptionStatus === 'reviewed') {
      return {
        success: false,
        error: {
          code: ValidationErrorCode.INVALID_TRANSITION,
          message: '处方已审核通过，但需要设置为等待支付状态后才能支付',
          details: {
            currentStatus: prescriptionStatus,
            requiredAction: '处方需要先标记为 pending_payment 状态',
          },
        },
      };
    }
    
    return {
      success: false,
      error: {
        code: ValidationErrorCode.INVALID_PRESCRIPTION_STATUS,
        message: `处方状态 ${prescriptionStatus} 不允许支付`,
        details: {
          currentStatus: prescriptionStatus,
          payableStatuses,
        },
      },
    };
  }
}

export default ValidationService;
