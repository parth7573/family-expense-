import { PAYMENT_METHODS } from '@family-expense-manager/shared';
import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');
export const expenseIdParamsSchema = z.object({ id: objectIdSchema });
const MAX_EXPENSE_AMOUNT_PAISE = 10_000_000_000;
const amountPaiseSchema = z.number().int().safe().min(1).max(MAX_EXPENSE_AMOUNT_PAISE);
const expenseDateSchema = z.string().datetime({ offset: true });
const expenseFieldsSchema = {
  title: z.string().trim().max(160).optional(),
  amountPaise: amountPaiseSchema,
  categoryId: objectIdSchema,
  allowanceId: objectIdSchema.optional(),
  paidBy: objectIdSchema.optional(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  expenseDate: expenseDateSchema,
  description: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(1000).optional(),
};

export const createExpenseSchema = z.object(expenseFieldsSchema).strict();

export const updateExpenseSchema = z
  .object({
    title: expenseFieldsSchema.title,
    amountPaise: expenseFieldsSchema.amountPaise.optional(),
    categoryId: expenseFieldsSchema.categoryId.optional(),
    paidBy: expenseFieldsSchema.paidBy,
    allowanceId: objectIdSchema.nullable().optional(),
    paymentMethod: expenseFieldsSchema.paymentMethod.optional(),
    expenseDate: expenseFieldsSchema.expenseDate.optional(),
    description: expenseFieldsSchema.description,
    notes: expenseFieldsSchema.notes,
  })
  .strict()
  .refine(
    (value) => Object.keys(value).length > 0,
    'Provide at least one expense field to update.',
  );

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, 'Enter a valid calendar date.');

const amountFilterSchema = z.coerce.number().int().safe().min(0).max(MAX_EXPENSE_AMOUNT_PAISE);

export const listExpensesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    search: z.string().trim().max(100).optional(),
    memberId: objectIdSchema.optional(),
    categoryId: objectIdSchema.optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    dateFrom: dateOnlySchema.optional(),
    dateTo: dateOnlySchema.optional(),
    minAmountPaise: amountFilterSchema.optional(),
    maxAmountPaise: amountFilterSchema.optional(),
  })
  .strict()
  .refine(
    (value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo,
    'dateFrom must be on or before dateTo.',
  )
  .refine(
    (value) =>
      value.minAmountPaise === undefined ||
      value.maxAmountPaise === undefined ||
      value.minAmountPaise <= value.maxAmountPaise,
    'minAmountPaise must be less than or equal to maxAmountPaise.',
  );
