import { z } from 'zod';

const profileImageSchema = z.string().trim().url().max(2048).nullable().optional();

export const createFamilySchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    profileImage: profileImageSchema,
  })
  .strict();

export const joinFamilySchema = z
  .object({
    inviteCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-HJ-NP-Z2-9]{8}$/, 'Enter the 8-character family code.'),
  })
  .strict();

export const updateFamilySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    profileImage: profileImageSchema,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide a family name or image to update.');

export const memberIdParamsSchema = z.object({
  memberId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid family member.'),
});

export const updateMemberRoleSchema = z
  .object({
    role: z.enum(['admin', 'member']),
  })
  .strict();
