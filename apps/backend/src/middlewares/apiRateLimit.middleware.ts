import type { Request, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';

export function apiRateLimitKeyGenerator(request: Request): string {
  const userId = request.user?._id ?? request.firebaseIdentity?.uid;
  if (userId) return `user:${String(userId)}`;

  return `ip:${request.ip || request.socket.remoteAddress || 'unknown'}`;
}

export function createApiRateLimiter(limit = 600): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skip: (request) =>
      request.method === 'POST' &&
      request.path === '/api/v1/notifications/devices',
    keyGenerator: apiRateLimitKeyGenerator,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests. Please wait and try again.',
      errors: [],
    },
  });
}
