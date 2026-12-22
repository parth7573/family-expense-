import type { Request, RequestHandler } from 'express';
import { Types } from 'mongoose';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { ExpenseModel } from '../models/Expense.model';
import { BudgetModel } from '../models/Budget.model';
import { FamilyDocumentModel } from '../models/FamilyDocument.model';
import { UserModel } from '../models/User.model';
import { getAllowanceAlerts } from '../services/allowance.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { getIstDateParts, getIstDayRange, getIstMonthRange } from '../utils/istDateRange';

interface AggregatedTotal {
  totalPaise: number;
  transactionCount?: number;
}

interface CategoryAggregate {
  categoryId: string;
  name: string;
  translationKey: string | null;
  icon: string;
  color: string;
  totalPaise: number;
  count: number;
}

interface MemberAggregate {
  userId: string;
  name: string;
  avatar: string | null;
  totalPaise: number;
  count: number;
}

interface AddedByAggregate {
  userId: string;
  name: string;
  avatar: string | null;
  addedByCount: number;
}

interface DailyAggregate {
  date: string;
  totalPaise: number;
}

interface MonthAnalytics {
  totals: AggregatedTotal[];
  byCategory: CategoryAggregate[];
  byMember: MemberAggregate[];
  addedByCount: AddedByAggregate[];
  dailyTotals: DailyAggregate[];
}

interface RecentExpenseAggregate {
  id: string;
  title: string;
  amountPaise: number;
  expenseDate: Date;
  category: {
    id: string;
    name: string;
    translationKey: string | null;
    icon: string;
    color: string;
  } | null;
  paidBy: { id: string; name: string; avatar: string | null };
}

interface MonthlyTrendAggregate {
  month: number;
  year: number;
  totalPaise: number;
}

export interface ActivityDayAggregate {
  date: string;
  userIds: string[];
}

interface UpcomingDocumentAggregate {
  id: string;
  title: string;
  expiryDate: Date;
}

interface HomeBudgetAggregate {
  totalBudgetPaise: number;
}

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export const getDashboardSummary: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = request.query as { month?: number; year?: number };
  const currentIst = getIstDateParts(new Date());
  const month = query.month ?? currentIst.month;
  const year = query.year ?? currentIst.year;
  const monthRange = getIstMonthRange(year, month);
  const previousMonth = month === 1 ? 12 : month - 1;
  const previousYear = month === 1 ? year - 1 : year;
  const previousRange = getIstMonthRange(previousYear, previousMonth);
  const todayDate = dateKey(currentIst.year, currentIst.month, currentIst.day);
  const todayRange = getIstDayRange(todayDate);

  const monthMatch = {
    familyId,
    isDeleted: false,
    isAllowanceExpense: { $ne: true },
    expenseDate: { $gte: monthRange.start, $lt: monthRange.end },
  };
  const userCollection = UserModel.collection.name;
  const categoryCollection = ExpenseCategoryModel.collection.name;

  const [allTimeRows, todayRows, previousRows, monthRows, recent] = await Promise.all([
    ExpenseModel.aggregate<AggregatedTotal>([
      { $match: { familyId, isDeleted: false, isAllowanceExpense: { $ne: true } } },
      {
        $group: {
          _id: null,
          totalPaise: { $sum: '$amountPaise' },
          transactionCount: { $sum: 1 },
        },
      },
    ]),
    ExpenseModel.aggregate<AggregatedTotal>([
      {
        $match: {
          familyId,
          isDeleted: false,
          isAllowanceExpense: { $ne: true },
          expenseDate: { $gte: todayRange.start, $lt: todayRange.end },
        },
      },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
    ExpenseModel.aggregate<AggregatedTotal>([
      {
        $match: {
          familyId,
          isDeleted: false,
          isAllowanceExpense: { $ne: true },
          expenseDate: { $gte: previousRange.start, $lt: previousRange.end },
        },
      },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
    ExpenseModel.aggregate<MonthAnalytics>([
      { $match: monthMatch },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalPaise: { $sum: '$amountPaise' },
                transactionCount: { $sum: 1 },
              },
            },
          ],
          byCategory: [
            {
              $group: {
                _id: '$categoryId',
                totalPaise: { $sum: '$amountPaise' },
                count: { $sum: 1 },
              },
            },
            {
              $lookup: {
                from: categoryCollection,
                localField: '_id',
                foreignField: '_id',
                as: 'category',
              },
            },
            { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 0,
                categoryId: { $toString: '$_id' },
                name: { $ifNull: ['$category.name', ''] },
                translationKey: { $ifNull: ['$category.translationKey', null] },
                icon: { $ifNull: ['$category.iconKey', 'dots-horizontal-circle-outline'] },
                color: { $ifNull: ['$category.colorKey', 'sky'] },
                totalPaise: 1,
                count: 1,
              },
            },
            { $sort: { totalPaise: -1 } },
          ],
          byMember: [
            {
              $group: {
                _id: '$paidBy',
                totalPaise: { $sum: '$amountPaise' },
                count: { $sum: 1 },
              },
            },
            {
              $lookup: {
                from: userCollection,
                localField: '_id',
                foreignField: '_id',
                as: 'member',
              },
            },
            { $unwind: { path: '$member', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 0,
                userId: { $toString: '$_id' },
                name: { $ifNull: ['$member.displayName', ''] },
                avatar: { $ifNull: ['$member.profileImage', null] },
                totalPaise: 1,
                count: 1,
              },
            },
            { $sort: { totalPaise: -1 } },
          ],
          addedByCount: [
            { $group: { _id: '$createdBy', addedByCount: { $sum: 1 } } },
            {
              $lookup: {
                from: userCollection,
                localField: '_id',
                foreignField: '_id',
                as: 'member',
              },
            },
            { $unwind: { path: '$member', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 0,
                userId: { $toString: '$_id' },
                name: { $ifNull: ['$member.displayName', ''] },
                avatar: { $ifNull: ['$member.profileImage', null] },
                addedByCount: 1,
              },
            },
            { $sort: { addedByCount: -1 } },
          ],
          dailyTotals: [
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: '%Y-%m-%d',
                    date: '$expenseDate',
                    timezone: 'Asia/Kolkata',
                  },
                },
                totalPaise: { $sum: '$amountPaise' },
              },
            },
            { $project: { _id: 0, date: '$_id', totalPaise: 1 } },
            { $sort: { date: 1 } },
          ],
        },
      },
    ]),
    ExpenseModel.aggregate<RecentExpenseAggregate>([
      { $match: { familyId, isDeleted: false, isAllowanceExpense: { $ne: true } } },
      { $sort: { expenseDate: -1, createdAt: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: categoryCollection,
          localField: 'categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: userCollection,
          localField: 'paidBy',
          foreignField: '_id',
          as: 'payer',
        },
      },
      { $unwind: { path: '$payer', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          title: 1,
          amountPaise: 1,
          expenseDate: 1,
          category: {
            id: { $toString: '$category._id' },
            name: { $ifNull: ['$category.name', ''] },
            translationKey: { $ifNull: ['$category.translationKey', null] },
            icon: { $ifNull: ['$category.iconKey', 'dots-horizontal-circle-outline'] },
            color: { $ifNull: ['$category.colorKey', 'sky'] },
          },
          paidBy: {
            id: { $toString: '$payer._id' },
            name: { $ifNull: ['$payer.displayName', ''] },
            avatar: { $ifNull: ['$payer.profileImage', null] },
          },
        },
      },
    ]),
  ]);

  const allTime = allTimeRows[0];
  const today = todayRows[0];
  const previous = previousRows[0];
  const monthly = monthRows[0] ?? emptyMonthAnalytics();
  const monthSummary = monthly.totals[0];
  const monthTotalPaise = monthSummary?.totalPaise ?? 0;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dailyTotals = new Map(
    monthly.dailyTotals.map(({ date, totalPaise }) => [date, totalPaise]),
  );

  return sendSuccess(response, 'Dashboard summary loaded.', {
    totalAllTimePaise: allTime?.totalPaise ?? 0,
    monthTotalPaise,
    todayTotalPaise: today?.totalPaise ?? 0,
    monthTransactionCount: monthSummary?.transactionCount ?? 0,
    allTimeTransactionCount: allTime?.transactionCount ?? 0,
    previousMonthTotalPaise: previous?.totalPaise ?? 0,
    percentChange:
      previous?.totalPaise && previous.totalPaise > 0
        ? Math.round(((monthTotalPaise - previous.totalPaise) / previous.totalPaise) * 100)
        : null,
    month,
    year,
    recent,
    byCategory: monthly.byCategory.map((category) => ({
      ...category,
      percent: getPercent(category.totalPaise, monthTotalPaise),
    })),
    byMember: monthly.byMember.map((member) => ({
      ...member,
      percent: getPercent(member.totalPaise, monthTotalPaise),
    })),
    addedByCount: monthly.addedByCount,
    dailyTotals: Array.from({ length: daysInMonth }, (_, index) => {
      const date = dateKey(year, month, index + 1);
      return { date, totalPaise: dailyTotals.get(date) ?? 0 };
    }),
  });
});

export const getDashboardHomeExtras: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = request.query as { month?: number; year?: number };
  const currentIst = getIstDateParts(new Date());
  const month = query.month ?? currentIst.month;
  const year = query.year ?? currentIst.year;
  const todayDate = dateKey(currentIst.year, currentIst.month, currentIst.day);
  const todayRange = getIstDayRange(todayDate);
  const monthRange = getIstMonthRange(year, month);
  const upcomingEnd = new Date(todayRange.start.getTime() + 31 * DAY_IN_MILLISECONDS);

  const [activityDays, upcomingDocuments, budgets, monthSpend, allowanceAlerts] = await Promise.all([
    ExpenseModel.aggregate<ActivityDayAggregate>([
      {
        $match: {
          familyId,
          isDeleted: false,
          isAllowanceExpense: { $ne: true },
          createdAt: { $lt: todayRange.end },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'Asia/Kolkata',
            },
          },
          userIds: { $addToSet: '$createdBy' },
        },
      },
      {
        $project: {
          _id: 0,
          date: '$_id',
          userIds: {
            $map: { input: '$userIds', as: 'userId', in: { $toString: '$$userId' } },
          },
        },
      },
      { $sort: { date: -1 } },
    ]),
    FamilyDocumentModel.aggregate<UpcomingDocumentAggregate>([
      {
        $match: {
          familyId,
          isDeleted: false,
          expiryDate: { $gte: todayRange.start, $lt: upcomingEnd },
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          title: 1,
          expiryDate: 1,
        },
      },
      { $sort: { expiryDate: 1 } },
    ]),
    BudgetModel.aggregate<HomeBudgetAggregate>([
      { $match: { familyId, month, year } },
      { $project: { _id: 0, totalBudgetPaise: 1 } },
      { $limit: 1 },
    ]),
    ExpenseModel.aggregate<AggregatedTotal>([
      {
        $match: {
          familyId,
          isDeleted: false,
          isAllowanceExpense: { $ne: true },
          expenseDate: { $gte: monthRange.start, $lt: monthRange.end },
        },
      },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
    getAllowanceAlerts(
      familyId,
      request.familyRole === 'admin' ? undefined : request.user?._id,
    ),
  ]);

  const activity = summarizeFamilyActivity(activityDays, todayDate);
  const budget = budgets[0];
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const isCurrentMonth = month === currentIst.month && year === currentIst.year;
  const isFutureMonth = monthRange.start >= todayRange.end;
  const remainingDays = isCurrentMonth
    ? daysInMonth - currentIst.day + 1
    : isFutureMonth
      ? daysInMonth
      : 0;
  const remainingBudgetPaise = Math.max(
    0,
    (budget?.totalBudgetPaise ?? 0) - (monthSpend[0]?.totalPaise ?? 0),
  );

  return sendSuccess(response, 'Dashboard home extras loaded.', {
    addedTodayUserIds: activity.addedTodayUserIds,
    streakDays: activity.streakDays,
    upcomingDocuments: upcomingDocuments.map((document) => ({
      ...document,
      daysLeft: Math.max(
        0,
        Math.round(
          (getIstDayRange(document.expiryDate).start.getTime() - todayRange.start.getTime()) /
            DAY_IN_MILLISECONDS,
        ),
      ),
    })),
    allowanceAlerts,
    safeToSpendPaise:
      budget === undefined
        ? null
        : remainingDays > 0
          ? Math.floor(remainingBudgetPaise / remainingDays)
          : 0,
  });
});

export const getMonthlyTrend: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = request.query as unknown as {
    months: number;
    month?: number;
    year?: number;
  };
  const months = query.months;
  const current =
    query.month !== undefined && query.year !== undefined
      ? { month: query.month, year: query.year }
      : getIstDateParts(new Date());
  const currentMonthIndex = current.year * 12 + current.month - 1;
  const firstMonthIndex = currentMonthIndex - months + 1;
  const firstYear = Math.floor(firstMonthIndex / 12);
  const firstMonth = (firstMonthIndex % 12) + 1;
  const start = getIstMonthRange(firstYear, firstMonth).start;
  const end = getIstMonthRange(current.year, current.month).end;
  const totals = await ExpenseModel.aggregate<MonthlyTrendAggregate>([
    {
      $match: {
        familyId,
        isDeleted: false,
        isAllowanceExpense: { $ne: true },
        expenseDate: { $gte: start, $lt: end },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: { date: '$expenseDate', timezone: 'Asia/Kolkata' } },
          month: { $month: { date: '$expenseDate', timezone: 'Asia/Kolkata' } },
        },
        totalPaise: { $sum: '$amountPaise' },
      },
    },
    {
      $project: {
        _id: 0,
        year: '$_id.year',
        month: '$_id.month',
        totalPaise: 1,
      },
    },
    { $sort: { year: 1, month: 1 } },
  ]);

  const totalByMonth = new Map(
    totals.map(({ year, month, totalPaise }) => [monthIndex(year, month), totalPaise]),
  );
  const trend = Array.from({ length: months }, (_, offset) => {
    const index = firstMonthIndex + offset;
    const year = Math.floor(index / 12);
    const month = (index % 12) + 1;
    return {
      month,
      year,
      totalPaise: totalByMonth.get(index) ?? 0,
    };
  });

  return sendSuccess(response, 'Monthly trend loaded.', { months: trend });
});

function requireFamilyId(request: Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}

function emptyMonthAnalytics(): MonthAnalytics {
  return {
    totals: [],
    byCategory: [],
    byMember: [],
    addedByCount: [],
    dailyTotals: [],
  };
}

function getPercent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

function monthIndex(year: number, month: number): number {
  return year * 12 + month - 1;
}

export function summarizeFamilyActivity(
  activityDays: ActivityDayAggregate[],
  todayDate: string,
): { addedTodayUserIds: string[]; streakDays: number } {
  const activeDates = new Set(activityDays.map(({ date }) => date));
  const addedTodayUserIds = activityDays.find(({ date }) => date === todayDate)?.userIds ?? [];
  let cursor = getIstDayRange(todayDate).start;
  if (!activeDates.has(todayDate)) {
    cursor = new Date(cursor.getTime() - DAY_IN_MILLISECONDS);
  }

  let streakDays = 0;
  while (activeDates.has(formatIstDate(cursor))) {
    streakDays += 1;
    cursor = new Date(cursor.getTime() - DAY_IN_MILLISECONDS);
  }

  return { addedTodayUserIds, streakDays };
}

function formatIstDate(date: Date): string {
  const { year, month, day } = getIstDateParts(date);
  return dateKey(year, month, day);
}
