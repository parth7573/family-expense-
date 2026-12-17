import { CATEGORY_COLOR_KEYS, CATEGORY_ICON_KEYS } from '@family-expense-manager/shared';
import { z } from 'zod';

const categoryFieldsSchema = {
  name: z.string().trim().min(1).max(80),
  iconKey: z.enum(CATEGORY_ICON_KEYS),
  colorKey: z.enum(CATEGORY_COLOR_KEYS),
};

export const createCategorySchema = z.object(categoryFieldsSchema).strict();

export const updateCategorySchema = z
  .object({
    name: categoryFieldsSchema.name.optional(),
    iconKey: categoryFieldsSchema.iconKey.optional(),
    colorKey: categoryFieldsSchema.colorKey.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide a category name, icon, or color.');

export const categoryIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid category.'),
});
