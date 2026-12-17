import { Router } from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../controllers/categories.controller';
import {
  authMiddleware,
  requireFamilyAdmin,
  requireFamilyMember,
} from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  emptyBodySchema,
  emptyParamsSchema,
  emptyQuerySchema,
} from '../validators/auth.validators';
import {
  categoryIdParamsSchema,
  createCategorySchema,
  updateCategorySchema,
} from '../validators/category.validators';

export const categoriesRouter = Router();

categoriesRouter.use(...authMiddleware, requireFamilyMember);

categoriesRouter.get(
  '/',
  validate({ params: emptyParamsSchema, query: emptyQuerySchema }),
  listCategories,
);
categoriesRouter.post(
  '/',
  validate({
    body: createCategorySchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  createCategory,
);
categoriesRouter.patch(
  '/:id',
  validate({
    body: updateCategorySchema,
    params: categoryIdParamsSchema,
    query: emptyQuerySchema,
  }),
  requireFamilyAdmin,
  updateCategory,
);
categoriesRouter.delete(
  '/:id',
  validate({
    body: emptyBodySchema,
    params: categoryIdParamsSchema,
    query: emptyQuerySchema,
  }),
  requireFamilyAdmin,
  deleteCategory,
);
