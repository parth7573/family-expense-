import { z } from 'zod';

export const registerProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().max(30).optional(),
    language: z.enum(['en', 'hi', 'gu']).default('en'),
  })
  .strict();

export const emptyBodySchema = z.union([z.object({}).strict(), z.undefined()]);
export const emptyParamsSchema = z.object({}).strict();
export const emptyQuerySchema = z.object({}).strict();

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    profileImage: z.string().trim().url().max(2048).nullable().optional(),
    language: z.enum(['en', 'hi', 'gu']).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).length > 0,
    'Provide at least one profile field to update.',
  );
