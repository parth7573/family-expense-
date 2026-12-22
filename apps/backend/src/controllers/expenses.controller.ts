import type { Request, RequestHandler } from 'express';
import { Types, type ClientSession } from 'mongoose';
import type { PaymentMethod } from '@family-expense-manager/shared';
import { AuditLogModel } from '../models/AuditLog.model';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { ExpenseModel } from '../models/Expense.model';
import { AllowanceModel } from '../models/Allowance.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { UserModel } from '../models/User.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { runAtomic } from '../utils/mongoTransaction';
import { getIstDateParts, getIstDayRange } from '../utils/istDateRange';
import { listExpensesQuerySchema } from '../validators/expense.validators';
import { getSignedAssetUrl, deleteCloudinaryAsset } from '../config/cloudinary';
import { validateImageUpload, uploadMemoryFile } from '../middlewares/upload.middleware';

const POPULATE_EXPENSES = [
  { path: 'categoryId', select: 'name iconKey colorKey isSystem isActive' },
  { path: 'paidBy', select: 'displayName profileImage' },
  { path: 'createdBy', select: 'displayName profileImage' },
];

export const createExpense: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const input = request.body as {
    title?: string;
    amountPaise: number;
    categoryId: string;
    paidBy?: string;
    paymentMethod: PaymentMethod;
    expenseDate: string;
    description?: string;
    notes?: string;
    allowanceId?: string;
  };

  const category = await findAvailableCategory(input.categoryId, familyId);
  const paidById = input.paidBy ?? idOf(user._id);
  const paidByMember = await FamilyMemberModel.findOne({
    familyId,
    userId: paidById,
    status: 'active',
  });
  if (!paidByMember) throw new AppError('Choose an active member of this family.', 400);
  if (input.allowanceId) {
    await validateAllowanceUse(request, input.allowanceId, familyId, paidById);
  }

  const paidByUser =
    paidById === idOf(user._id) ? user : await UserModel.findOne({ _id: paidById, isActive: true });
  if (!paidByUser) throw new AppError('The selected family member is not available.', 400);

  const expenseId = new Types.ObjectId();
  const auditId = new Types.ObjectId();
  const expenseDate = new Date(input.expenseDate);
  const expenseValues = {
    _id: expenseId,
    familyId,
    createdBy: user._id,
    paidBy: paidById,
    ...(input.allowanceId
      ? { allowanceId: input.allowanceId, isAllowanceExpense: true }
      : { isAllowanceExpense: false }),
    title: input.title?.trim() || category.name,
    amountPaise: input.amountPaise,
    categoryId: input.categoryId,
    paymentMethod: input.paymentMethod,
    expenseDate,
    ...(input.description ? { description: input.description } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
    isDeleted: false,
  };
  const created = await runAtomic(
    async (session) => {
      const options = session ? { session } : {};
      const [expense] = await ExpenseModel.create([expenseValues], options);
      const after = serializeExpense(expense, {
        category,
        createdBy: user,
        paidBy: paidByUser,
      });
      await AuditLogModel.create(
        [
          {
            _id: auditId,
            familyId,
            userId: user._id,
            action: 'expense_created',
            entityType: 'Expense',
            entityId: expenseId,
            after: auditSnapshot(after),
          },
        ],
        options,
      );
      return expense;
    },
    async () => {
      await AuditLogModel.deleteOne({ _id: auditId });
      await ExpenseModel.deleteOne({ _id: expenseId, familyId });
    },
  );

  return sendSuccess(
    response,
    'Expense added.',
    {
      expense: await serializeExpenseWithReceipt(created, {
        category,
        createdBy: user,
        paidBy: paidByUser,
      }),
    },
    201,
  );
});

export const listExpenses: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = listExpensesQuerySchema.parse(request.query);

  const filter: Record<string, unknown> = {
    familyId,
    isDeleted: false,
    isAllowanceExpense: { $ne: true },
  };
  if (query.search) filter.title = { $regex: escapeRegex(query.search), $options: 'i' };
  if (query.memberId) filter.paidBy = query.memberId;
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.minAmountPaise !== undefined || query.maxAmountPaise !== undefined) {
    filter.amountPaise = {
      ...(query.minAmountPaise !== undefined ? { $gte: query.minAmountPaise } : {}),
      ...(query.maxAmountPaise !== undefined ? { $lte: query.maxAmountPaise } : {}),
    };
  }
  if (query.dateFrom || query.dateTo) {
    filter.expenseDate = {
      ...(query.dateFrom ? { $gte: getIstDayRange(query.dateFrom).start } : {}),
      ...(query.dateTo ? { $lt: getIstDayRange(query.dateTo).end } : {}),
    };
  }

  const [expenses, total] = await Promise.all([
    ExpenseModel.find(filter)
      .populate(POPULATE_EXPENSES)
      .sort({ expenseDate: -1, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    ExpenseModel.countDocuments(filter),
  ]);
  const totalPages = Math.ceil(total / query.limit);

  return sendSuccess(response, 'Expenses loaded.', {
    expenses: await Promise.all(expenses.map((expense) => serializeExpenseWithReceipt(expense))),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1 && total > 0,
    },
  });
});

export const getExpense: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const expense = await ExpenseModel.findOne({
    _id: request.params.id,
    familyId,
    isDeleted: false,
  }).populate(POPULATE_EXPENSES);
  if (!expense) throw new AppError('Expense not found.', 404);
  assertCanViewAllowanceExpense(request, expense);

  return sendSuccess(response, 'Expense loaded.', {
    expense: await serializeExpenseWithReceipt(expense),
  });
});

export const updateExpense: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const expense = await ExpenseModel.findOne({
    _id: request.params.id,
    familyId,
    isDeleted: false,
  });
  if (!expense) throw new AppError('Expense not found.', 404);
  assertCanViewAllowanceExpense(request, expense);
  assertCanManageExpense(request, expense);

  const input = request.body as {
    title?: string;
    amountPaise?: number;
    categoryId?: string;
    paidBy?: string;
    paymentMethod?: string;
    expenseDate?: string;
    description?: string;
    notes?: string;
    allowanceId?: string | null;
  };
  const before = toPlain(expense);
  const existingCategoryId = idOf(before.categoryId);
  let category: unknown;
  if (input.categoryId && input.categoryId !== existingCategoryId) {
    category = await findAvailableCategory(input.categoryId, familyId);
  } else if (input.title?.trim() === '') {
    category = await ExpenseCategoryModel.findOne({
      _id: existingCategoryId,
      isDeleted: { $ne: true },
      $or: [{ isSystem: true }, { familyId }],
    });
    if (!category) throw new AppError('Choose an active category from this family.', 400);
  }
  const paidById = input.paidBy ?? idOf(before.paidBy);
  const nextAllowanceId =
    input.allowanceId === undefined
      ? idOf(before.allowanceId) || undefined
      : input.allowanceId ?? undefined;
  if (nextAllowanceId) {
    await validateAllowanceUse(request, nextAllowanceId, familyId, paidById);
  }

  let paidByUser: unknown;
  if (input.paidBy) {
    const paidByMember = await FamilyMemberModel.findOne({
      familyId,
      userId: paidById,
      status: 'active',
    });
    if (!paidByMember) throw new AppError('Choose an active member of this family.', 400);
    paidByUser =
      paidById === idOf(user._id)
        ? user
        : await UserModel.findOne({ _id: paidById, isActive: true });
    if (!paidByUser) throw new AppError('The selected family member is not available.', 400);
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) {
    const categoryName = toPlain(category).name;
    updates.title =
      input.title.trim() || (typeof categoryName === 'string' ? categoryName : before.title);
  }
  if (input.amountPaise !== undefined) updates.amountPaise = input.amountPaise;
  if (input.categoryId !== undefined) updates.categoryId = input.categoryId;
  if (input.paidBy !== undefined) updates.paidBy = input.paidBy;
  if (input.paymentMethod !== undefined) updates.paymentMethod = input.paymentMethod;
  if (input.expenseDate !== undefined) updates.expenseDate = new Date(input.expenseDate);
  if (input.description !== undefined) updates.description = input.description;
  if (input.notes !== undefined) updates.notes = input.notes;
  if (input.allowanceId !== undefined) {
    updates.allowanceId = input.allowanceId;
    updates.isAllowanceExpense = input.allowanceId !== null;
  }

  const auditId = new Types.ObjectId();
  const beforeSnapshot = expenseSnapshot(before);
  const updated = await runAtomic(
    async (session) => {
      const after = await findAndUpdateExpense(request.params.id, familyId, updates, session);
      if (!after) throw new AppError('Expense not found.', 404);
      await AuditLogModel.create(
        [
          {
            _id: auditId,
            familyId,
            userId: user._id,
            action: 'expense_updated',
            entityType: 'Expense',
            entityId: after._id,
            before: beforeSnapshot,
            after: expenseSnapshot(toPlain(after)),
          },
        ],
        session ? { session } : {},
      );
      return after;
    },
    async () => {
      await AuditLogModel.deleteOne({ _id: auditId });
      const restore = restorableExpenseFields(before);
      const fields = Object.entries(restore);
      const restoreSet = Object.fromEntries(fields.filter(([, value]) => value !== undefined));
      const restoreUnset = Object.fromEntries(
        fields.filter(([, value]) => value === undefined).map(([field]) => [field, 1]),
      );
      await ExpenseModel.updateOne(
        { _id: request.params.id, familyId },
        { $set: restoreSet, $unset: restoreUnset },
      );
    },
  );

  return sendSuccess(response, 'Expense updated.', {
    expense: await serializeExpenseWithReceipt(updated, {
      ...(category ? { category } : {}),
      ...(paidByUser ? { paidBy: paidByUser } : {}),
    }),
  });
});

export const deleteExpense: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const expense = await ExpenseModel.findOne({
    _id: request.params.id,
    familyId,
    isDeleted: false,
  });
  if (!expense) throw new AppError('Expense not found.', 404);
  assertCanViewAllowanceExpense(request, expense);
  assertCanManageExpense(request, expense);

  const before = toPlain(expense);
  const deletedAt = new Date();
  const auditId = new Types.ObjectId();
  const deletedBy = idOf(user._id);
  await runAtomic(
    async (session) => {
      const options = session ? { session } : {};
      const result = await ExpenseModel.updateOne(
        { _id: request.params.id, familyId, isDeleted: false },
        { $set: { isDeleted: true, deletedAt, deletedBy: user._id } },
        options,
      );
      if (result.matchedCount === 0) throw new AppError('Expense not found.', 404);
      await AuditLogModel.create(
        [
          {
            _id: auditId,
            familyId,
            userId: user._id,
            action: 'expense_deleted',
            entityType: 'Expense',
            entityId: expense._id,
            before: expenseSnapshot(before),
            after: { ...expenseSnapshot(before), isDeleted: true, deletedAt, deletedBy },
          },
        ],
        options,
      );
    },
    async () => {
      await AuditLogModel.deleteOne({ _id: auditId });
      await ExpenseModel.updateOne(
        { _id: request.params.id, familyId },
        { $set: { isDeleted: false }, $unset: { deletedAt: 1, deletedBy: 1 } },
      );
    },
  );

  return sendSuccess(response, 'Expense deleted.', {
    expenseId: request.params.id,
    isDeleted: true,
  });
});

export const uploadExpenseReceipt: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const expense = await ExpenseModel.findOne({
    _id: request.params.id,
    familyId,
    isDeleted: false,
  });
  if (!expense) throw new AppError('Expense not found.', 404);
  assertCanViewAllowanceExpense(request, expense);
  assertCanManageExpense(request, expense);

  const file = validateImageUpload(request);
  const asset = await uploadMemoryFile(file, `families/${familyId}/receipts`);
  const before = toPlain(expense);
  const previous = before.receipt;
  const updated = await ExpenseModel.findOneAndUpdate(
    { _id: request.params.id, familyId, isDeleted: false },
    { $set: { receipt: asset } },
    { new: true, runValidators: true },
  ).populate(POPULATE_EXPENSES);
  if (!updated) {
    await deleteCloudinaryAsset(asset);
    throw new AppError('Expense not found.', 404);
  }
  await AuditLogModel.create({
    familyId,
    userId: user._id,
    action: 'expense_receipt_updated',
    entityType: 'Expense',
    entityId: expense._id,
    before: { receipt: before.receipt ?? null },
    after: { receipt: asset },
  });
  if (isStoredAsset(previous)) await deleteCloudinaryAsset(previous);
  return sendSuccess(response, 'Expense receipt uploaded.', {
    expense: await serializeExpenseWithReceipt(updated),
  });
});

export const deleteExpenseReceipt: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const expense = await ExpenseModel.findOne({
    _id: request.params.id,
    familyId,
    isDeleted: false,
  });
  if (!expense) throw new AppError('Expense not found.', 404);
  assertCanViewAllowanceExpense(request, expense);
  assertCanManageExpense(request, expense);

  const before = toPlain(expense);
  const previous = before.receipt;
  const updated = await ExpenseModel.findOneAndUpdate(
    { _id: request.params.id, familyId, isDeleted: false },
    { $unset: { receipt: 1 } },
    { new: true, runValidators: true },
  ).populate(POPULATE_EXPENSES);
  if (!updated) throw new AppError('Expense not found.', 404);
  await AuditLogModel.create({
    familyId,
    userId: user._id,
    action: 'expense_receipt_deleted',
    entityType: 'Expense',
    entityId: expense._id,
    before: { receipt: before.receipt ?? null },
    after: { receipt: null },
  });
  if (isStoredAsset(previous)) await deleteCloudinaryAsset(previous);
  return sendSuccess(response, 'Expense receipt removed.', {
    expense: await serializeExpenseWithReceipt(updated),
  });
});

async function findAvailableCategory(categoryId: string, familyId: Types.ObjectId) {
  const category = await ExpenseCategoryModel.findOne({
    _id: categoryId,
    isDeleted: { $ne: true },
    isActive: true,
    $or: [{ isSystem: true }, { familyId }],
  });
  if (!category) throw new AppError('Choose an active category from this family.', 400);
  return category;
}

async function findAndUpdateExpense(
  expenseId: string,
  familyId: Types.ObjectId,
  updates: Record<string, unknown>,
  session?: ClientSession,
) {
  return ExpenseModel.findOneAndUpdate(
    { _id: expenseId, familyId, isDeleted: false },
    { $set: updates },
    { new: true, runValidators: true, ...(session ? { session } : {}) },
  ).populate(POPULATE_EXPENSES);
}

function assertCanManageExpense(request: Request, expense: unknown): void {
  if (request.familyRole === 'admin') return;
  const creatorId = idOf(toPlain(expense).createdBy);
  if (creatorId !== idOf(request.user?._id)) {
    throw new AppError('You can only change expenses you added.', 403);
  }
}

async function validateAllowanceUse(
  request: Request,
  allowanceId: string,
  familyId: Types.ObjectId,
  paidById: string,
): Promise<void> {
  const allowance = await AllowanceModel.findOne({
    _id: allowanceId,
    familyId,
    isDeleted: false,
    isActive: true,
  }).select('memberUserId startDate endDate');
  if (!allowance) throw new AppError('Choose an active allowance from this family.', 400);
  const today = getIstDateParts(new Date());
  const toDateKey = (date: Date) => formatDateParts(getIstDateParts(date));
  const todayKey = formatDateParts(today);
  const startKey = toDateKey(allowance.startDate);
  const endKey = allowance.endDate ? toDateKey(allowance.endDate) : undefined;
  if (startKey > todayKey || (endKey && endKey < todayKey)) {
    throw new AppError('This allowance is outside its active date range.', 400);
  }
  if (idOf(allowance.memberUserId) !== paidById) {
    throw new AppError('This allowance belongs to another family member.', 403);
  }
  if (idOf(request.user?._id) !== paidById) {
    throw new AppError('You can only use your own allowance.', 403);
  }
}

function formatDateParts(parts: { year: number; month: number; day: number }): string {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

function assertCanViewAllowanceExpense(request: Request, expense: unknown): void {
  const plain = toPlain(expense);
  if (plain.isAllowanceExpense !== true) return;
  if (request.familyRole === 'admin' || idOf(plain.paidBy) === idOf(request.user?._id)) return;
  throw new AppError('This allowance expense is not available.', 404);
}

function requireUser(request: Request) {
  if (!request.user) throw new AppError('Please log in to continue.', 401);
  return request.user;
}

function requireFamilyId(request: Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toPlain(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return {};
  const candidate = value as { toObject?: () => unknown };
  const plain = typeof candidate.toObject === 'function' ? candidate.toObject() : value;
  if (typeof plain !== 'object' || plain === null) return {};
  return plain as Record<string, unknown>;
}

function idOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Types.ObjectId) return value.toHexString();
  const record = toPlain(value);
  if (record._id !== undefined) return idOf(record._id);
  return '';
}

function serializeExpense(
  value: unknown,
  overrides: { category?: unknown; paidBy?: unknown; createdBy?: unknown } = {},
) {
  const expense = toPlain(value);
  const categoryValue = overrides.category ?? expense.categoryId;
  const category = toPlain(categoryValue);
  const paidByValue = overrides.paidBy ?? expense.paidBy;
  const createdByValue = overrides.createdBy ?? expense.createdBy;

  return {
    id: idOf(expense._id),
    familyId: idOf(expense.familyId),
    createdBy: serializeUser(createdByValue),
    paidBy: serializeUser(paidByValue),
    title: expense.title,
    amountPaise: expense.amountPaise,
    isAllowanceExpense: expense.isAllowanceExpense === true,
    allowanceId: expense.allowanceId ? idOf(expense.allowanceId) : null,
    categoryId: idOf(expense.categoryId),
    category: category.name
      ? {
          id: idOf(categoryValue),
          name: category.name,
          iconKey: category.iconKey,
          colorKey: category.colorKey,
          isSystem: category.isSystem,
          isActive: category.isActive,
        }
      : null,
    description: expense.description ?? null,
    paymentMethod: expense.paymentMethod,
    expenseDate: asIsoString(expense.expenseDate),
    receipt: expense.receipt ? serializeReceiptMetadata(expense.receipt) : null,
    notes: expense.notes ?? null,
    isDeleted: expense.isDeleted,
    deletedAt: expense.deletedAt ? asIsoString(expense.deletedAt) : null,
    deletedBy: expense.deletedBy ? idOf(expense.deletedBy) : null,
    createdAt: expense.createdAt ? asIsoString(expense.createdAt) : null,
    updatedAt: expense.updatedAt ? asIsoString(expense.updatedAt) : null,
  };
}

export async function serializeExpenseWithReceipt(
  value: unknown,
  overrides: { category?: unknown; paidBy?: unknown; createdBy?: unknown } = {},
) {
  const result = serializeExpense(value, overrides);
  const receipt = toPlain(toPlain(value).receipt);
  if (!isStoredAsset(receipt)) return { ...result, receipt: null };
  const asset = {
    publicId: String(receipt.publicId),
    resourceType: receipt.resourceType,
    format: String(receipt.format),
    bytes: Number(receipt.bytes),
  };
  return {
    ...result,
    receipt: {
      format: asset.format,
      bytes: asset.bytes,
      url: await getSignedAssetUrl(asset),
      thumbnailUrl: await getSignedAssetUrl(asset, true),
    },
  };
}

function serializeReceiptMetadata(value: unknown) {
  const receipt = toPlain(value);
  return {
    publicId: receipt.publicId,
    resourceType: receipt.resourceType,
    format: receipt.format,
    bytes: receipt.bytes,
  };
}

function isStoredAsset(value: unknown): value is {
  publicId: string;
  resourceType: 'image' | 'raw';
  format: string;
  bytes: number;
} {
  const receipt = toPlain(value);
  return Boolean(receipt.publicId && receipt.resourceType && receipt.format);
}

function serializeUser(value: unknown) {
  const user = toPlain(value);
  return {
    id: idOf(value),
    name: typeof user.displayName === 'string' ? user.displayName : '',
    profileImage: typeof user.profileImage === 'string' ? user.profileImage : null,
  };
}

function expenseSnapshot(value: unknown) {
  const expense = toPlain(value);
  return {
    title: expense.title,
    amountPaise: expense.amountPaise,
    allowanceId: expense.allowanceId ? idOf(expense.allowanceId) : null,
    isAllowanceExpense: expense.isAllowanceExpense === true,
    categoryId: idOf(expense.categoryId),
    paidBy: idOf(expense.paidBy),
    paymentMethod: expense.paymentMethod,
    expenseDate: expense.expenseDate,
    description: expense.description ?? null,
    notes: expense.notes ?? null,
    receipt: expense.receipt ?? null,
    isDeleted: expense.isDeleted,
  };
}

function auditSnapshot(payload: ReturnType<typeof serializeExpense>) {
  return {
    ...payload,
    category: payload.category?.id ?? null,
    createdBy: payload.createdBy.id,
    paidBy: payload.paidBy.id,
  };
}

function restorableExpenseFields(expense: Record<string, unknown>) {
  return {
    title: expense.title,
    amountPaise: expense.amountPaise,
    categoryId: expense.categoryId,
    paidBy: expense.paidBy,
    paymentMethod: expense.paymentMethod,
    expenseDate: expense.expenseDate,
    description: expense.description,
    notes: expense.notes,
    allowanceId: expense.allowanceId,
    isAllowanceExpense: expense.isAllowanceExpense,
    receipt: expense.receipt,
  };
}

function asIsoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}
