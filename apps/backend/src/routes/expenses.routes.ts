import { Router } from 'express';
import {
  createExpense,
  deleteExpense,
  getExpense,
  listExpenses,
  updateExpense,
} from '../controllers/expenses.controller';
import { authMiddleware, requireFamilyMember } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  emptyBodySchema,
  emptyParamsSchema,
  emptyQuerySchema,
} from '../validators/auth.validators';
import {
  createExpenseSchema,
  expenseIdParamsSchema,
  listExpensesQuerySchema,
  updateExpenseSchema,
} from '../validators/expense.validators';

export const expensesRouter = Router();

expensesRouter.use(...authMiddleware, requireFamilyMember);

expensesRouter.post(
  '/',
  validate({
    body: createExpenseSchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  createExpense,
);
expensesRouter.get(
  '/',
  validate({
    params: emptyParamsSchema,
    query: listExpensesQuerySchema,
  }),
  listExpenses,
);
expensesRouter.get(
  '/:id',
  validate({
    params: expenseIdParamsSchema,
    query: emptyQuerySchema,
  }),
  getExpense,
);
expensesRouter.patch(
  '/:id',
  validate({
    body: updateExpenseSchema,
    params: expenseIdParamsSchema,
    query: emptyQuerySchema,
  }),
  updateExpense,
);
expensesRouter.delete(
  '/:id',
  validate({
    body: emptyBodySchema,
    params: expenseIdParamsSchema,
    query: emptyQuerySchema,
  }),
  deleteExpense,
);
