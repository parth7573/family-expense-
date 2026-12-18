import { FAMILY_DOCUMENT_TYPES } from '@family-expense-manager/shared';
import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');
const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}, 'Enter a valid calendar date.');
const expiryDateSchema = z.string().datetime({ offset: true }).or(dateOnlySchema);
const multipartBooleanSchema = z.preprocess((value) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}, z.boolean());
const optionalExpiryDateSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  expiryDateSchema.optional(),
);
const nullableExpiryDateSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  expiryDateSchema.nullable().optional(),
);

export const documentIdParamsSchema = z.object({ id: objectIdSchema }).strict();
export const listDocumentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    type: z.enum([...FAMILY_DOCUMENT_TYPES, 'bills'] as const).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export const createDocumentSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    type: z.enum(FAMILY_DOCUMENT_TYPES),
    notes: z.string().trim().max(1000).optional(),
    expiryDate: optionalExpiryDateSchema,
    reminderEnabled: multipartBooleanSchema.optional(),
  })
  .strict();

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    type: z.enum(FAMILY_DOCUMENT_TYPES).optional(),
    notes: z.string().trim().max(1000).optional(),
    expiryDate: nullableExpiryDateSchema,
    reminderEnabled: multipartBooleanSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');
