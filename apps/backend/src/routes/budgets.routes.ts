import { Router } from 'express';
import {
  copyPreviousBudget,
  getBudget,
  upsertBudget,
} from '../controllers/budgets.controller';
import {
  authMiddleware,
  requireFamilyAdmin,
  requireFamilyMember,
} from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { emptyParamsSchema, emptyQuerySchema } from '../validators/auth.validators';
import {
  budgetMonthQuerySchema,
  copyBudgetSchema,
  upsertBudgetSchema,
} from '../validators/budget.validators';

export const budgetsRouter = Router();

budgetsRouter.use(...authMiddleware, requireFamilyMember);
budgetsRouter.get(
  '/',
  validate({
    params: emptyParamsSchema,
    query: budgetMonthQuerySchema,
  }),
  getBudget,
);
budgetsRouter.put(
  '/',
  requireFamilyAdmin,
  validate({
    params: emptyParamsSchema,
    query: emptyQuerySchema,
    body: upsertBudgetSchema,
  }),
  upsertBudget,
);
budgetsRouter.post(
  '/copy-previous',
  requireFamilyAdmin,
  validate({
    params: emptyParamsSchema,
    query: emptyQuerySchema,
    body: copyBudgetSchema,
  }),
  copyPreviousBudget,
);
