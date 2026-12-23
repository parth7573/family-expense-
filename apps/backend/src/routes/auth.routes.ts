import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { registerProfile } from '../controllers/auth.controller';
import { firebaseTokenMiddleware } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  emptyParamsSchema,
  emptyQuerySchema,
  registerProfileSchema,
} from '../validators/auth.validators';

export const authRouter = Router();

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait and try again.',
    errors: [],
  },
});

authRouter.use(authRateLimit);
authRouter.post(
  '/register-profile',
  validate({
    body: registerProfileSchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  firebaseTokenMiddleware,
  registerProfile,
);
