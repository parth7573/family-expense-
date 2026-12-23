import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid member identifier.');
const monthSchema = z.coerce.number().int().min(1).max(12);
const yearSchema = z.coerce.number().int().min(2000).max(9999);
const monthYearFields = {
  month: monthSchema.optional(),
  year: yearSchema.optional(),
};

function hasMonthAndYear(query: { month?: number; year?: number }): boolean {
  return (
    (query.month === undefined && query.year === undefined) ||
    (query.month !== undefined && query.year !== undefined)
  );
}

export const budgetMonthQuerySchema = z
  .object(monthYearFields)
  .strict()
  .refine(hasMonthAndYear, 'Provide both month and year, or neither.');

export const upsertBudgetSchema = z
  .object({
    month: monthSchema,
    year: yearSchema,
    totalBudgetPaise: z.number().int().safe().min(1),
    memberLimits: z
      .array(
        z
          .object({
            userId: objectIdSchema,
            limitPaise: z.number().int().safe().min(0),
          })
          .strict(),
      )
      .max(100)
      .refine(
        (limits) => new Set(limits.map(({ userId }) => userId.toLowerCase())).size === limits.length,
        'Each member may only have one budget limit.',
      ),
  })
  .strict();

export const copyBudgetSchema = z
  .object({
    month: monthSchema,
    year: yearSchema,
  })
  .strict();

export const budgetPreviewSchema = z
  .object({
    month: monthSchema.optional(),
    year: yearSchema.optional(),
    amountPaise: z.number().int().safe().min(1),
    paidBy: objectIdSchema.optional(),
    expenseDate: z.string().datetime(),
    excludeExpenseId: objectIdSchema.optional(),
  })
  .strict()
  .refine(hasMonthAndYear, 'Provide both month and year, or neither.');

export const monthlyReportQuerySchema = budgetMonthQuerySchema;

export const yearlyReportQuerySchema = z
  .object({ year: yearSchema.optional() })
  .strict();
