import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');
const amountPaiseSchema = z.number().int().safe().min(1).max(10_000_000_000);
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

export const allowanceIdParamsSchema = z.object({ id: objectIdSchema });

export const listAllowancesQuerySchema = z.object({}).strict();

export const createAllowanceSchema = z
  .object({
    memberUserId: objectIdSchema,
    name: z.string().trim().min(1).max(80),
    amountPaise: amountPaiseSchema,
    startDate: dateOnlySchema,
    endDate: dateOnlySchema.optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((value) => !value.endDate || value.startDate <= value.endDate, {
    message: 'Start date must not be after end date.',
    path: ['endDate'],
  });

export const createAllowanceTopUpSchema = z
  .object({
    amountPaise: amountPaiseSchema,
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const updateAllowanceSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    endDate: dateOnlySchema.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one allowance field.');

export const allowanceDetailQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
