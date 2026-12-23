import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid notification identifier.');

export const notificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  unreadOnly: z.enum(['true', 'false']).optional(),
}).strict();

export const notificationIdParamsSchema = z.object({ id: objectIdSchema }).strict();
export const notificationPreferencesSchema = z.object({
  expenses: z.boolean(),
  members: z.boolean(),
  budget: z.boolean(),
  documents: z.boolean(),
  reports: z.boolean(),
}).strict();
export const deviceTokenSchema = z.object({
  token: z.string().trim().min(1).max(4096),
  platform: z.enum(['ios', 'android']),
}).strict();
export const deviceTokenParamsSchema = z.object({
  token: z.string().min(1).max(4096),
}).strict();
