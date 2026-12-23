import type { Request, RequestHandler } from 'express';
import { Types } from 'mongoose';
import { BudgetModel } from '../models/Budget.model';
import { ExpenseModel } from '../models/Expense.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { UserModel } from '../models/User.model';
import { AuditLogModel } from '../models/AuditLog.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { getIstDateParts } from '../utils/istDateRange';
import { getMonthlyAnalytics } from '../services/financialAnalytics.service';
import {
  createForUsers,
  notifyWithoutAffectingRequest,
} from '../services/notifications.service';
import { getIstMonthRange } from '../utils/istDateRange';
import {
  budgetMonthQuerySchema,
  copyBudgetSchema,
  budgetPreviewSchema,
  upsertBudgetSchema,
} from '../validators/budget.validators';

interface BudgetRecord {
  _id: Types.ObjectId;
  familyId: Types.ObjectId;
  month: number;
  year: number;
  totalBudgetPaise: number;
  memberLimits?: { userId: Types.ObjectId; limitPaise: number }[];
  createdAt?: Date;
  updatedAt?: Date;
}

type UsageStatus = 'ok' | 'warning' | 'exceeded';

export const getBudget: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = budgetMonthQuerySchema.parse(request.query);
  const current = getIstDateParts(new Date());
  const month = query.month ?? current.month;
  const year = query.year ?? current.year;
  const [budget, analytics, memberships] = await Promise.all([
    BudgetModel.findOne({ familyId, month, year }).lean<BudgetRecord | null>(),
    getMonthlyAnalytics(familyId, year, month),
    FamilyMemberModel.find({ familyId, status: 'active' }).select('userId').lean<{ userId: Types.ObjectId }[]>(),
  ]);
  let suggestedFrom: BudgetRecord | null = null;
  if (!budget) {
    suggestedFrom = await BudgetModel.findOne({
      familyId,
      $or: [{ year: { $lt: year } }, { year, month: { $lt: month } }],
    })
      .sort({ year: -1, month: -1 })
      .lean<BudgetRecord | null>();
  }

  const usage = budget
    ? calculateUsage(analytics.totalPaise, budget.totalBudgetPaise)
    : null;
  const userIds = memberships.map(({ userId }) => userId);
  const users = await UserModel.find({ _id: { $in: userIds }, isActive: true })
    .select('displayName profileImage')
    .lean<{ _id: Types.ObjectId; displayName: string; profileImage?: string | null }[]>();
  const userMap = new Map(users.map((member) => [member._id.toString(), member]));
  const spentByMember = new Map(analytics.byMember.map((member) => [member.userId, member.totalPaise]));
  const limitsByMember = new Map(
    (budget?.memberLimits ?? []).map((limit) => [limit.userId.toString(), limit.limitPaise]),
  );
  const memberUsage = memberships.map(({ userId }) => {
    const id = userId.toString();
    const member = userMap.get(id);
    const spentPaise = spentByMember.get(id) ?? 0;
    const configuredLimit = limitsByMember.get(id);
    const limitPaise = configuredLimit !== undefined && configuredLimit > 0
      ? configuredLimit
      : null;
    return {
      userId: id,
      name: member?.displayName ?? '',
      avatar: member?.profileImage ?? null,
      limitPaise,
      spentPaise,
      remainingPaise: limitPaise === null ? null : limitPaise - spentPaise,
      percentUsed: limitPaise && limitPaise > 0 ? Math.round((spentPaise / limitPaise) * 1000) / 10 : 0,
      status: limitPaise === null ? 'ok' : calculateUsage(spentPaise, limitPaise).status,
    };
  });

  return sendSuccess(response, 'Budget loaded.', {
    month,
    year,
    budget: budget ? serializeBudget(budget) : null,
    spentPaise: analytics.totalPaise,
    remainingPaise: usage?.remainingPaise ?? null,
    percentUsed: usage?.percentUsed ?? null,
    status: usage?.status ?? null,
    memberUsage,
    suggestedFrom: suggestedFrom ? serializeBudget(suggestedFrom) : null,
  });
});

export const upsertBudget: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const input = upsertBudgetSchema.parse(request.body);
  await validateFamilyMembers(
    familyId,
    input.memberLimits.map(({ userId }) => userId),
  );
  const filter = { familyId, month: input.month, year: input.year };
  const before = await BudgetModel.findOne(filter).lean<BudgetRecord | null>();
  const updated = await BudgetModel.findOneAndUpdate(
    filter,
    {
      $set: {
        totalBudgetPaise: input.totalBudgetPaise,
        memberLimits: input.memberLimits.map((limit) => ({
          userId: new Types.ObjectId(limit.userId),
          limitPaise: limit.limitPaise,
        })),
      },
    },
    { new: true, upsert: true, runValidators: true },
  ).lean<BudgetRecord | null>();
  if (!updated) throw new AppError('Budget could not be saved.', 500);

  await writeBudgetAudit(familyId, user._id, updated._id, before, updated, 'budget_updated');
  await notifyWithoutAffectingRequest('budget updated', () =>
    createForUsers({
      familyId,
      actorId: user._id,
      type: 'budget_updated',
      category: 'budget',
      dedupeKey: `budget-updated:${updated._id}:${updated.updatedAt?.getTime() ?? Date.now()}`,
      params: { month: updated.month, year: updated.year },
      entityType: 'budget',
      entityId: updated._id,
    }),
  );
  return sendSuccess(response, 'Budget saved.', { budget: serializeBudget(updated) });
});

export const previewBudget: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const input = budgetPreviewSchema.parse(request.body);
  if (input.paidBy) await validateFamilyMembers(familyId, [input.paidBy]);
  const expenseDateParts = getIstDateParts(input.expenseDate);
  const month = input.month ?? expenseDateParts.month;
  const year = input.year ?? expenseDateParts.year;
  const { start, end } = getIstMonthRange(year, month);
  const match: Record<string, unknown> = {
    familyId,
    isDeleted: false,
    expenseDate: { $gte: start, $lt: end },
    ...(input.excludeExpenseId ? { _id: { $ne: new Types.ObjectId(input.excludeExpenseId) } } : {}),
  };
  const [budget, totals] = await Promise.all([
    BudgetModel.findOne({ familyId, month, year }).lean<BudgetRecord | null>(),
    ExpenseModel.aggregate<{ _id: Types.ObjectId | null; spentPaise: number }>([
      { $match: match },
      {
        $group: {
          _id: '$paidBy',
          spentPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);
  const totalSpentPaise = totals.reduce((sum, row) => sum + row.spentPaise, 0);
  const totalAfterPaise = totalSpentPaise + input.amountPaise;
  const totalLimit = budget?.totalBudgetPaise ?? 0;
  const total = calculateBudgetPreviewUsage(totalLimit, totalSpentPaise, totalAfterPaise);
  const memberLimit = input.paidBy
    ? budget?.memberLimits?.find((limit) => limit.userId.toString() === input.paidBy)?.limitPaise
    : undefined;
  const memberSpent = input.paidBy
    ? totals.find((row) => row._id?.toString() === input.paidBy)?.spentPaise ?? 0
    : 0;
  const memberResult = memberLimit && memberLimit > 0
    ? calculateBudgetPreviewUsage(memberLimit, memberSpent, memberSpent + input.amountPaise)
    : null;
  const member = memberResult
    ? {
        limitPaise: memberResult.budgetPaise,
        spentPaise: memberResult.spentPaise,
        afterPaise: memberResult.afterPaise,
        remainingAfterPaise: memberResult.remainingAfterPaise,
        percentAfter: memberResult.percentAfter,
        status: memberResult.status,
      }
    : null;
  return sendSuccess(response, 'Budget preview calculated.', { total, member });
});

export const copyPreviousBudget: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const input = copyBudgetSchema.parse(request.body);
  const previous = getPreviousMonth(input.month, input.year);
  const source = await BudgetModel.findOne({
    familyId,
    month: previous.month,
    year: previous.year,
  }).lean<BudgetRecord | null>();
  if (!source) throw new AppError('No previous month budget was found.', 404);

  const filter = { familyId, month: input.month, year: input.year };
  const before = await BudgetModel.findOne(filter).lean<BudgetRecord | null>();
  const activeMemberships = await FamilyMemberModel.find({ familyId, status: 'active' })
    .select('userId')
    .lean<{ userId: Types.ObjectId }[]>();
  const activeIds = new Set(activeMemberships.map(({ userId }) => userId.toString()));
  const copied = await BudgetModel.findOneAndUpdate(
    filter,
    {
      $set: {
        totalBudgetPaise: source.totalBudgetPaise,
        memberLimits: (source.memberLimits ?? [])
          .filter((limit) => activeIds.has(limit.userId.toString()))
          .map((limit) => ({
          userId: limit.userId,
          limitPaise: limit.limitPaise,
          })),
      },
    },
    { new: true, upsert: true, runValidators: true },
  ).lean<BudgetRecord | null>();
  if (!copied) throw new AppError('The previous budget could not be copied.', 500);

  await writeBudgetAudit(familyId, user._id, copied._id, before, copied, 'budget_copied');
  await notifyWithoutAffectingRequest('budget updated', () =>
    createForUsers({
      familyId,
      actorId: user._id,
      type: 'budget_updated',
      category: 'budget',
      dedupeKey: `budget-updated:${copied._id}:${new Types.ObjectId().toString()}`,
      params: { month: copied.month, year: copied.year },
      entityType: 'budget',
      entityId: copied._id,
    }),
  );
  return sendSuccess(response, 'Previous budget copied.', { budget: serializeBudget(copied) });
});

async function validateFamilyMembers(
  familyId: Types.ObjectId,
  userIds: string[],
): Promise<void> {
  if (!userIds.length) return;
  const ids = userIds.map((id) => new Types.ObjectId(id));
  const count = await FamilyMemberModel.countDocuments({
    userId: { $in: ids },
    familyId,
    status: 'active',
  });
  if (count !== ids.length) {
    throw new AppError('Choose active members from this family.', 400);
  }
}

function calculateUsage(spentPaise: number, limitPaise: number) {
  const exactPercent = limitPaise > 0 ? (spentPaise / limitPaise) * 100 : spentPaise > 0 ? 101 : 0;
  const percentUsed = Math.round(exactPercent * 10) / 10;
  const status: UsageStatus =
    exactPercent > 100 ? 'exceeded' : exactPercent >= 80 ? 'warning' : 'ok';
  return {
    remainingPaise: limitPaise - spentPaise,
    percentUsed,
    status,
  };
}

export function calculateBudgetPreviewUsage(
  budgetPaise: number,
  spentPaise: number,
  afterPaise: number,
) {
  const percentAfter = budgetPaise > 0
    ? Math.round((afterPaise / budgetPaise) * 1000) / 10
    : 0;
  const status: UsageStatus = budgetPaise <= 0
    ? 'ok'
    : afterPaise > budgetPaise
      ? 'exceeded'
      : percentAfter >= 80
        ? 'warning'
        : 'ok';
  return {
    budgetPaise,
    spentPaise,
    afterPaise,
    remainingAfterPaise: budgetPaise - afterPaise,
    percentAfter,
    status,
  };
}

function serializeBudget(budget: BudgetRecord) {
  return {
    id: budget._id.toString(),
    month: budget.month,
    year: budget.year,
    totalBudgetPaise: budget.totalBudgetPaise,
    memberLimits: (budget.memberLimits ?? []).map((limit) => ({
      userId: limit.userId.toString(),
      limitPaise: limit.limitPaise,
    })),
    createdAt: budget.createdAt?.toISOString() ?? null,
    updatedAt: budget.updatedAt?.toISOString() ?? null,
  };
}

async function writeBudgetAudit(
  familyId: Types.ObjectId,
  userId: Types.ObjectId,
  entityId: Types.ObjectId,
  before: BudgetRecord | null,
  after: BudgetRecord,
  action: string,
): Promise<void> {
  await AuditLogModel.create({
    familyId,
    userId,
    action,
    entityType: 'Budget',
    entityId,
    before: before ? serializeBudget(before) : undefined,
    after: serializeBudget(after),
  });
}

function getPreviousMonth(month: number, year: number): { month: number; year: number } {
  return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
}

function requireUser(request: Request) {
  if (!request.user) throw new AppError('Please log in to continue.', 401);
  return request.user;
}

function requireFamilyId(request: Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}
