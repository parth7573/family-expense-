import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

export const errorHandlerMiddleware: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    return next(error);
  }

  let statusCode = 500;
  let message = 'An unexpected error occurred.';
  let errors: unknown[] = [];

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Request validation failed.';
    errors = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Database validation failed.';
    errors = Object.values(error.errors).map((validationError) => validationError.message);
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = 'Invalid resource identifier.';
    errors = [error.message];
  } else {
    console.error('Unhandled request error:', error);
  }

  response.status(statusCode).json({ success: false, message, errors });
};
