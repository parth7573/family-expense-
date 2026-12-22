import type { Request, RequestHandler } from 'express';
import { Types } from 'mongoose';
import { AllowanceModel } from '../models/Allowance.model';
import { AllowanceTopUpModel } from '../models/AllowanceTopUp.model';
import { AuditLogModel } from '../models/AuditLog.model';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { ExpenseModel } from '../models/Expense.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { getIstDayRange } from '../utils/istDateRange';
import {
  getAllowanceSummaries,
  getAllowanceSummary,
} from '../services/allowance.service';
import { serializeExpenseWithReceipt } from './expenses.controller';

interface AllowanceRecord {
  _id: Types.ObjectId;
  familyId: Types.ObjectId;
  memberUserId: Types.ObjectId;
  name: string;
  startDate: Date;
  endDate?: Date;
  isActive: boolean;
  createdBy: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

export const listAllowances: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const memberUserId = request.familyRole === 'admin' ? undefined : requireUser(request)._id;
  const allowances = await getAllowanceSummaries(familyId, memberUserId);
  return sendSuccess(response, 'Allowances loaded.', { allowances });
});

export const getAllowance: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const allowance = await AllowanceModel.findOne({
    _id: request.params.id,
    familyId,
    isDeleted: false,
  }).lean<AllowanceRecord | null>();
  if (!allowance) throw new AppError('Allowance not found.', 404);
  assertCanViewAllowance(request, allowance);

  const query = request.query as unknown as { page: number; limit: number };
  const filter = {
    familyId,
    allowanceId: allowance._id,
    isAllowanceExpense: true,
    isDeleted: false,
  };
  const [byCategory, expenses, total, topUps, summary] = await Promise.all([
    ExpenseModel.aggregate<{
      categoryId: Types.ObjectId;
      name: string;
      translationKey: string | null;
      icon: string;
      color: string;
      totalPaise: number;
      count: number;
    }>([
      { $match: filter },
      { $group: { _id: '$categoryId', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
      {
        $lookup: {
          from: ExpenseCategoryModel.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          categoryId: '$_id',
          name: { $ifNull: ['$category.name', 'Other'] },
          translationKey: { $ifNull: ['$category.translationKey', null] },
          icon: { $ifNull: ['$category.iconKey', 'dots-horizontal-circle-outline'] },
          color: { $ifNull: ['$category.colorKey', 'sky'] },
          totalPaise: 1,
          count: 1,
        },
      },
      { $sort: { totalPaise: -1 } },
    ]),
    ExpenseModel.find(filter)
      .populate([
        { path: 'categoryId', select: 'name iconKey colorKey isSystem isActive' },
        { path: 'paidBy', select: 'displayName profileImage' },
        { path: 'createdBy', select: 'displayName profileImage' },
      ])
      .sort({ expenseDate: -1, createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    ExpenseModel.countDocuments(filter),
    AllowanceTopUpModel.find({
      familyId,
      allowanceId: allowance._id,
      isDeleted: false,
    })
      .sort({ createdAt: -1, _id: -1 })
      .populate({ path: 'createdBy', select: 'displayName profileImage' }),
    getAllowanceSummary(familyId, allowance),
  ]);
  const categoriesTotal = byCategory.reduce((sum, item) => sum + item.totalPaise, 0);
  const totalPages = Math.ceil(total / query.limit);

  return sendSuccess(response, 'Allowance loaded.', {
    allowance: summary,
    byCategory: byCategory.map((category) => ({
      categoryId: category.categoryId.toString(),
      name: category.name,
      translationKey: category.translationKey,
      icon: category.icon,
      color: category.color,
      totalPaise: category.totalPaise,
      count: category.count,
      percent: categoriesTotal > 0 ? (category.totalPaise / categoriesTotal) * 100 : 0,
    })),
    expenses: await Promise.all(expenses.map((expense) => serializeExpenseWithReceipt(expense))),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1 && total > 0,
    },
    topUps: topUps.map((topUp) => {
      const creator = topUp.createdBy as unknown as { _id?: Types.ObjectId; displayName?: string; profileImage?: string };
      return {
        id: topUp._id.toString(),
        amountPaise: topUp.amountPaise,
        note: topUp.note ?? null,
        createdBy: {
          id: creator?._id?.toString() ?? '',
          name: creator?.displayName ?? '',
          profileImage: creator?.profileImage ?? null,
        },
        createdAt: topUp.createdAt?.toISOString() ?? null,
      };
    }),
  });
});

export const createAllowance: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const input = request.body as {
    memberUserId: string;
    name: string;
    amountPaise: number;
    startDate: string;
    endDate?: string;
    note?: string;
  };
  const member = await FamilyMemberModel.findOne({
    familyId,
    userId: input.memberUserId,
    status: 'active',
  });
  if (!member) throw new AppError('Choose an active member of this family.', 400);

  const allowanceId = new Types.ObjectId();
  const topUpId = new Types.ObjectId();
  const [allowance] = await AllowanceModel.create([
    {
      _id: allowanceId,
      familyId,
      memberUserId: new Types.ObjectId(input.memberUserId),
      name: input.name,
      startDate: istDate(input.startDate),
      ...(input.endDate ? { endDate: istDate(input.endDate) } : {}),
      isActive: true,
      createdBy: user._id,
      isDeleted: false,
    },
  ]);
  try {
    await AllowanceTopUpModel.create({
      _id: topUpId,
      familyId,
      allowanceId,
      createdBy: user._id,
      amountPaise: input.amountPaise,
      ...(input.note ? { note: input.note } : {}),
      isDeleted: false,
    });
    await AuditLogModel.create({
      familyId,
      userId: user._id,
      action: 'allowance_created',
      entityType: 'Allowance',
      entityId: allowanceId,
      after: {
        memberUserId: input.memberUserId,
        name: input.name,
        amountPaise: input.amountPaise,
        startDate: input.startDate,
        endDate: input.endDate ?? null,
      },
    });
  } catch (error) {
    await AllowanceTopUpModel.deleteOne({ _id: topUpId, familyId });
    await AllowanceModel.deleteOne({ _id: allowanceId, familyId });
    throw error;
  }
  const summary = await getAllowanceSummary(familyId, allowance as unknown as AllowanceRecord);
  return sendSuccess(response, 'Allowance created.', { allowance: summary }, 201);
});

export const createAllowanceTopUp: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const allowance = await AllowanceModel.findOne({
    _id: request.params.id,
    familyId,
    isDeleted: false,
    isActive: true,
  }).lean<AllowanceRecord | null>();
  if (!allowance) throw new AppError('Allowance not found.', 404);
  const input = request.body as { amountPaise: number; note?: string };
  const topUp = await AllowanceTopUpModel.create({
    familyId,
    allowanceId: allowance._id,
    createdBy: user._id,
    amountPaise: input.amountPaise,
    ...(input.note ? { note: input.note } : {}),
    isDeleted: false,
  });
  try {
    await AuditLogModel.create({
      familyId,
      userId: user._id,
      action: 'allowance_topped_up',
      entityType: 'Allowance',
      entityId: allowance._id,
      after: { topUpId: topUp._id, amountPaise: input.amountPaise, note: input.note ?? null },
    });
  } catch (error) {
    await AllowanceTopUpModel.deleteOne({ _id: topUp._id, familyId });
    throw error;
  }
  return sendSuccess(response, 'Allowance topped up.', {
    topUp: {
      id: topUp._id.toString(),
      amountPaise: topUp.amountPaise,
      note: topUp.note ?? null,
      createdBy: { id: user._id.toString(), name: user.displayName, profileImage: user.profileImage ?? null },
      createdAt: topUp.createdAt?.toISOString() ?? new Date().toISOString(),
    },
    allowance: await getAllowanceSummary(familyId, allowance),
  });
});

export const updateAllowance: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const filter = { _id: request.params.id, familyId, isDeleted: false };
  const before = await AllowanceModel.findOne(filter).lean<AllowanceRecord | null>();
  if (!before) throw new AppError('Allowance not found.', 404);
  const input = request.body as { name?: string; endDate?: string | null; isActive?: boolean };
  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.endDate !== undefined) {
    updates.endDate = input.endDate === null ? undefined : istDate(input.endDate);
  }
  if (input.isActive !== undefined) updates.isActive = input.isActive;
  const setValues = { ...updates };
  const unsetValues: Record<string, 1> = {};
  if (input.endDate === null) {
    delete setValues.endDate;
    unsetValues.endDate = 1;
  }
  const after = await AllowanceModel.findOneAndUpdate(
    filter,
    {
      ...(Object.keys(setValues).length ? { $set: setValues } : {}),
      ...(Object.keys(unsetValues).length ? { $unset: unsetValues } : {}),
    },
    { new: true, runValidators: true },
  ).lean<AllowanceRecord | null>();
  if (!after) throw new AppError('Allowance not found.', 404);
  try {
    await AuditLogModel.create({
      familyId,
      userId: user._id,
      action: 'allowance_updated',
      entityType: 'Allowance',
      entityId: after._id,
      before: allowanceAuditSnapshot(before),
      after: allowanceAuditSnapshot(after),
    });
  } catch (error) {
    const restoreSet = {
      name: before.name,
      isActive: before.isActive,
      ...(before.endDate ? { endDate: before.endDate } : {}),
    };
    await AllowanceModel.updateOne(filter, {
      $set: restoreSet,
      ...(!before.endDate ? { $unset: { endDate: 1 } } : {}),
    });
    throw error;
  }
  return sendSuccess(response, 'Allowance updated.', {
    allowance: await getAllowanceSummary(familyId, after),
  });
});

export const deleteAllowance: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const filter = { _id: request.params.id, familyId, isDeleted: false };
  const before = await AllowanceModel.findOne(filter).lean<AllowanceRecord | null>();
  if (!before) throw new AppError('Allowance not found.', 404);
  const deletedAt = new Date();
  const result = await AllowanceModel.updateOne(filter, {
    $set: { isDeleted: true, isActive: false, deletedAt, deletedBy: user._id },
  });
  if (!result.matchedCount) throw new AppError('Allowance not found.', 404);
  try {
    await AuditLogModel.create({
      familyId,
      userId: user._id,
      action: 'allowance_deleted',
      entityType: 'Allowance',
      entityId: before._id,
      before: allowanceAuditSnapshot(before),
      after: { ...allowanceAuditSnapshot(before), isDeleted: true, deletedAt },
    });
  } catch (error) {
    await AllowanceModel.updateOne({ _id: before._id, familyId }, {
      $set: { isDeleted: false, isActive: before.isActive },
      $unset: { deletedAt: 1, deletedBy: 1 },
    });
    throw error;
  }
  return sendSuccess(response, 'Allowance deleted.', { allowanceId: request.params.id });
});

function assertCanViewAllowance(request: Request, allowance: AllowanceRecord): void {
  if (request.familyRole === 'admin') return;
  if (allowance.memberUserId.toString() !== request.user?._id.toString()) {
    throw new AppError('Allowance not found.', 404);
  }
}

function allowanceAuditSnapshot(allowance: AllowanceRecord) {
  return {
    memberUserId: allowance.memberUserId.toString(),
    name: allowance.name,
    startDate: allowance.startDate,
    endDate: allowance.endDate ?? null,
    isActive: allowance.isActive,
    isDeleted: allowance.isDeleted ?? false,
    deletedAt: allowance.deletedAt ?? null,
  };
}

function istDate(date: string): Date {
  return getIstDayRange(date).start;
}

function requireUser(request: Request) {
  if (!request.user) throw new AppError('Please log in to continue.', 401);
  return request.user;
}

function requireFamilyId(request: Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}
