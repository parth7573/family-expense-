import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid category identifier.');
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
    categoryLimits: z
      .array(
        z
          .object({
            categoryId: objectIdSchema,
            limitPaise: z.number().int().safe().min(0),
          })
          .strict(),
      )
      .max(100)
      .refine(
        (limits) => new Set(limits.map(({ categoryId }) => categoryId.toLowerCase())).size === limits.length,
        'Each category may only have one budget limit.',
      ),
  })
  .strict();

export const copyBudgetSchema = z
  .object({
    month: monthSchema,
    year: yearSchema,
  })
  .strict();

export const monthlyReportQuerySchema = budgetMonthQuerySchema;

export const yearlyReportQuerySchema = z
  .object({ year: yearSchema.optional() })
  .strict();
