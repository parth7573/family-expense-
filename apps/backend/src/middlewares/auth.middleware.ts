import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

export const authMiddleware: RequestHandler = (_request, _response, next) => {
  next(new AppError('Authentication is not implemented yet.', 501));
};
