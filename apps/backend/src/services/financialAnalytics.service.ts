import { Types, type PipelineStage } from 'mongoose';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { ExpenseModel } from '../models/Expense.model';
import { UserModel } from '../models/User.model';
import { getIstMonthRange } from '../utils/istDateRange';

interface AmountGroup {
  _id: Types.ObjectId;
  totalPaise: number;
  count: number;
}

interface CountGroup {
  _id: Types.ObjectId;
  count: number;
}

interface DailyGroup {
  _id: string;
  totalPaise: number;
}

interface HighestExpenseGroup {
  _id: Types.ObjectId;
  title: string;
  amountPaise: number;
  expenseDate: Date;
  categoryId: Types.ObjectId;
  paidBy: Types.ObjectId;
}

interface MonthlyFacet {
  totals: { totalPaise: number; transactionCount: number }[];
  categories: AmountGroup[];
  paidBy: AmountGroup[];
  addedBy: CountGroup[];
  daily: DailyGroup[];
  highestExpense: HighestExpenseGroup[];
}

interface CategoryMetadata {
  _id: Types.ObjectId;
  name: string;
  translationKey?: string;
  iconKey: string;
  colorKey: string;
}

interface UserMetadata {
  _id: Types.ObjectId;
  displayName: string;
  profileImage?: string;
}

export interface ReportCategoryTotal {
  categoryId: string;
  name: string;
  translationKey: string | null;
  icon: string;
  color: string;
  totalPaise: number;
  count: number;
}

export interface ReportMemberTotal {
  userId: string;
  name: string;
  avatar: string | null;
  totalPaise: number;
  count: number;
}

export interface ReportAddedByCount {
  userId: string;
  name: string;
  avatar: string | null;
  addedByCount: number;
}

export interface ReportDailyTotal {
  date: string;
  totalPaise: number;
}

export interface MonthlyAnalytics {
  totalPaise: number;
  transactionCount: number;
  byCategory: ReportCategoryTotal[];
  byMember: ReportMemberTotal[];
  addedByCount: ReportAddedByCount[];
  dailyTotals: ReportDailyTotal[];
  highestExpense: {
    id: string;
    title: string;
    amountPaise: number;
    date: Date;
    category: ReportCategoryTotal | null;
    paidBy: { userId: string; name: string; avatar: string | null };
  } | null;
}

interface YearFacet {
  months: { _id: number; totalPaise: number; count: number }[];
  categories: AmountGroup[];
  paidBy: AmountGroup[];
}

export interface YearlyAnalytics {
  months: { month: number; totalPaise: number; transactionCount: number }[];
  byCategory: ReportCategoryTotal[];
  byMember: ReportMemberTotal[];
}

export async function getMonthlyAnalytics(
  familyId: Types.ObjectId,
  year: number,
  month: number,
): Promise<MonthlyAnalytics> {
  const { start, end } = getIstMonthRange(year, month);
  const pipeline: PipelineStage[] = [
    {
      $match: {
        familyId,
        isDeleted: false,
        isAllowanceExpense: { $ne: true },
        expenseDate: { $gte: start, $lt: end },
      },
    },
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
        categories: [
          { $group: { _id: '$categoryId', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
          { $sort: { totalPaise: -1 } },
        ],
        paidBy: [
          { $group: { _id: '$paidBy', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
          { $sort: { totalPaise: -1 } },
        ],
        addedBy: [{ $group: { _id: '$createdBy', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        daily: [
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
          { $sort: { _id: 1 } },
        ],
        highestExpense: [
          { $sort: { amountPaise: -1, expenseDate: -1, _id: 1 } },
          { $limit: 1 },
          {
            $project: {
              title: 1,
              amountPaise: 1,
              expenseDate: 1,
              categoryId: 1,
              paidBy: 1,
            },
          },
        ],
      },
    },
  ];

  const [aggregate = emptyMonthlyFacet()] = await ExpenseModel.aggregate<MonthlyFacet>(pipeline);
  const categoryIds = uniqueIds([
    ...aggregate.categories.map(({ _id }) => _id),
    ...(aggregate.highestExpense[0] ? [aggregate.highestExpense[0].categoryId] : []),
  ]);
  const userIds = uniqueIds([
    ...aggregate.paidBy.map(({ _id }) => _id),
    ...aggregate.addedBy.map(({ _id }) => _id),
    ...(aggregate.highestExpense[0] ? [aggregate.highestExpense[0].paidBy] : []),
  ]);
  const [categoryMetadata, userMetadata] = await Promise.all([
    categoryIds.length
      ? ExpenseCategoryModel.find({
          _id: { $in: categoryIds },
          isDeleted: { $ne: true },
          $or: [{ isSystem: true }, { familyId }],
        })
          .select('_id name translationKey iconKey colorKey')
          .lean<CategoryMetadata[]>()
      : [],
    userIds.length
      ? UserModel.find({ _id: { $in: userIds }, isActive: true })
          .select('_id displayName profileImage')
          .lean<UserMetadata[]>()
      : [],
  ]);
  const categoryMap = new Map(categoryMetadata.map((category) => [category._id.toString(), category]));
  const userMap = new Map(userMetadata.map((user) => [user._id.toString(), user]));
  const totalPaise = aggregate.totals[0]?.totalPaise ?? 0;
  const transactionCount = aggregate.totals[0]?.transactionCount ?? 0;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dailyMap = new Map(aggregate.daily.map(({ _id, totalPaise: amount }) => [_id, amount]));

  const byCategory = aggregate.categories.map((row) =>
    toCategoryTotal(row, categoryMap.get(row._id.toString())),
  );
  const highest = aggregate.highestExpense[0];
  const highestCategoryRow = highest
    ? aggregate.categories.find(({ _id }) => _id.toString() === highest.categoryId.toString())
    : undefined;

  return {
    totalPaise,
    transactionCount,
    byCategory,
    byMember: aggregate.paidBy.map((row) => {
      const person = userMap.get(row._id.toString());
      return {
        userId: row._id.toString(),
        name: person?.displayName ?? '',
        avatar: person?.profileImage ?? null,
        totalPaise: row.totalPaise,
        count: row.count,
      };
    }),
    addedByCount: aggregate.addedBy.map((row) => {
      const person = userMap.get(row._id.toString());
      return {
        userId: row._id.toString(),
        name: person?.displayName ?? '',
        avatar: person?.profileImage ?? null,
        addedByCount: row.count,
      };
    }),
    dailyTotals: Array.from({ length: daysInMonth }, (_, index) => {
      const date = dateKey(year, month, index + 1);
      return { date, totalPaise: dailyMap.get(date) ?? 0 };
    }),
    highestExpense: highest
      ? {
          id: highest._id.toString(),
          title: highest.title,
          amountPaise: highest.amountPaise,
          date: highest.expenseDate,
          category: highestCategoryRow
            ? toCategoryTotal(
                highestCategoryRow,
                categoryMap.get(highestCategoryRow._id.toString()),
              )
            : null,
          paidBy: {
            userId: highest.paidBy.toString(),
            name: userMap.get(highest.paidBy.toString())?.displayName ?? '',
            avatar: userMap.get(highest.paidBy.toString())?.profileImage ?? null,
          },
        }
      : null,
  };
}

export async function getYearlyAnalytics(
  familyId: Types.ObjectId,
  year: number,
): Promise<YearlyAnalytics> {
  const { start } = getIstMonthRange(year, 1);
  const { end } = getIstMonthRange(year + 1, 1);
  const pipeline: PipelineStage[] = [
    {
      $match: {
        familyId,
        isDeleted: false,
        isAllowanceExpense: { $ne: true },
        expenseDate: { $gte: start, $lt: end },
      },
    },
    {
      $facet: {
        months: [
          {
            $group: {
              _id: { $month: { date: '$expenseDate', timezone: 'Asia/Kolkata' } },
              totalPaise: { $sum: '$amountPaise' },
              count: { $sum: 1 },
            },
          },
        ],
        categories: [
          { $group: { _id: '$categoryId', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
          { $sort: { totalPaise: -1 } },
        ],
        paidBy: [
          { $group: { _id: '$paidBy', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
          { $sort: { totalPaise: -1 } },
        ],
      },
    },
  ];
  const [aggregate = { months: [], categories: [], paidBy: [] }] =
    await ExpenseModel.aggregate<YearFacet>(pipeline);
  const categoryIds = uniqueIds(aggregate.categories.map(({ _id }) => _id));
  const userIds = uniqueIds(aggregate.paidBy.map(({ _id }) => _id));
  const [categoryMetadata, userMetadata] = await Promise.all([
    categoryIds.length
      ? ExpenseCategoryModel.find({
          _id: { $in: categoryIds },
          isDeleted: { $ne: true },
          $or: [{ isSystem: true }, { familyId }],
        })
          .select('_id name translationKey iconKey colorKey')
          .lean<CategoryMetadata[]>()
      : [],
    userIds.length
      ? UserModel.find({ _id: { $in: userIds }, isActive: true })
          .select('_id displayName profileImage')
          .lean<UserMetadata[]>()
      : [],
  ]);
  const categoryMap = new Map(categoryMetadata.map((category) => [category._id.toString(), category]));
  const userMap = new Map(userMetadata.map((user) => [user._id.toString(), user]));
  const monthMap = new Map(aggregate.months.map(({ _id, totalPaise, count }) => [_id, { totalPaise, count }]));

  return {
    months: Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const total = monthMap.get(month);
      return {
        month,
        totalPaise: total?.totalPaise ?? 0,
        transactionCount: total?.count ?? 0,
      };
    }),
    byCategory: aggregate.categories.map((row) =>
      toCategoryTotal(row, categoryMap.get(row._id.toString())),
    ),
    byMember: aggregate.paidBy.map((row) => {
      const person = userMap.get(row._id.toString());
      return {
        userId: row._id.toString(),
        name: person?.displayName ?? '',
        avatar: person?.profileImage ?? null,
        totalPaise: row.totalPaise,
        count: row.count,
      };
    }),
  };
}

function toCategoryTotal(
  row: AmountGroup,
  metadata: CategoryMetadata | undefined,
): ReportCategoryTotal {
  return {
    categoryId: row._id.toString(),
    name: metadata?.name ?? 'Other',
    translationKey: metadata?.translationKey ?? null,
    icon: metadata?.iconKey ?? 'dots-horizontal-circle-outline',
    color: metadata?.colorKey ?? 'sky',
    totalPaise: row.totalPaise,
    count: row.count,
  };
}

function uniqueIds(ids: Types.ObjectId[]): Types.ObjectId[] {
  return [...new Map(ids.map((id) => [id.toString(), id])).values()];
}

function emptyMonthlyFacet(): MonthlyFacet {
  return {
    totals: [],
    categories: [],
    paidBy: [],
    addedBy: [],
    daily: [],
    highestExpense: [],
  };
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}
