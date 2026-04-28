import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models';

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
}

export interface JwtPayload {
  id: string;
  email: string;
  name: string;
  role: string;
  iat: number;
  exp: number;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        message: '未提供认证令牌',
      });
      return;
    }
    
    const token = authHeader.replace('Bearer ', '');
    
    if (!token) {
      res.status(401).json({
        success: false,
        message: '未提供认证令牌',
      });
      return;
    }
    
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      
      const user = await User.findById(decoded.id).select('id email name role isActive');
      
      if (!user) {
        res.status(401).json({
        success: false,
        message: '用户不存在',
      });
      return;
      }
      
      if (!user.isActive) {
        res.status(403).json({
        success: false,
        message: '用户已被禁用',
      });
      return;
      }
      
      req.userId = user.id;
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      };
      
      next();
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          success: false,
          message: '令牌已过期',
        });
      } else if (error instanceof jwt.JsonWebTokenError) {
        res.status(401).json({
          success: false,
          message: '无效的令牌',
        });
      } else {
        res.status(401).json({
          success: false,
          message: '认证失败',
        });
      }
    }
  } catch (error) {
    console.error('认证中间件错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
    });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }
    
    const token = authHeader.replace('Bearer ', '');
    
    if (!token) {
      next();
      return;
    }
    
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      
      const user = await User.findById(decoded.id).select('id email name role isActive');
      
      if (user && user.isActive) {
        req.userId = user.id;
        req.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      }
      
      next();
    } catch {
      next();
    }
  } catch {
    next();
  }
};

export const requireRoles = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: '未登录',
      });
      return;
    }
    
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: '权限不足',
      });
      return;
    }
    
    next();
  };
};

export const requirePatient = requireRoles('patient');
export const requireDoctor = requireRoles('doctor');
export const requirePharmacist = requireRoles('pharmacist');
export const requireAdmin = requireRoles('admin');
export const requireDoctorOrPharmacist = requireRoles('doctor', 'pharmacist');
export const requirePatientOrDoctor = requireRoles('patient', 'doctor');
export const requirePatientOrPharmacist = requireRoles('patient', 'pharmacist');
export const requirePatientOrDoctorOrPharmacist = requireRoles('patient', 'doctor', 'pharmacist');
