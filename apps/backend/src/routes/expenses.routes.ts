import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createExpense,
  deleteExpense,
  getExpense,
  listExpenses,
  updateExpense,
  uploadExpenseReceipt,
  deleteExpenseReceipt,
} from '../controllers/expenses.controller';
import { authMiddleware, requireFamilyMember } from '../middlewares/auth.middleware';
import { receiveUpload } from '../middlewares/upload.middleware';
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
const receiptUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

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
expensesRouter.post(
  '/:id/receipt',
  receiptUploadLimiter,
  receiveUpload,
  validate({
    body: emptyBodySchema,
    params: expenseIdParamsSchema,
    query: emptyQuerySchema,
  }),
  uploadExpenseReceipt,
);
expensesRouter.delete(
  '/:id/receipt',
  validate({
    body: emptyBodySchema,
    params: expenseIdParamsSchema,
    query: emptyQuerySchema,
  }),
  deleteExpenseReceipt,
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
