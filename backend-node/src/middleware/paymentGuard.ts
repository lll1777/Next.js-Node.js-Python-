import { Request, Response, NextFunction } from 'express';
import { Prescription, Consultation, Patient, Doctor, Pharmacist } from '../models';
import { PrescriptionStateMachine, PrescriptionSecurityErrorCode, createAuditLog, PrescriptionStateEventType } from '../services/prescriptionStateMachine';
import { errorResponse } from '../utils/response';
import { isDevelopment } from '../config/env';
import { AuthRequest } from './auth';

export interface PaymentValidationContext {
  prescriptionId?: string;
  consultationId?: string;
  orderType: 'consultation' | 'prescription' | 'service';
  userId: string;
  userRole: string;
  ip?: string;
  userAgent?: string;
}

export interface PaymentValidationResult {
  success: boolean;
  error?: {
    code: PrescriptionSecurityErrorCode;
    message: string;
    userMessage: string;
    suggestion?: string;
  };
  context?: {
    prescription?: typeof Prescription;
    consultation?: typeof Consultation;
    isExpired: boolean;
    paymentLockStatus: { locked: boolean; reason: string; unlockAction?: string };
    reviewStatus: { complete: boolean; pharmacistId?: string; reviewedAt?: Date };
  };
}

const paymentAuditLog: Array<{
  timestamp: Date;
  userId: string;
  userRole: string;
  prescriptionId?: string;
  action: string;
  success: boolean;
  errorCode?: string;
  ip?: string;
}> = [];

export function logPaymentAttempt(
  userId: string,
  userRole: string,
  action: string,
  success: boolean,
  prescriptionId?: string,
  errorCode?: string,
  ip?: string
): void {
  const entry = {
    timestamp: new Date(),
    userId,
    userRole,
    prescriptionId,
    action,
    success,
    errorCode,
    ip,
  };
  
  paymentAuditLog.push(entry);
  
  while (paymentAuditLog.length > 1000) {
    paymentAuditLog.shift();
  }
  
  if (isDevelopment) {
    const status = success ? '✓ SUCCESS' : '✗ FAILED';
    console.log(`[PAYMENT AUDIT] ${status} - User: ${userId} (${userRole}) - Action: ${action}${prescriptionId ? ` - Prescription: ${prescriptionId}` : ''}${errorCode ? ` - Error: ${errorCode}` : ''}`);
  }
}

export function getPaymentAuditLog(): typeof paymentAuditLog {
  return [...paymentAuditLog];
}

export async function validatePrescriptionPayment(
  context: PaymentValidationContext
): Promise<PaymentValidationResult> {
  if (context.orderType !== 'prescription') {
    return { success: true };
  }
  
  if (!context.prescriptionId) {
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_NOT_FOUND,
        message: '缺少处方ID',
        userMessage: '订单信息不完整，请重试',
      },
    };
  }
  
  const prescription = await Prescription.findById(context.prescriptionId)
    .populate('consultation')
    .populate('patient');
  
  if (!prescription) {
    logPaymentAttempt(
      context.userId,
      context.userRole,
      'VALIDATE_PRESCRIPTION',
      false,
      context.prescriptionId,
      PrescriptionSecurityErrorCode.PRESCRIPTION_NOT_FOUND,
      context.ip
    );
    
    return {
      success: false,
      error: {
        code: PrescriptionSecurityErrorCode.PRESCRIPTION_NOT_FOUND,
        message: '处方不存在',
        userMessage: '处方不存在或已被删除',
      },
    };
  }
  
  const currentStatus = prescription.status as any;
  const isExpired = prescription.isExpired || (new Date() > (prescription as any).expiryDate);
  
  const paymentLockStatus = PrescriptionStateMachine.getPaymentLockStatus(currentStatus);
  
  const reviewStatus = {
    complete: PrescriptionStateMachine.REVIEW_COMPLETE_STATUSES.includes(currentStatus),
    pharmacistId: (prescription as any).pharmacistId?.toString(),
    reviewedAt: (prescription as any).reviewedAt,
  };
  
  const eligibilityResult = PrescriptionStateMachine.validatePaymentEligibility(
    currentStatus,
    isExpired
  );
  
  if (!eligibilityResult.success) {
    logPaymentAttempt(
      context.userId,
      context.userRole,
      'VALIDATE_PAYMENT_ELIGIBILITY',
      false,
      context.prescriptionId,
      eligibilityResult.error?.code,
      context.ip
    );
    
    return {
      success: false,
      error: eligibilityResult.error,
      context: {
        prescription,
        isExpired,
        paymentLockStatus,
        reviewStatus,
      },
    };
  }
  
  if (context.userRole === 'patient') {
    const patient = await Patient.findOne({ userId: context.userId });
    if (!patient || patient.id !== (prescription as any).patientId.toString()) {
      logPaymentAttempt(
        context.userId,
        context.userRole,
        'OWNERSHIP_CHECK',
        false,
        context.prescriptionId,
        PrescriptionSecurityErrorCode.SECURITY_VIOLATION,
        context.ip
      );
      
      return {
        success: false,
        error: {
          code: PrescriptionSecurityErrorCode.SECURITY_VIOLATION,
          message: '用户不是处方所有者',
          userMessage: '您无权支付此处方',
        },
        context: {
          prescription,
          isExpired,
          paymentLockStatus,
          reviewStatus,
        },
      };
    }
  }
  
  if (currentStatus === 'pending_payment') {
    const reviewCompleteResult = PrescriptionStateMachine.validateReviewComplete(
      currentStatus,
      reviewStatus.pharmacistId,
      reviewStatus.reviewedAt
    );
    
    if (!reviewCompleteResult.success) {
      logPaymentAttempt(
        context.userId,
        context.userRole,
        'REVIEW_COMPLETE_CHECK',
        false,
        context.prescriptionId,
        reviewCompleteResult.error?.code,
        context.ip
      );
      
      return {
        success: false,
        error: reviewCompleteResult.error,
        context: {
          prescription,
          isExpired,
          paymentLockStatus,
          reviewStatus,
        },
      };
    }
  }
  
  logPaymentAttempt(
    context.userId,
    context.userRole,
    'VALIDATE_PRESCRIPTION_PAYMENT',
    true,
    context.prescriptionId,
    undefined,
    context.ip
  );
  
  return {
    success: true,
    context: {
      prescription,
      isExpired,
      paymentLockStatus,
      reviewStatus,
    },
  };
}

export const prescriptionPaymentGuard = asyncHandler(async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.userId || !req.user) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  let context: PaymentValidationContext = {
    userId: req.userId,
    userRole: req.user.role,
    orderType: 'service',
    ip: req.ip || req.socket.remoteAddress,
    userAgent: req.get('User-Agent'),
  };
  
  if (req.path.includes('/payments')) {
    const { orderId, orderType } = req.body;
    
    if (orderType === 'prescription') {
      context = {
        ...context,
        orderType: 'prescription',
        prescriptionId: orderId,
      };
    } else if (orderType === 'consultation') {
      context = {
        ...context,
        orderType: 'consultation',
        consultationId: orderId,
      };
    }
  }
  
  const prescriptionIdFromParams = req.params.prescriptionId || req.params.id;
  const isPrescriptionRelated = req.path.includes('prescription') || req.path.includes('prescriptions');
  
  if (isPrescriptionRelated && prescriptionIdFromParams && !context.prescriptionId) {
    context = {
      ...context,
      orderType: 'prescription',
      prescriptionId: prescriptionIdFromParams,
    };
  }
  
  if (context.orderType === 'prescription' && context.prescriptionId) {
    const validationResult = await validatePrescriptionPayment(context);
    
    if (!validationResult.success) {
      const error = validationResult.error!;
      
      const responseDetails: Record<string, unknown> = {
        errorCode: error.code,
      };
      
      if (validationResult.context) {
        responseDetails.paymentLockStatus = validationResult.context.paymentLockStatus;
        responseDetails.reviewStatus = {
          complete: validationResult.context.reviewStatus.complete,
        };
        
        const nextAction = PrescriptionStateMachine.getNextRequiredAction(
          validationResult.context.prescription?.status as any
        );
        if (nextAction) {
          responseDetails.nextRequiredAction = nextAction;
        }
        
        const statusDisplay = PrescriptionStateMachine.getStatusDisplay(
          validationResult.context.prescription?.status as any
        );
        responseDetails.currentStatus = statusDisplay;
      }
      
      if (error.suggestion) {
        responseDetails.suggestion = error.suggestion;
      }
      
      errorResponse(res, error.userMessage, {
        statusCode: 400,
        ...responseDetails,
      });
      return;
    }
    
    (req as any).paymentValidationContext = validationResult.context;
  }
  
  next();
});

import { asyncHandler } from './errorHandler';

export const createPaymentGlobalGuard = (): ((req: AuthRequest, res: Response, next: NextFunction) => void) => {
  return asyncHandler(async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.userId || !req.user) {
      errorResponse(res, '未登录', { statusCode: 401 });
      return;
    }
    
    const isPaymentCreation = req.path === '/payments' && req.method === 'POST';
    const isPaymentProcessing = req.path.includes('/process') && req.method === 'POST';
    const isSetPendingPayment = req.path.includes('/set-pending-payment') && req.method === 'POST';
    
    if (isPaymentCreation) {
      const { orderType } = req.body;
      
      if (orderType === 'prescription') {
        const context: PaymentValidationContext = {
          userId: req.userId,
          userRole: req.user.role,
          orderType: 'prescription',
          prescriptionId: req.body.orderId,
          ip: req.ip || req.socket.remoteAddress,
          userAgent: req.get('User-Agent'),
        };
        
        const validationResult = await validatePrescriptionPayment(context);
        
        if (!validationResult.success) {
          const error = validationResult.error!;
          
          const responseDetails: Record<string, unknown> = {
            errorCode: error.code,
          };
          
          if (validationResult.context) {
            responseDetails.paymentLockStatus = validationResult.context.paymentLockStatus;
            responseDetails.reviewStatus = {
              complete: validationResult.context.reviewStatus.complete,
            };
            
            const nextAction = PrescriptionStateMachine.getNextRequiredAction(
              validationResult.context.prescription?.status as any
            );
            if (nextAction) {
              responseDetails.nextRequiredAction = nextAction;
            }
            
            const statusDisplay = PrescriptionStateMachine.getStatusDisplay(
              validationResult.context.prescription?.status as any
            );
            responseDetails.currentStatus = statusDisplay;
          }
          
          if (error.suggestion) {
            responseDetails.suggestion = error.suggestion;
          }
          
          errorResponse(res, error.userMessage, {
            statusCode: 400,
            ...responseDetails,
          });
          return;
        }
        
        (req as any).paymentValidationContext = validationResult.context;
      }
    }
    
    next();
  });
};

export function requirePaymentUnlocked() {
  return asyncHandler(async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.userId || !req.user) {
      errorResponse(res, '未登录', { statusCode: 401 });
      return;
    }
    
    const prescriptionId = req.params.id || req.params.prescriptionId || req.body.prescriptionId;
    
    if (!prescriptionId) {
      errorResponse(res, '缺少处方ID', { statusCode: 400 });
      return;
    }
    
    const prescription = await Prescription.findById(prescriptionId);
    
    if (!prescription) {
      errorResponse(res, '处方不存在', { statusCode: 404 });
      return;
    }
    
    const currentStatus = prescription.status as any;
    const paymentLockStatus = PrescriptionStateMachine.getPaymentLockStatus(currentStatus);
    
    if (paymentLockStatus.locked) {
      const nextAction = PrescriptionStateMachine.getNextRequiredAction(currentStatus);
      const statusDisplay = PrescriptionStateMachine.getStatusDisplay(currentStatus);
      
      errorResponse(res, paymentLockStatus.reason, {
        statusCode: 403,
        errorCode: PrescriptionSecurityErrorCode.PAYMENT_LOCKED,
        paymentLockStatus,
        currentStatus: statusDisplay,
        nextRequiredAction: nextAction,
        suggestion: paymentLockStatus.unlockAction,
      });
      return;
    }
    
    next();
  });
}

export default {
  validatePrescriptionPayment,
  prescriptionPaymentGuard,
  createPaymentGlobalGuard,
  requirePaymentUnlocked,
  logPaymentAttempt,
  getPaymentAuditLog,
};
