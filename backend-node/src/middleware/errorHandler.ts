import { Request, Response, NextFunction } from 'express';
import { isDevelopment } from '../config/env';
import { Error } from 'mongoose';

export interface ApiError extends Error {
  statusCode: number;
  isOperational: boolean;
  code?: number;
  keyValue?: Record<string, unknown>;
  errors?: Record<string, { message: string }>;
}

export class AppError extends Error implements ApiError {
  statusCode: number;
  isOperational: boolean;
  status: string;
  
  constructor(message: string, statusCode: number) {
    super(message);
    
    this.statusCode = statusCode;
    this.isOperational = true;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    
    Error.captureStackTrace(this, this.constructor);
  }
}

const handleCastErrorDB = (err: Error.CastError): AppError => {
  const message = `无效的 ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = (err: ApiError): AppError => {
  const value = err.keyValue ? Object.values(err.keyValue)[0];
  const message = `重复的字段值: ${value}。请使用其他值。`;
  return new AppError(message, 400);
};

const handleValidationErrorDB = (err: Error.ValidationError): AppError => {
  const errors = Object.values(err.errors).map(el => el.message);
  const message = `无效的输入数据: ${errors.join('. ')}`;
  return new AppError(message, 400);
};

const handleJwtError = (): AppError => {
  return new AppError('无效的令牌。请重新登录。', 401);
};

const handleJwtExpiredError = (): AppError => {
  return new AppError('令牌已过期。请重新登录。', 401);
};

const sendErrorDev = (err: ApiError, res: Response): void => {
  res.status(err.statusCode || 500).json({
    success: false,
    status: err.status,
    error: err,
    message: err.message,
    stack: err.stack,
  });
};

const sendErrorProd = (err: ApiError, res: Response): void => {
  if (err.isOperational) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  } else {
    console.error('💥 未预期的错误:', err);
    
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
    });
  }
};

export const errorHandler = (
  err: ApiError | Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const apiError = err as ApiError;
  
  apiError.statusCode = apiError.statusCode || 500;
  apiError.status = apiError.status || 'error';
  
  if (isDevelopment) {
    sendErrorDev(apiError, res);
    return;
  }
  
  let error = { ...apiError };
  error.message = apiError.message;
  
  if (error.name === 'CastError') {
    error = handleCastErrorDB(error as Error.CastError);
  }
  
  if (error.code === 11000) {
    error = handleDuplicateFieldsDB(error);
  }
  
  if (error.name === 'ValidationError') {
    error = handleValidationErrorDB(error as Error.ValidationError);
  }
  
  if (error.name === 'JsonWebTokenError') {
    error = handleJwtError();
  }
  
  if (error.name === 'TokenExpiredError') {
    error = handleJwtExpiredError();
  }
  
  sendErrorProd(error, res);
};

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    message: `找不到 ${req.originalUrl} 路由`,
  });
};

export const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
