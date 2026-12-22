import { Router } from 'express';
import {
  createAllowance,
  createAllowanceTopUp,
  deleteAllowance,
  getAllowance,
  listAllowances,
  updateAllowance,
} from '../controllers/allowances.controller';
import {
  authMiddleware,
  requireFamilyAdmin,
  requireFamilyMember,
} from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { emptyBodySchema, emptyParamsSchema, emptyQuerySchema } from '../validators/auth.validators';
import {
  allowanceDetailQuerySchema,
  allowanceIdParamsSchema,
  createAllowanceSchema,
  createAllowanceTopUpSchema,
  listAllowancesQuerySchema,
  updateAllowanceSchema,
} from '../validators/allowance.validators';

export const allowancesRouter = Router();

allowancesRouter.use(...authMiddleware, requireFamilyMember);
allowancesRouter.get(
  '/',
  validate({ params: emptyParamsSchema, query: listAllowancesQuerySchema }),
  listAllowances,
);
allowancesRouter.post(
  '/',
  requireFamilyAdmin,
  validate({ params: emptyParamsSchema, query: emptyQuerySchema, body: createAllowanceSchema }),
  createAllowance,
);
allowancesRouter.get(
  '/:id',
  validate({ params: allowanceIdParamsSchema, query: allowanceDetailQuerySchema }),
  getAllowance,
);
allowancesRouter.post(
  '/:id/top-ups',
  requireFamilyAdmin,
  validate({
    params: allowanceIdParamsSchema,
    query: emptyQuerySchema,
    body: createAllowanceTopUpSchema,
  }),
  createAllowanceTopUp,
);
allowancesRouter.patch(
  '/:id',
  requireFamilyAdmin,
  validate({
    params: allowanceIdParamsSchema,
    query: emptyQuerySchema,
    body: updateAllowanceSchema,
  }),
  updateAllowance,
);
allowancesRouter.delete(
  '/:id',
  requireFamilyAdmin,
  validate({
    params: allowanceIdParamsSchema,
    query: emptyQuerySchema,
    body: emptyBodySchema,
  }),
  deleteAllowance,
);
