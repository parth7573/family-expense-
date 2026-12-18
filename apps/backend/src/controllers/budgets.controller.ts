import type { Request, RequestHandler } from 'express';
import { Types } from 'mongoose';
import { BudgetModel } from '../models/Budget.model';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { AuditLogModel } from '../models/AuditLog.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { getIstDateParts } from '../utils/istDateRange';
import { getMonthlyAnalytics } from '../services/financialAnalytics.service';
import {
  budgetMonthQuerySchema,
  copyBudgetSchema,
  upsertBudgetSchema,
} from '../validators/budget.validators';

interface BudgetRecord {
  _id: Types.ObjectId;
  familyId: Types.ObjectId;
  month: number;
  year: number;
  totalBudgetPaise: number;
  categoryLimits: { categoryId: Types.ObjectId; limitPaise: number }[];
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
  const [budget, analytics] = await Promise.all([
    BudgetModel.findOne({ familyId, month, year }).lean<BudgetRecord | null>(),
    getMonthlyAnalytics(familyId, year, month),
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
  const categorySpending = new Map(
    analytics.byCategory.map((category) => [category.categoryId, category]),
  );
  const categoryUsage = budget
    ? await Promise.all(
        budget.categoryLimits.map(async (limit) => {
          const category = categorySpending.get(limit.categoryId.toString());
          const metadata = category
            ? null
            : await ExpenseCategoryModel.findOne({
                _id: limit.categoryId,
                isDeleted: { $ne: true },
                $or: [{ isSystem: true }, { familyId }],
              })
                .select('name translationKey iconKey colorKey')
                .lean<{
                  name: string;
                  translationKey?: string;
                  iconKey: string;
                  colorKey: string;
                } | null>();
          const spentPaise = category?.totalPaise ?? 0;
          return {
            categoryId: limit.categoryId.toString(),
            name: category?.name ?? metadata?.name ?? 'Other',
            translationKey: category?.translationKey ?? metadata?.translationKey ?? null,
            icon: category?.icon ?? metadata?.iconKey ?? 'dots-horizontal-circle-outline',
            color: category?.color ?? metadata?.colorKey ?? 'sky',
            limitPaise: limit.limitPaise,
            spentPaise,
            ...calculateUsage(spentPaise, limit.limitPaise),
          };
        }),
      )
    : [];

  return sendSuccess(response, 'Budget loaded.', {
    month,
    year,
    budget: budget ? serializeBudget(budget) : null,
    spentPaise: analytics.totalPaise,
    remainingPaise: usage?.remainingPaise ?? null,
    percentUsed: usage?.percentUsed ?? null,
    status: usage?.status ?? null,
    categoryUsage,
    suggestedFrom: suggestedFrom ? serializeBudget(suggestedFrom) : null,
  });
});

export const upsertBudget: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const input = upsertBudgetSchema.parse(request.body);
  await validateFamilyCategories(
    familyId,
    input.categoryLimits.map(({ categoryId }) => categoryId),
  );
  const filter = { familyId, month: input.month, year: input.year };
  const before = await BudgetModel.findOne(filter).lean<BudgetRecord | null>();
  const updated = await BudgetModel.findOneAndUpdate(
    filter,
    {
      $set: {
        totalBudgetPaise: input.totalBudgetPaise,
        categoryLimits: input.categoryLimits.map((limit) => ({
          categoryId: new Types.ObjectId(limit.categoryId),
          limitPaise: limit.limitPaise,
        })),
      },
    },
    { new: true, upsert: true, runValidators: true },
  ).lean<BudgetRecord | null>();
  if (!updated) throw new AppError('Budget could not be saved.', 500);

  await writeBudgetAudit(familyId, user._id, updated._id, before, updated, 'budget_updated');
  return sendSuccess(response, 'Budget saved.', { budget: serializeBudget(updated) });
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
  const copied = await BudgetModel.findOneAndUpdate(
    filter,
    {
      $set: {
        totalBudgetPaise: source.totalBudgetPaise,
        categoryLimits: source.categoryLimits.map((limit) => ({
          categoryId: limit.categoryId,
          limitPaise: limit.limitPaise,
        })),
      },
    },
    { new: true, upsert: true, runValidators: true },
  ).lean<BudgetRecord | null>();
  if (!copied) throw new AppError('The previous budget could not be copied.', 500);

  await writeBudgetAudit(familyId, user._id, copied._id, before, copied, 'budget_copied');
  return sendSuccess(response, 'Previous budget copied.', { budget: serializeBudget(copied) });
});

async function validateFamilyCategories(
  familyId: Types.ObjectId,
  categoryIds: string[],
): Promise<void> {
  if (!categoryIds.length) return;
  const ids = categoryIds.map((id) => new Types.ObjectId(id));
  const count = await ExpenseCategoryModel.countDocuments({
    _id: { $in: ids },
    isDeleted: { $ne: true },
    isActive: true,
    $or: [{ isSystem: true }, { familyId }],
  });
  if (count !== ids.length) {
    throw new AppError('Choose active categories from this family.', 400);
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

function serializeBudget(budget: BudgetRecord) {
  return {
    id: budget._id.toString(),
    month: budget.month,
    year: budget.year,
    totalBudgetPaise: budget.totalBudgetPaise,
    categoryLimits: budget.categoryLimits.map((limit) => ({
      categoryId: limit.categoryId.toString(),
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
