import { Server, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { Message, Consultation, Doctor, Patient } from '../models';
import { isDevelopment, env } from '../config/env';
import { verifyToken } from '../utils/jwt';
import SessionManager, { SessionErrorCode } from '../services/sessionManager';
import ValidationService, { ConsultationAction } from '../services/validationService';
import { MessageType } from '../models/Message';

interface SocketUser {
  id: string;
  userId: string;
  role: string;
}

const activeUsers = new Map<string, SocketUser>();
const userSockets = new Map<string, string[]>();

export function setupSocketIO(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
    allowEIO3: true,
  });
  
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.query.token;
      
      if (!token) {
        return next(new Error('未提供认证令牌'));
      }
      
      const payload = verifyToken(token as string);
      
      if (!payload) {
        return next(new Error('无效的令牌'));
      }
      
      (socket as Socket & { user: SocketUser }).user = {
        id: socket.id,
        userId: payload.id,
        role: payload.role,
      };
      
      next();
    } catch (error) {
      if (isDevelopment) {
        console.error('Socket 认证失败:', error);
      }
      next(new Error('认证失败'));
    }
  });
  
  io.on('connection', (socket) => {
    const user = (socket as Socket & { user: SocketUser }).user;
    
    if (isDevelopment) {
      console.log(`Socket 连接: ${user.userId} (${user.role}) - ${socket.id}`);
    }
    
    activeUsers.set(socket.id, user);
    
    const existingSockets = userSockets.get(user.userId) || [];
    userSockets.set(user.userId, [...existingSockets, socket.id]);
    
    socket.on('join_consultation', async ({ consultationId }) => {
      try {
        if (!consultationId) {
          socket.emit('error', { 
            message: '需要提供问诊ID',
            code: SessionErrorCode.CONSULTATION_NOT_FOUND
          });
          return;
        }
        
        const consultation = await Consultation.findById(consultationId);
        
        if (!consultation) {
          socket.emit('error', { 
            message: '问诊不存在',
            code: SessionErrorCode.CONSULTATION_NOT_FOUND
          });
          return;
        }
        
        const validationResult = await SessionManager.validateAndJoinSession(
          consultationId,
          user.userId,
          user.role as any,
          socket.id
        );
        
        if (!validationResult.success) {
          socket.emit('error', {
            message: validationResult.error,
            code: validationResult.errorCode
          });
          return;
        }
        
        await socket.join(`consultation:${consultationId}`);
        
        const participants = SessionManager.getConsultationParticipants(consultationId);
        const sockets = SessionManager.getConsultationSockets(consultationId);
        
        if (isDevelopment) {
          console.log(`用户 ${user.userId} (${user.role}) 加入问诊 ${consultationId}`);
          console.log(`当前参与者: ${Array.from(participants).join(', ')}`);
          console.log(`当前连接数: ${sockets.size}`);
        }
        
        const sessionInfo = {
          consultationId,
          participants: Array.from(participants),
          socketCount: sockets.size,
          joinedAt: new Date().toISOString()
        };
        
        socket.emit('session_joined', sessionInfo);
        
        socket.to(`consultation:${consultationId}`).emit('user_joined', {
          userId: user.userId,
          role: user.role,
          socketId: socket.id,
          sessionInfo,
        });
        
      } catch (error) {
        if (isDevelopment) {
          console.error('加入问诊失败:', error);
        }
        socket.emit('error', { 
          message: '加入问诊失败',
          code: 'INTERNAL_ERROR'
        });
      }
    });
    
    socket.on('leave_consultation', async ({ consultationId }) => {
      try {
        if (!consultationId) {
          return;
        }
        
        socket.leave(`consultation:${consultationId}`);
        
        await SessionManager.leaveSession(consultationId, user.userId, socket.id);
        
        const participants = SessionManager.getConsultationParticipants(consultationId);
        
        socket.to(`consultation:${consultationId}`).emit('user_left', {
          userId: user.userId,
          role: user.role,
          socketId: socket.id,
          remainingParticipants: Array.from(participants),
        });
        
        socket.emit('session_left', {
          consultationId,
          leftAt: new Date().toISOString()
        });
        
        if (isDevelopment) {
          console.log(`用户 ${user.userId} 离开问诊 ${consultationId}`);
        }
      } catch (error) {
        if (isDevelopment) {
          console.error('离开问诊失败:', error);
        }
      }
    });
    
    socket.on('send_message', async ({ consultationId, type, content, attachments, replyTo }) => {
      try {
        const sessionValidation = SessionManager.validateMessageSend(
          consultationId,
          user.userId,
          socket.id
        );
        
        if (!sessionValidation.success) {
          socket.emit('error', {
            message: sessionValidation.error,
            code: sessionValidation.errorCode
          });
          return;
        }
        
        const consultation = await Consultation.findById(consultationId);
        
        if (!consultation) {
          socket.emit('error', { 
            message: '问诊不存在',
            code: SessionErrorCode.CONSULTATION_NOT_FOUND
          });
          return;
        }
        
        const actionValidation = ValidationService.validateConsultationAction(
          consultation.status,
          ConsultationAction.SEND_MESSAGE
        );
        
        if (!actionValidation.success) {
          socket.emit('error', {
            message: actionValidation.error?.message || '当前状态无法发送消息',
            code: 'INVALID_STATUS'
          });
          return;
        }
        
        let hasAccess = false;
        
        if (user.role === 'patient') {
          const patient = await Patient.findOne({ userId: user.userId });
          if (patient && patient.id === consultation.patientId.toString()) {
            hasAccess = true;
          }
        } else if (user.role === 'doctor') {
          const doctor = await Doctor.findOne({ userId: user.userId });
          if (doctor && doctor.id === consultation.doctorId.toString()) {
            hasAccess = true;
          }
        }
        
        if (!hasAccess) {
          socket.emit('error', { 
            message: '无权发送消息',
            code: SessionErrorCode.USER_NOT_IN_CONSULTATION
          });
          return;
        }
        
        if (!content && (!attachments || attachments.length === 0)) {
          socket.emit('error', { 
            message: '消息内容不能为空',
            code: 'EMPTY_MESSAGE'
          });
          return;
        }
        
        const message = await Message.create({
          consultationId,
          senderId: user.userId,
          senderRole: user.role,
          type: (type as MessageType) || 'text',
          content: content || '',
          attachments: attachments || [],
          readBy: [user.userId],
          replyTo,
        });
        
        await message.populate('sender');
        
        io.to(`consultation:${consultationId}`).emit('message', {
          ...message.toJSON(),
          sentAt: new Date().toISOString()
        });
        
        if (isDevelopment) {
          console.log(`消息发送: ${consultationId} - ${user.userId}, 消息ID: ${message.id}`);
        }
        
        socket.emit('message_sent', {
          success: true,
          message: message.toJSON(),
          timestamp: new Date().toISOString()
        });
        
      } catch (error) {
        if (isDevelopment) {
          console.error('发送消息失败:', error);
        }
        socket.emit('error', { 
          message: '发送消息失败',
          code: 'INTERNAL_ERROR'
        });
      }
    });
    
    socket.on('typing', async ({ consultationId, isTyping }) => {
      try {
        if (!consultationId) {
          return;
        }
        
        const sessionValidation = SessionManager.validateMessageSend(
          consultationId,
          user.userId,
          socket.id
        );
        
        if (!sessionValidation.success) {
          return;
        }
        
        socket.to(`consultation:${consultationId}`).emit('user_typing', {
          userId: user.userId,
          role: user.role,
          isTyping,
          consultationId,
        });
        
      } catch (error) {
        if (isDevelopment) {
          console.error('发送打字状态失败:', error);
        }
      }
    });
    
    socket.on('read_messages', async ({ consultationId, messageIds }) => {
      try {
        if (!consultationId) {
          return;
        }
        
        const sessionValidation = SessionManager.validateMessageSend(
          consultationId,
          user.userId,
          socket.id
        );
        
        if (!sessionValidation.success) {
          return;
        }
        
        const count = await Message.markAsRead(consultationId, user.userId, messageIds);
        
        socket.to(`consultation:${consultationId}`).emit('messages_read', {
          userId: user.userId,
          messageIds,
          readCount: count,
          readAt: new Date().toISOString()
        });
        
        socket.emit('read_confirm', {
          consultationId,
          messageIds,
          count,
        });
        
      } catch (error) {
        if (isDevelopment) {
          console.error('标记已读失败:', error);
        }
      }
    });
    
    socket.on('get_session_info', async ({ consultationId }) => {
      try {
        if (!consultationId) {
          socket.emit('error', { message: '需要提供问诊ID' });
          return;
        }
        
        const sessionInfo = await SessionManager.getSessionInfo(consultationId);
        socket.emit('session_info', sessionInfo);
        
      } catch (error) {
        if (isDevelopment) {
          console.error('获取会话信息失败:', error);
        }
      }
    });
    
    socket.on('disconnect', async () => {
      if (isDevelopment) {
        console.log(`Socket 断开: ${user.userId} - ${socket.id}`);
      }
      
      activeUsers.delete(socket.id);
      
      const sockets = userSockets.get(user.userId) || [];
      const updatedSockets = sockets.filter(id => id !== socket.id);
      
      if (updatedSockets.length > 0) {
        userSockets.set(user.userId, updatedSockets);
      } else {
        userSockets.delete(user.userId);
      }
      
      const consultationId = await SessionManager.cleanupDisconnectedSocket(socket.id);
      
      if (consultationId) {
        const participants = SessionManager.getConsultationParticipants(consultationId);
        
        socket.to(`consultation:${consultationId}`).emit('user_left', {
          userId: user.userId,
          role: user.role,
          socketId: socket.id,
          remainingParticipants: Array.from(participants),
        });
        
        if (isDevelopment) {
          console.log(`用户 ${user.userId} 从问诊 ${consultationId} 断开连接`);
        }
      }
    });
  });
  
  return io;
}

export function getActiveUsers(): Map<string, SocketUser> {
  return activeUsers;
}

export function getUserSockets(userId: string): string[] {
  return userSockets.get(userId) || [];
}

export function isUserOnline(userId: string): boolean {
  return userSockets.has(userId) && userSockets.get(userId)!.length > 0;
}

export { SessionManager };
