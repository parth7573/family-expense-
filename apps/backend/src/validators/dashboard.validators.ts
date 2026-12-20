import { z } from 'zod';

export const dashboardSummaryQuerySchema = z
  .object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(9999).optional(),
  })
  .strict()
  .refine(
    (query) =>
      (query.month === undefined && query.year === undefined) ||
      (query.month !== undefined && query.year !== undefined),
    'Provide both month and year, or neither.',
  );

export const monthlyTrendQuerySchema = z
  .object({
    months: z.coerce.number().int().min(1).max(24).default(6),
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(9999).optional(),
  })
  .strict()
  .refine(
    (query) =>
      (query.month === undefined && query.year === undefined) ||
      (query.month !== undefined && query.year !== undefined),
    'Provide both month and year, or neither.',
  );
