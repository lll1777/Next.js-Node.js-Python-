import { Types } from 'mongoose';
import { Socket } from 'socket.io';
import { Consultation, Message, Doctor, Patient, User } from '../models';
import { ConsultationStatus } from '../models/Consultation';
import { UserRole } from '../models/User';
import { isDevelopment } from '../config/env';

export interface SessionContext {
  consultationId: string;
  userId: string;
  userRole: UserRole;
  entityId: string;
  socketId: string;
  joinedAt: Date;
  active: boolean;
}

export interface UserActiveSession {
  userId: string;
  userRole: UserRole;
  consultationId?: string;
  socketIds: string[];
}

export interface SessionValidationResult {
  success: boolean;
  error?: string;
  errorCode?: SessionErrorCode;
  consultation?: typeof Consultation;
  sessionContext?: SessionContext;
}

export enum SessionErrorCode {
  CONSULTATION_NOT_FOUND = 'CONSULTATION_NOT_FOUND',
  USER_NOT_IN_CONSULTATION = 'USER_NOT_IN_CONSULTATION',
  INVALID_USER_ROLE = 'INVALID_USER_ROLE',
  CONSULTATION_COMPLETED = 'CONSULTATION_COMPLETED',
  CONSULTATION_CANCELLED = 'CONSULTATION_CANCELLED',
  SESSION_CONFLICT = 'SESSION_CONFLICT',
  INACTIVE_SESSION = 'INACTIVE_SESSION',
}

const activeSessions = new Map<string, SessionContext>();
const userActiveSessions = new Map<string, UserActiveSession>();
const consultationParticipants = new Map<string, Set<string>>();
const consultationSocketMap = new Map<string, Set<string>>();

export class SessionManager {
  static getActiveSessions(): Map<string, SessionContext> {
    return activeSessions;
  }

  static getUserActiveSession(userId: string): UserActiveSession | undefined {
    return userActiveSessions.get(userId);
  }

  static getConsultationParticipants(consultationId: string): Set<string> {
    return consultationParticipants.get(consultationId) || new Set();
  }

  static getConsultationSockets(consultationId: string): Set<string> {
    return consultationSocketMap.get(consultationId) || new Set();
  }

  static isUserInConsultation(userId: string, consultationId: string): boolean {
    const userSession = userActiveSessions.get(userId);
    return userSession?.consultationId === consultationId;
  }

  static getUserCurrentConsultation(userId: string): string | undefined {
    const userSession = userActiveSessions.get(userId);
    return userSession?.consultationId;
  }

  static async validateAndJoinSession(
    consultationId: string,
    userId: string,
    userRole: UserRole,
    socketId: string
  ): Promise<SessionValidationResult> {
    const consultation = await Consultation.findById(consultationId);
    
    if (!consultation) {
      return {
        success: false,
        error: '问诊不存在',
        errorCode: SessionErrorCode.CONSULTATION_NOT_FOUND,
      };
    }

    const validationResult = await this.validateUserAccessToConsultation(
      consultationId,
      userId,
      userRole,
      consultation
    );

    if (!validationResult.success) {
      return validationResult;
    }

    const statusValidation = this.validateConsultationStatusForSession(consultation.status);
    if (!statusValidation.success) {
      return statusValidation;
    }

    const userSession = userActiveSessions.get(userId);
    
    if (userSession?.consultationId && userSession.consultationId !== consultationId) {
      if (isDevelopment) {
        console.log(`用户 ${userId} 从问诊 ${userSession.consultationId} 切换到 ${consultationId}`);
      }
      await this.leaveSession(userSession.consultationId, userId, socketId, false);
    }

    let entityId = userId;
    
    if (userRole === 'doctor') {
      const doctor = await Doctor.findOne({ userId });
      if (doctor) {
        entityId = doctor.id;
      }
    } else if (userRole === 'patient') {
      const patient = await Patient.findOne({ userId });
      if (patient) {
        entityId = patient.id;
      }
    }

    const sessionContext: SessionContext = {
      consultationId,
      userId,
      userRole,
      entityId,
      socketId,
      joinedAt: new Date(),
      active: true,
    };

    activeSessions.set(socketId, sessionContext);

    const existingUserSession = userActiveSessions.get(userId) || {
      userId,
      userRole,
      socketIds: [],
    };
    
    if (!existingUserSession.socketIds.includes(socketId)) {
      existingUserSession.socketIds.push(socketId);
    }
    existingUserSession.consultationId = consultationId;
    userActiveSessions.set(userId, existingUserSession);

    if (!consultationParticipants.has(consultationId)) {
      consultationParticipants.set(consultationId, new Set());
    }
    consultationParticipants.get(consultationId)!.add(userId);

    if (!consultationSocketMap.has(consultationId)) {
      consultationSocketMap.set(consultationId, new Set());
    }
    consultationSocketMap.get(consultationId)!.add(socketId);

    if (isDevelopment) {
      console.log(`会话绑定成功: 用户 ${userId} (${userRole}) -> 问诊 ${consultationId}, Socket: ${socketId}`);
      console.log(`当前问诊参与者: ${Array.from(consultationParticipants.get(consultationId)!)}`);
    }

    return {
      success: true,
      consultation: consultation as typeof Consultation,
      sessionContext,
    };
  }

  static async leaveSession(
    consultationId: string,
    userId: string,
    socketId: string,
    notifyOther: boolean = true
  ): Promise<boolean> {
    const sessionContext = activeSessions.get(socketId);
    
    if (sessionContext) {
      sessionContext.active = false;
      activeSessions.set(socketId, sessionContext);
    }

    activeSessions.delete(socketId);

    const userSession = userActiveSessions.get(userId);
    if (userSession) {
      userSession.socketIds = userSession.socketIds.filter(id => id !== socketId);
      
      if (userSession.socketIds.length === 0) {
        userSession.consultationId = undefined;
        userActiveSessions.delete(userId);
        consultationParticipants.get(consultationId)?.delete(userId);
      } else {
        const hasOtherActiveSocket = userSession.socketIds.some(id => {
          const session = activeSessions.get(id);
          return session?.consultationId === consultationId;
        });
        
        if (!hasOtherActiveSocket) {
          userSession.consultationId = undefined;
          consultationParticipants.get(consultationId)?.delete(userId);
        }
      }
    }

    consultationSocketMap.get(consultationId)?.delete(socketId);
    
    if (consultationSocketMap.get(consultationId)?.size === 0) {
      consultationSocketMap.delete(consultationId);
      consultationParticipants.delete(consultationId);
    }

    if (isDevelopment) {
      console.log(`会话解绑: 用户 ${userId} -> 问诊 ${consultationId}, Socket: ${socketId}`);
    }

    return true;
  }

  static async validateUserAccessToConsultation(
    consultationId: string,
    userId: string,
    userRole: UserRole,
    consultation?: typeof Consultation
  ): Promise<SessionValidationResult> {
    let consult = consultation;
    
    if (!consult) {
      consult = await Consultation.findById(consultationId);
      if (!consult) {
        return {
          success: false,
          error: '问诊不存在',
          errorCode: SessionErrorCode.CONSULTATION_NOT_FOUND,
        };
      }
    }

    let hasAccess = false;
    let entityId: string | undefined;

    if (userRole === 'patient') {
      const patient = await Patient.findOne({ userId });
      if (patient) {
        entityId = patient.id;
        hasAccess = patient.id === (consult as any).patientId.toString();
      }
    } else if (userRole === 'doctor') {
      const doctor = await Doctor.findOne({ userId });
      if (doctor) {
        entityId = doctor.id;
        hasAccess = doctor.id === (consult as any).doctorId.toString();
      }
    } else if (userRole === 'admin') {
      hasAccess = true;
    }

    if (!hasAccess) {
      return {
        success: false,
        error: '无权访问该问诊',
        errorCode: SessionErrorCode.USER_NOT_IN_CONSULTATION,
      };
    }

    return {
      success: true,
    };
  }

  static validateConsultationStatusForSession(
    status: ConsultationStatus
  ): SessionValidationResult {
    const invalidStatuses: ConsultationStatus[] = ['completed', 'cancelled', 'refunded'];
    
    if (invalidStatuses.includes(status)) {
      if (status === 'completed') {
        return {
          success: false,
          error: '问诊已完成，无法发送新消息',
          errorCode: SessionErrorCode.CONSULTATION_COMPLETED,
        };
      }
      if (status === 'cancelled') {
        return {
          success: false,
          error: '问诊已取消',
          errorCode: SessionErrorCode.CONSULTATION_CANCELLED,
        };
      }
    }

    return { success: true };
  }

  static validateMessageSend(
    consultationId: string,
    userId: string,
    socketId: string
  ): SessionValidationResult {
    const sessionContext = activeSessions.get(socketId);
    
    if (!sessionContext || !sessionContext.active) {
      return {
        success: false,
        error: '会话未激活，请重新加入问诊',
        errorCode: SessionErrorCode.INACTIVE_SESSION,
      };
    }

    if (sessionContext.consultationId !== consultationId) {
      return {
        success: false,
        error: `会话绑定冲突：当前会话绑定的是问诊 ${sessionContext.consultationId}，尝试访问问诊 ${consultationId}`,
        errorCode: SessionErrorCode.SESSION_CONFLICT,
      };
    }

    if (sessionContext.userId !== userId) {
      return {
        success: false,
        error: '用户与会话不匹配',
        errorCode: SessionErrorCode.USER_NOT_IN_CONSULTATION,
      };
    }

    return { success: true };
  }

  static validateUserActiveConsultation(
    userId: string,
    consultationId: string
  ): SessionValidationResult {
    const userSession = userActiveSessions.get(userId);
    
    if (userSession && userSession.consultationId) {
      if (userSession.consultationId !== consultationId) {
        return {
          success: false,
          error: `用户当前活跃在问诊 ${userSession.consultationId}，不能同时操作问诊 ${consultationId}`,
          errorCode: SessionErrorCode.SESSION_CONFLICT,
        };
      }
    }

    return { success: true };
  }

  static async getSessionInfo(consultationId: string) {
    const participants = this.getConsultationParticipants(consultationId);
    const sockets = this.getConsultationSockets(consultationId);
    
    const participantDetails = [];
    for (const userId of participants) {
      const userSession = userActiveSessions.get(userId);
      const user = await User.findById(userId);
      participantDetails.push({
        userId,
        userRole: userSession?.userRole,
        userName: user?.name,
        socketCount: userSession?.socketIds.length || 0,
        activeSockets: userSession?.socketIds || [],
      });
    }

    return {
      consultationId,
      participantCount: participants.size,
      socketCount: sockets.size,
      participants: participantDetails,
      sockets: Array.from(sockets),
    };
  }

  static async cleanupDisconnectedSocket(socketId: string): Promise<string | undefined> {
    const sessionContext = activeSessions.get(socketId);
    
    if (sessionContext) {
      await this.leaveSession(
        sessionContext.consultationId,
        sessionContext.userId,
        socketId
      );
      return sessionContext.consultationId;
    }
    
    return undefined;
  }
}

export default SessionManager;
