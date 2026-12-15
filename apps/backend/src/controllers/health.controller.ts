import type { RequestHandler } from 'express';
import { sendSuccess } from '../utils/apiResponse';

export const getHealth: RequestHandler = (_request, response) => {
  return sendSuccess(response, 'API is healthy.', {
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
};
