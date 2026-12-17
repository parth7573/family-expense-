import type { RequestHandler } from 'express';
import type { CategoryColorKey, CategoryIconKey } from '@family-expense-manager/shared';
import { Types } from 'mongoose';
import { ExpenseModel } from '../models/Expense.model';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';

export const listCategories: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request.familyId);
  const categories = await ExpenseCategoryModel.find({
    $or: [{ isSystem: true }, { familyId }],
    isDeleted: { $ne: true },
  }).sort({ isSystem: -1, name: 1 });

  return sendSuccess(response, 'Categories loaded.', {
    categories: categories.map(serializeCategory),
  });
});

export const createCategory: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request.familyId);
  const { name, iconKey, colorKey } = request.body as {
    name: string;
    iconKey: CategoryIconKey;
    colorKey: CategoryColorKey;
  };
  const normalizedName = name.toLowerCase();
  const duplicate = await ExpenseCategoryModel.findOne({
    normalizedName,
    isDeleted: { $ne: true },
    $or: [{ familyId }, { isSystem: true }],
  });
  if (duplicate) throw new AppError('A category with this name already exists.', 409);

  try {
    const category = await ExpenseCategoryModel.create({
      familyId,
      name,
      normalizedName,
      iconKey,
      colorKey,
      isSystem: false,
      isActive: true,
      isDeleted: false,
    });
    return sendSuccess(
      response,
      'Category created.',
      { category: serializeCategory(category) },
      201,
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError('A category with this name already exists.', 409);
    }
    throw error;
  }
});

export const updateCategory: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request.familyId);
  const { id } = request.params;
  const { name, iconKey, colorKey } = request.body as {
    name?: string;
    iconKey?: CategoryIconKey;
    colorKey?: CategoryColorKey;
  };
  const category = await ExpenseCategoryModel.findOne({
    _id: id,
    familyId,
    isSystem: false,
    isDeleted: { $ne: true },
  });
  if (!category) throw new AppError('Category not found.', 404);

  if (name) {
    const duplicate = await ExpenseCategoryModel.findOne({
      _id: { $ne: id },
      normalizedName: name.toLowerCase(),
      isDeleted: { $ne: true },
      $or: [{ familyId }, { isSystem: true }],
    });
    if (duplicate) throw new AppError('A category with this name already exists.', 409);
  }

  const updates = {
    ...(name ? { name, normalizedName: name.toLowerCase() } : {}),
    ...(iconKey ? { iconKey } : {}),
    ...(colorKey ? { colorKey } : {}),
  };

  try {
    const updated = await ExpenseCategoryModel.findOneAndUpdate(
      { _id: id, familyId, isSystem: false, isDeleted: { $ne: true } },
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!updated) throw new AppError('Category not found.', 404);
    return sendSuccess(response, 'Category updated.', { category: serializeCategory(updated) });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError('A category with this name already exists.', 409);
    }
    throw error;
  }
});

export const deleteCategory: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request.familyId);
  const { id } = request.params;
  const category = await ExpenseCategoryModel.findOne({
    _id: id,
    familyId,
    isSystem: false,
    isDeleted: { $ne: true },
  });
  if (!category) throw new AppError('Category not found.', 404);

  const hasExpenses = await ExpenseModel.exists({ familyId, categoryId: id });
  if (hasExpenses) {
    await ExpenseCategoryModel.updateOne(
      { _id: id, familyId, isSystem: false },
      { $set: { isActive: false } },
    );
    return sendSuccess(response, 'Category archived because it has expenses.', {
      categoryId: id,
      isActive: false,
      isDeleted: false,
    });
  }

  await ExpenseCategoryModel.deleteOne({ _id: id, familyId, isSystem: false });
  return sendSuccess(response, 'Category deleted.', {
    categoryId: id,
    isActive: false,
    isDeleted: true,
  });
});

function requireFamilyId(familyId: unknown): Types.ObjectId {
  if (!familyId) throw new AppError('Join a family to continue.', 403);
  return familyId as Types.ObjectId;
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

function serializeCategory(value: unknown) {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as { toObject?: () => unknown };
  const plain = typeof candidate.toObject === 'function' ? candidate.toObject() : value;
  if (typeof plain !== 'object' || plain === null) return null;
  const category = plain as Record<string, unknown>;

  return {
    id: String(category._id),
    name: category.name,
    iconKey: category.iconKey,
    colorKey: category.colorKey,
    isSystem: category.isSystem,
    isActive: category.isActive,
  };
}
