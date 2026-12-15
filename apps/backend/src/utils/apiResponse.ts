import type { Response } from 'express';
import type { ApiSuccessResponse } from '@family-expense-manager/shared';

export function sendSuccess<T>(
  response: Response,
  message: string,
  data: T,
  statusCode = 200,
): Response<ApiSuccessResponse<T>> {
  return response.status(statusCode).json({ success: true, message, data });
}
