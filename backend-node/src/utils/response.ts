import { Response } from 'express';

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
  pagination?: PaginationInfo;
}

export function successResponse<T>(
  res: Response,
  data: T,
  options?: {
    message?: string;
    statusCode?: number;
    pagination?: PaginationInfo;
  }
): Response {
  const response: ApiResponse<T> = {
    success: true,
    data,
    ...(options?.message && { message: options.message }),
    ...(options?.pagination && { pagination: options.pagination }),
  };
  
  return res.status(options?.statusCode || 200).json(response);
}

export function errorResponse(
  res: Response,
  message: string,
  options?: {
    statusCode?: number;
    errors?: string[];
  }
): Response {
  const response: ApiResponse = {
    success: false,
    message,
    ...(options?.errors && { errors: options.errors }),
  };
  
  return res.status(options?.statusCode || 400).json(response);
}

export function createdResponse<T>(
  res: Response,
  data: T,
  message?: string
): Response {
  return successResponse(res, data, {
    message: message || '创建成功',
    statusCode: 201,
  });
}

export function noContentResponse(res: Response): Response {
  return res.status(204).send();
}

export function paginatedResponse<T>(
  res: Response,
  data: T[],
  pagination: PaginationInfo
): Response {
  return successResponse(res, data, { pagination });
}

export function calculatePagination(
  page: number = 1,
  limit: number = 10,
  total: number
): PaginationInfo {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
  };
}

export function getPaginationParams(query: { page?: string; limit?: string }): {
  page: number;
  limit: number;
  skip: number;
} {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '10', 10)));
  const skip = (page - 1) * limit;
  
  return { page, limit, skip };
}
