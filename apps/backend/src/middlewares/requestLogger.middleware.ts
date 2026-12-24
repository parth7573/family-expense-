import type { RequestHandler } from 'express';

export const requestLoggerMiddleware: RequestHandler = (request, response, next) => {
  const startedAt = Date.now();
  response.on('finish', () => {
    const route = request.route?.path;
    const path = route ? `${request.baseUrl}${String(route)}` : request.path;
    const event = {
      level: response.statusCode >= 500 ? 'error' : 'info',
      event: 'http_request',
      method: request.method,
      path,
      statusCode: response.statusCode,
      durationMs: Date.now() - startedAt,
    };
    const output = JSON.stringify(event);
    if (response.statusCode >= 500) console.error(output);
    else console.info(output);
  });
  next();
};
