import { PrescriptionStatus } from '../models/Prescription';
import { ConsultationStatus } from '../models/Consultation';

export enum PrescriptionSecurityErrorCode {
  PRESCRIPTION_NOT_FOUND = 'PRESCRIPTION_NOT_FOUND',
  PRESCRIPTION_DRAFT = 'PRESCRIPTION_DRAFT',
  PRESCRIPTION_PENDING_REVIEW = 'PRESCRIPTION_PENDING_REVIEW',
  PRESCRIPTION_NOT_REVIEWED = 'PRESCRIPTION_NOT_REVIEWED',
  PRESCRIPTION_NOT_PAYABLE = 'PRESCRIPTION_NOT_PAYABLE',
  PRESCRIPTION_ALREADY_PAID = 'PRESCRIPTION_ALREADY_PAID',
  PRESCRIPTION_CANCELLED = 'PRESCRIPTION_CANCELLED',
  PRESCRIPTION_EXPIRED = 'PRESCRIPTION_EXPIRED',
  PRESCRIPTION_INVALID = 'PRESCRIPTION_INVALID',
  PAYMENT_LOCKED = 'PAYMENT_LOCKED',
  REVIEW_INCOMPLETE = 'REVIEW_INCOMPLETE',
  PHARMACIST_REQUIRED = 'PHARMACIST_REQUIRED',
  CONSULTATION_STATUS_INVALID = 'CONSULTATION_STATUS_INVALID',
  SECURITY_VIOLATION = 'SECURITY_VIOLATION',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export interface PrescriptionSecurityError {
  code: PrescriptionSecurityErrorCode;
  message: string;
  userMessage: string;
  details?: Record<string, unknown>;
  suggestion?: string;
}

export interface PrescriptionSecurityResult<T = void> {
  success: boolean;
  error?: PrescriptionSecurityError;
  data?: T;
}

export type PrescriptionStateEventType =
  | 'CREATE'
  | 'SUBMIT_FOR_REVIEW'
  | 'REVIEW_APPROVE'
  | 'REVIEW_REJECT'
  | 'SET_PENDING_PAYMENT'
  | 'PAY'
  | 'DISPENSE'
  | 'CANCEL'
  | 'REFUND'
  | 'EXPIRE';

export interface StateTransitionRule {
  from: PrescriptionStatus[];
  to: PrescriptionStatus;
  event: PrescriptionStateEventType;
  requiredRoles: string[];
  requiredFields?: string[];
  securityChecks?: SecurityCheckType[];
}

export type SecurityCheckType =
  | 'PHARMACIST_SIGNATURE'
  | 'PAYMENT_LOCK_RELEASE'
  | 'CONSULTATION_STATUS_CHECK'
  | 'MEDICINE_STOCK_CHECK'
  | 'PRESCRIPTION_EXPIRY_CHECK'
  | 'USER_OWNERSHIP_CHECK';

export const PRESCRIPTION_STATE_MACHINE: StateTransitionRule[] = [
  {
    from: [],
    to: 'draft',
    event: 'CREATE',
    requiredRoles: ['doctor'],
  },
  {
    from: ['draft'],
    to: 'pending_review',
    event: 'SUBMIT_FOR_REVIEW',
    requiredRoles: ['doctor'],
  },
  {
    from: ['pending_review'],
    to: 'reviewed',
    event: 'REVIEW_APPROVE',
    requiredRoles: ['pharmacist'],
    requiredFields: ['pharmacistId', 'reviewedAt'],
    securityChecks: ['PHARMACIST_SIGNATURE', 'MEDICINE_STOCK_CHECK', 'CONSULTATION_STATUS_CHECK'],
  },
  {
    from: ['pending_review'],
    to: 'draft',
    event: 'REVIEW_REJECT',
    requiredRoles: ['pharmacist'],
    requiredFields: ['reviewNotes'],
  },
  {
    from: ['reviewed'],
    to: 'pending_payment',
    event: 'SET_PENDING_PAYMENT',
    requiredRoles: ['patient', 'pharmacist', 'admin'],
    securityChecks: ['PAYMENT_LOCK_RELEASE', 'PRESCRIPTION_EXPIRY_CHECK'],
  },
  {
    from: ['pending_payment'],
    to: 'paid',
    event: 'PAY',
    requiredRoles: ['patient', 'admin'],
    securityChecks: ['PRESCRIPTION_EXPIRY_CHECK', 'CONSULTATION_STATUS_CHECK'],
  },
  {
    from: ['paid'],
    to: 'dispensed',
    event: 'DISPENSE',
    requiredRoles: ['pharmacist'],
  },
  {
    from: ['draft', 'pending_review', 'reviewed', 'pending_payment'],
    to: 'cancelled',
    event: 'CANCEL',
    requiredRoles: ['doctor', 'patient', 'admin'],
  },
  {
    from: ['paid', 'dispensed'],
    to: 'refunded',
    event: 'REFUND',
    requiredRoles: ['patient', 'admin'],
  },
  {
    from: ['reviewed', 'pending_payment'],
    to: 'cancelled',
    event: 'EXPIRE',
    requiredRoles: ['system', 'admin'],
  },
];

export const PAYABLE_STATUSES: PrescriptionStatus[] = ['pending_payment'];

export const PAYMENT_LOCKED_STATUSES: PrescriptionStatus[] = ['draft', 'pending_review', 'reviewed'];

export const REVIEW_COMPLETE_STATUSES: PrescriptionStatus[] = ['reviewed', 'pending_payment', 'paid', 'dispensed'];

export const PAYMENT_GATEWAY_STATUSES: PrescriptionStatus[] = ['pending_payment'];

export const STATUS_ORDER: PrescriptionStatus[] = [
  'draft',
  'pending_review',
  'reviewed',
  'pending_payment',
  'paid',
  'dispensed',
  'cancelled',
  'refunded',
];

export function getStatusLevel(status: PrescriptionStatus): number {
  return STATUS_ORDER.indexOf(status);
}

export function isStatusBefore(current: PrescriptionStatus, target: PrescriptionStatus): boolean {
  return getStatusLevel(current) < getStatusLevel(target);
}

export function isStatusAfter(current: PrescriptionStatus, target: PrescriptionStatus): boolean {
  return getStatusLevel(current) > getStatusLevel(target);
}

export function getTransitionRule(
  event: PrescriptionStateEventType
): StateTransitionRule | undefined {
  return PRESCRIPTION_STATE_MACHINE.find(rule => rule.event === event);
}

export function canTransition(
  currentStatus: PrescriptionStatus,
  event: PrescriptionStateEventType,
  userRole: string
): PrescriptionSecurityResult {
  const rule = getTransitionRule(event);
  
  if (!rule) {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.INTERNAL_ERROR,
        message: `未定义的状态事件: ${event}`,
        userMessage: '操作无效，请刷新页面重试',
      },
    };
  }
  
  if (rule.from.length > 0 && !rule.from.includes(currentStatus)) {
    const userMessage = getStatusErrorMessage(currentStatus, event);
    
    return {
      success: false,
      error: {
        code: getErrorCodeForStatus(currentStatus),
        message: `状态 ${currentStatus} 不允许执行操作 ${event}`,
        userMessage,
        details: {
          currentStatus,
          event,
          allowedFromStatuses: rule.from,
        },
      },
    };
  }
  
  if (!rule.requiredRoles.includes(userRole) && userRole !== 'admin') {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.SECURITY_VIOLATION,
        message: `角色 ${userRole} 不允许执行操作 ${event}`,
        userMessage: '您没有权限执行此操作',
        details: {
          userRole,
          event,
          requiredRoles: rule.requiredRoles,
        },
      },
    };
  }
  
  return { success: true };
}

function getErrorCodeForStatus(status: PrescriptionStatus): PrescriptionSecurityErrorCode {
  switch (status) {
    case 'draft':
      return PrescriptionSecurityErrorCode.PRESCRIPTION_DRAFT;
    case 'pending_review':
      return PrescriptionSecurityErrorCode.PRESCRIPTION_PENDING_REVIEW;
    case 'reviewed':
      return PrescriptionSecurityErrorCode.PRESCRIPTION_NOT_PAYABLE;
    case 'paid':
      return PrescriptionSecurityErrorCode.PRESCRIPTION_ALREADY_PAID;
    case 'cancelled':
      return PrescriptionSecurityErrorCode.PRESCRIPTION_CANCELLED;
    case 'refunded':
      return PrescriptionSecurityErrorCode.PRESCRIPTION_CANCELLED;
    default:
      return PrescriptionSecurityErrorCode.PRESCRIPTION_INVALID;
  }
}

function getStatusErrorMessage(
  currentStatus: PrescriptionStatus,
  event: PrescriptionStateEventType
): string {
  switch (currentStatus) {
    case 'draft':
      if (event === 'SUBMIT_FOR_REVIEW') {
        return '请先将处方提交审核';
      }
      return '处方为草稿状态，请先提交审核';
      
    case 'pending_review':
      if (event === 'REVIEW_APPROVE' || event === 'REVIEW_REJECT') {
        return '药师审核中，请耐心等待';
      }
      return '处方正在审核中，无法执行此操作';
      
    case 'reviewed':
      if (event === 'SET_PENDING_PAYMENT') {
        return '处方已审核通过，请确认支付信息后解锁支付';
      }
      if (event === 'PAY') {
        return '处方已审核通过，但需要先解锁支付入口。请点击"准备支付"按钮，或联系药师确认。';
      }
      return '处方已审核通过，需要解锁支付入口后才能支付';
      
    case 'pending_payment':
      if (event === 'PAY') {
        return '';
      }
      return '处方等待支付中';
      
    case 'paid':
      return '处方已支付，无需再次支付';
      
    case 'cancelled':
      return '处方已取消，无法执行此操作';
      
    case 'refunded':
      return '处方已退款，无法执行此操作';
      
    default:
      return '处方状态异常，请联系客服';
  }
}

export function validatePaymentEligibility(
  prescriptionStatus: PrescriptionStatus,
  isExpired: boolean
): PrescriptionSecurityResult {
  if (isExpired) {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_EXPIRED,
        message: '处方已过期',
        userMessage: '处方已超过有效期，请联系医生重新开具',
      },
    };
  }
  
  if (currentStatus === 'draft') {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_DRAFT,
        message: '处方为草稿状态，无法支付',
        userMessage: '处方尚未提交审核，请联系医生确认',
        suggestion: '医生需要提交处方供药师审核',
      },
    };
  }
  
  if (currentStatus === 'pending_review') {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_PENDING_REVIEW,
        message: '处方正在审核中，无法支付',
        userMessage: '处方正在药师审核中，请耐心等待审核完成',
        suggestion: '通常审核时间为1-2小时，请稍后刷新页面查看状态',
      },
    };
  }
  
  if (currentStatus === 'reviewed') {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PAYMENT_LOCKED,
        message: '处方支付入口已锁定，需要解锁后才能支付',
        userMessage: '处方已审核通过，但需要先解锁支付入口。请点击"准备支付"按钮继续。',
        suggestion: '点击"准备支付"按钮，或联系药师/客服协助解锁',
        details: {
          currentStatus: 'reviewed',
          nextStep: '需要设置为 pending_payment 状态',
          actionRequired: 'SET_PENDING_PAYMENT',
        },
      },
    };
  }
  
  if (currentStatus === 'paid') {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_ALREADY_PAID,
        message: '处方已支付',
        userMessage: '处方已支付，您可以查看订单详情或等待发药',
      },
    };
  }
  
  if (currentStatus === 'cancelled') {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_CANCELLED,
        message: '处方已取消',
        userMessage: '处方已取消，无法支付。如需继续，请联系医生重新开具',
      },
    };
  }
  
  if (currentStatus === 'refunded') {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_CANCELLED,
        message: '处方已退款',
        userMessage: '处方已退款，无法再次支付',
      },
    };
  }
  
  if (!PAYABLE_STATUSES.includes(currentStatus)) {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_NOT_PAYABLE,
        message: `处方状态 ${currentStatus} 不允许支付`,
        userMessage: '处方状态异常，请联系客服',
      },
    };
  }
  
  return { success: true };
}

export function validateReviewComplete(
  prescriptionStatus: PrescriptionStatus,
  pharmacistId?: string,
  reviewedAt?: Date
): PrescriptionSecurityResult {
  if (!REVIEW_COMPLETE_STATUSES.includes(prescriptionStatus)) {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.REVIEW_INCOMPLETE,
        message: '处方审核未完成',
        userMessage: '处方尚未完成审核，无法执行此操作',
        details: {
          currentStatus: prescriptionStatus,
          requiredStatuses: REVIEW_COMPLETE_STATUSES,
        },
      },
    };
  }
  
  if (prescriptionStatus === 'reviewed' || isStatusAfter(prescriptionStatus, 'reviewed')) {
    if (!pharmacistId) {
      return {
        success: false,
        error: {
          code: PrescriptionSecurityErrorCode.PHARMACIST_REQUIRED,
          message: '缺少药师审核签名',
          userMessage: '处方审核信息不完整，请联系客服',
        },
      };
    }
    
    if (!reviewedAt) {
      return {
        success: false,
        error: {
          code: PrescriptionSecurityErrorCode.REVIEW_INCOMPLETE,
          message: '缺少审核时间',
          userMessage: '处方审核信息不完整，请联系客服',
        },
      };
    }
  }
  
  return { success: true };
}

export interface AuditLogEntry {
  timestamp: Date;
  event: PrescriptionStateEventType;
  prescriptionId: string;
  userId: string;
  userRole: string;
  fromStatus: PrescriptionStatus;
  toStatus: PrescriptionStatus;
  ip?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
  securityLevel: 'INFO' | 'WARNING' | 'CRITICAL';
}

export function createAuditLog(
  event: PrescriptionStateEventType,
  prescriptionId: string,
  userId: string,
  userRole: string,
  fromStatus: PrescriptionStatus,
  toStatus: PrescriptionStatus,
  ip?: string,
  userAgent?: string,
  details?: Record<string, unknown>
): AuditLogEntry {
  let securityLevel: 'INFO' | 'WARNING' | 'CRITICAL' = 'INFO';
  
  if (['PAY', 'DISPENSE', 'REFUND'].includes(event)) {
    securityLevel = 'WARNING';
  }
  
  if (['CANCEL', 'EXPIRE'].includes(event) && ['paid', 'dispensed'].includes(toStatus)) {
    securityLevel = 'CRITICAL';
  }
  
  return {
    timestamp: new Date(),
    event,
    prescriptionId,
    userId,
    userRole,
    fromStatus,
    toStatus,
    ip,
    userAgent,
    details,
    securityLevel,
  };
}

export class PrescriptionStateMachine {
  static readonly STATUS_ORDER = STATUS_ORDER;
  static readonly PAYABLE_STATUSES = PAYABLE_STATUSES;
  static readonly PAYMENT_LOCKED_STATUSES = PAYMENT_LOCKED_STATUSES;
  static readonly REVIEW_COMPLETE_STATUSES = REVIEW_COMPLETE_STATUSES;
  
  static canTransition = canTransition;
  static validatePaymentEligibility = validatePaymentEligibility;
  static validateReviewComplete = validateReviewComplete;
  static getTransitionRule = getTransitionRule;
  static getStatusLevel = getStatusLevel;
  static isStatusBefore = isStatusBefore;
  static isStatusAfter = isStatusAfter;
  static createAuditLog = createAuditLog;
  
  static getNextRequiredAction(currentStatus: PrescriptionStatus): { action: string; description: string; role: string } | null {
    switch (currentStatus) {
      case 'draft':
        return { action: 'SUBMIT_FOR_REVIEW', description: '提交处方供药师审核', role: 'doctor' };
      case 'pending_review':
        return { action: 'REVIEW_APPROVE', description: '药师审核处方', role: 'pharmacist' };
      case 'reviewed':
        return { action: 'SET_PENDING_PAYMENT', description: '解锁支付入口', role: 'patient/pharmacist' };
      case 'pending_payment':
        return { action: 'PAY', description: '支付处方费用', role: 'patient' };
      case 'paid':
        return { action: 'DISPENSE', description: '药师发药', role: 'pharmacist' };
      default:
        return null;
    }
  }
  
  static getStatusDisplay(status: PrescriptionStatus): { label: string; color: string; description: string } {
    const statusMap: Record<PrescriptionStatus, { label: string; color: string; description: string }> = {
      draft: {
        label: '草稿',
        color: 'gray',
        description: '医生正在编辑处方，尚未提交',
      },
      pending_review: {
        label: '审核中',
        color: 'yellow',
        description: '处方已提交，等待药师审核',
      },
      reviewed: {
        label: '已审核',
        color: 'blue',
        description: '药师已审核通过，等待解锁支付',
      },
      pending_payment: {
        label: '待支付',
        color: 'orange',
        description: '支付入口已解锁，等待患者支付',
      },
      paid: {
        label: '已支付',
        color: 'green',
        description: '患者已支付，等待发药',
      },
      dispensed: {
        label: '已发药',
        color: 'purple',
        description: '药师已发药，处方完成',
      },
      cancelled: {
        label: '已取消',
        color: 'red',
        description: '处方已取消',
      },
      refunded: {
        label: '已退款',
        color: 'red',
        description: '处方已退款',
      },
    };
    
    return statusMap[status] || { label: status, color: 'gray', description: '未知状态' };
  }
  
  static getPaymentLockStatus(status: PrescriptionStatus): { locked: boolean; reason: string; unlockAction?: string } {
    if (PAYMENT_LOCKED_STATUSES.includes(status)) {
      let reason = '支付入口已锁定';
      let unlockAction: string | undefined;
      
      switch (status) {
        case 'draft':
          reason = '处方为草稿，需要医生提交审核';
          unlockAction = '医生提交审核';
          break;
        case 'pending_review':
          reason = '处方正在药师审核中';
          unlockAction = '等待药师审核通过';
          break;
        case 'reviewed':
          reason = '处方已审核通过，需要解锁支付入口';
          unlockAction = '点击"准备支付"按钮解锁';
          break;
      }
      
      return { locked: true, reason, unlockAction };
    }
    
    if (PAYABLE_STATUSES.includes(status)) {
      return { locked: false, reason: '支付入口已解锁' };
    }
    
    return { locked: true, reason: '处方状态不允许支付' };
  }
}

export default PrescriptionStateMachine;
