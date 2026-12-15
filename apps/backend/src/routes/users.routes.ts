import { Router } from 'express';
import { deleteMyAccount, getMyProfile, updateMyProfile } from '../controllers/users.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  emptyBodySchema,
  emptyParamsSchema,
  emptyQuerySchema,
  updateUserSchema,
} from '../validators/auth.validators';

export const usersRouter = Router();

usersRouter.use(...authMiddleware);
usersRouter.get(
  '/me',
  validate({ params: emptyParamsSchema, query: emptyQuerySchema }),
  getMyProfile,
);
usersRouter.patch(
  '/me',
  validate({
    body: updateUserSchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  updateMyProfile,
);
usersRouter.delete(
  '/me',
  validate({
    body: emptyBodySchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  deleteMyAccount,
);
