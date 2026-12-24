import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';
import { env } from '../config/env';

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
  }

  const isProduction = env.NODE_ENV === 'production';
  if (isProduction && statusCode >= 500) {
    message = 'An unexpected error occurred.';
    errors = [];
  } else if (isProduction && error instanceof mongoose.Error.CastError) {
    message = 'Invalid resource identifier.';
    errors = [];
  } else if (isProduction && error instanceof mongoose.Error.ValidationError) {
    message = 'Request validation failed.';
    errors = [];
  }
  const code = isProduction && statusCode >= 500 ? undefined : errorCode(error);
  const responseBody = {
    success: false,
    message,
    errors,
    ...(code === undefined ? {} : { code }),
  };
  if (isProduction) {
    const diagnostic = JSON.stringify({
      level: statusCode >= 500 ? 'error' : 'warn',
      event: 'http_error',
      method: _request.method,
      path: _request.route?.path ?? _request.path,
      statusCode,
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    if (statusCode >= 500) console.error(diagnostic);
    else console.warn(diagnostic);
  } else {
    const diagnostic = redactDiagnostic({
      method: _request.method,
      path: _request.path,
      statusCode,
      error: errorDetails(error),
      response: responseBody,
    });
    if (statusCode >= 500) console.error('[api] Request failed:', diagnostic);
    else console.warn('[api] Request rejected:', diagnostic);
  }

  response.status(statusCode).json(responseBody);
};

function errorCode(error: unknown): string | number | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' || typeof code === 'number' ? code : undefined;
}

function errorDetails(error: unknown): Record<string, unknown> {
  if (error instanceof ZodError) {
    return {
      name: error.name,
      message: 'Request validation failed.',
      issueCount: error.issues.length,
    };
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return { name: error.name, message: 'Database validation failed.' };
  }
  if (typeof error !== 'object' || error === null) return { message: String(error) };
  const candidate = error as {
    name?: unknown;
    message?: unknown;
    code?: unknown;
    http_code?: unknown;
  };
  return {
    name: typeof candidate.name === 'string' ? candidate.name : 'Error',
    message: typeof candidate.message === 'string' ? candidate.message : String(error),
    ...(typeof candidate.code === 'string' || typeof candidate.code === 'number'
      ? { code: candidate.code }
      : {}),
    ...(typeof candidate.http_code === 'number' ? { httpCode: candidate.http_code } : {}),
  };
}

function redactDiagnostic(value: unknown, key = ''): unknown {
  if (
    /(authorization|token|secret|signature|api.?key|password|url|uri|buffer|file)/i.test(key)
  ) {
    return '[redacted]';
  }
  if (typeof value === 'string') {
    return value
      .replace(/(?:https?|file|content):\/\/[^\s"'<>]+/gi, '[redacted-url]')
      .replace(
        /\b(api[_-]?key|api[_-]?secret|signature|token|password)\s*[:=]\s*[^,\s;&]+/gi,
        '$1=[redacted]',
      )
      .replace(/Bearer\s+[A-Za-z0-9._~+/-]+/gi, 'Bearer [redacted]');
  }
  if (Array.isArray(value)) return value.map((item) => redactDiagnostic(item));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([field, item]) => [field, redactDiagnostic(item, field)]),
    );
  }
  return value;
}
