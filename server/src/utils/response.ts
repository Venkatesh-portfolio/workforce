import { Response } from 'express';

export function successResponse<T>(res: Response, data: T, message?: string, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
    ...(message && { message }),
  });
}

export function errorResponse(res: Response, error: string, statusCode = 400, details?: any) {
  return res.status(statusCode).json({
    success: false,
    error,
    ...(details && { details }),
  });
}

export function paginatedResponse<T>(res: Response, data: T[], total: number, page: number, limit: number) {
  const totalPages = Math.ceil(total / limit);
  return res.status(200).json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages },
  });
}

export function createdResponse<T>(res: Response, data: T, message?: string) {
  return res.status(201).json({
    success: true,
    data,
    ...(message && { message }),
  });
}
