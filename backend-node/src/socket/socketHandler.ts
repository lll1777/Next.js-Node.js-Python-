import { Server, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { Message, Consultation, User, Doctor, Patient } from '../models';
import { isDevelopment, env } from '../config/env';
import { verifyToken } from '../utils/jwt';

interface SocketUser {
  id: string;
  userId: string;
  role: string;
  consultationId?: string;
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
        const consultation = await Consultation.findById(consultationId);
        
        if (!consultation) {
          socket.emit('error', { message: '问诊不存在' });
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
          socket.emit('error', { message: '无权访问该问诊' });
          return;
        }
        
        await socket.join(`consultation:${consultationId}`);
        
        user.consultationId = consultationId;
        activeUsers.set(socket.id, user);
        
        socket.to(`consultation:${consultationId}`).emit('user_joined', {
          userId: user.userId,
          role: user.role,
          socketId: socket.id,
        });
        
        if (isDevelopment) {
          console.log(`用户 ${user.userId} 加入问诊 ${consultationId}`);
        }
      } catch (error) {
        if (isDevelopment) {
          console.error('加入问诊失败:', error);
        }
        socket.emit('error', { message: '加入问诊失败' });
      }
    });
    
    socket.on('leave_consultation', ({ consultationId }) => {
      socket.leave(`consultation:${consultationId}`);
      
      user.consultationId = undefined;
      activeUsers.set(socket.id, user);
      
      socket.to(`consultation:${consultationId}`).emit('user_left', {
        userId: user.userId,
        role: user.role,
        socketId: socket.id,
      });
      
      if (isDevelopment) {
        console.log(`用户 ${user.userId} 离开问诊 ${consultationId}`);
      }
    });
    
    socket.on('send_message', async ({ consultationId, type, content, attachments, replyTo }) => {
      try {
        const consultation = await Consultation.findById(consultationId);
        
        if (!consultation) {
          socket.emit('error', { message: '问诊不存在' });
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
          socket.emit('error', { message: '无权发送消息' });
          return;
        }
        
        if (!content && (!attachments || attachments.length === 0)) {
          socket.emit('error', { message: '消息内容不能为空' });
          return;
        }
        
        const message = await Message.create({
          consultationId,
          senderId: user.userId,
          senderRole: user.role,
          type: type || 'text',
          content: content || '',
          attachments: attachments || [],
          readBy: [user.userId],
          replyTo,
        });
        
        await message.populate('sender');
        
        io.to(`consultation:${consultationId}`).emit('message', message.toJSON());
        
        if (isDevelopment) {
          console.log(`消息发送: ${consultationId} - ${user.userId}`);
        }
        
        socket.emit('message_sent', {
          success: true,
          message: message.toJSON(),
        });
      } catch (error) {
        if (isDevelopment) {
          console.error('发送消息失败:', error);
        }
        socket.emit('error', { message: '发送消息失败' });
      }
    });
    
    socket.on('typing', ({ consultationId, isTyping }) => {
      socket.to(`consultation:${consultationId}`).emit('user_typing', {
        userId: user.userId,
        role: user.role,
        isTyping,
      });
    });
    
    socket.on('read_messages', async ({ consultationId, messageIds }) => {
      try {
        await Message.markAsRead(consultationId, user.userId, messageIds);
        
        socket.to(`consultation:${consultationId}`).emit('messages_read', {
          userId: user.userId,
          messageIds,
        });
      } catch (error) {
        if (isDevelopment) {
          console.error('标记已读失败:', error);
        }
      }
    });
    
    socket.on('disconnect', () => {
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
      
      if (user.consultationId) {
        socket.to(`consultation:${user.consultationId}`).emit('user_left', {
          userId: user.userId,
          role: user.role,
          socketId: socket.id,
        });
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
