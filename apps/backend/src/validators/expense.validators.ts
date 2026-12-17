import { PAYMENT_METHODS } from '@family-expense-manager/shared';
import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');
export const expenseIdParamsSchema = z.object({ id: objectIdSchema });
const amountPaiseSchema = z.number().int().safe().min(1).max(1_000_000_000);
const expenseDateSchema = z.string().datetime({ offset: true });
const receiptSchema = z
  .object({
    url: z.string().trim().url().max(2048),
    publicId: z.string().trim().min(1).max(255),
  })
  .strict();

const expenseFieldsSchema = {
  title: z.string().trim().max(160).optional(),
  amountPaise: amountPaiseSchema,
  categoryId: objectIdSchema,
  paidBy: objectIdSchema.optional(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  expenseDate: expenseDateSchema,
  description: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(1000).optional(),
  receipt: receiptSchema.optional(),
};

export const createExpenseSchema = z.object(expenseFieldsSchema).strict();

export const updateExpenseSchema = z
  .object({
    title: expenseFieldsSchema.title,
    amountPaise: expenseFieldsSchema.amountPaise.optional(),
    categoryId: expenseFieldsSchema.categoryId.optional(),
    paidBy: expenseFieldsSchema.paidBy,
    paymentMethod: expenseFieldsSchema.paymentMethod.optional(),
    expenseDate: expenseFieldsSchema.expenseDate.optional(),
    description: expenseFieldsSchema.description,
    notes: expenseFieldsSchema.notes,
    receipt: receiptSchema.nullable().optional(),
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

const amountFilterSchema = z.coerce.number().int().safe().min(0).max(1_000_000_000);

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
