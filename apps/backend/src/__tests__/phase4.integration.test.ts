import request from 'supertest';

jest.mock('../config/firebase', () => ({
  firebaseAdminAuth: { verifyIdToken: jest.fn() },
}));

jest.mock('../models/User.model', () => ({
  UserModel: {
    findOne: jest.fn(),
    collection: { name: 'users' },
  },
}));

jest.mock('../models/Family.model', () => ({
  FamilyModel: { findOne: jest.fn() },
}));

jest.mock('../models/FamilyMember.model', () => ({
  FamilyMemberModel: { findOne: jest.fn() },
}));

jest.mock('../models/Expense.model', () => ({
  ExpenseModel: { aggregate: jest.fn() },
}));

jest.mock('../models/ExpenseCategory.model', () => ({
  ExpenseCategoryModel: { collection: { name: 'expensecategories' } },
}));

jest.mock('../models/FamilyDocument.model', () => ({
  FamilyDocumentModel: { aggregate: jest.fn() },
}));

jest.mock('../models/Budget.model', () => ({
  BudgetModel: { aggregate: jest.fn() },
}));


import { app } from '../app';
import { getReportWeekDateRange } from '@family-expense-manager/shared';
import { summarizeFamilyActivity } from '../controllers/dashboard.controller';
import { getIstDateParts, getIstDayRange, getIstMonthRange } from '../utils/istDateRange';

const userA = {
  _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  firebaseUid: 'firebase-user-a',
  displayName: 'Member A',
  email: 'a@example.com',
  isActive: true,
};
const familyA = { _id: '111111111111111111111111', isDeleted: false };
const membershipA = {
  userId: userA._id,
  familyId: familyA._id,
  role: 'member',
  status: 'active',
};

const { firebaseAdminAuth } = jest.requireMock('../config/firebase') as {
  firebaseAdminAuth: { verifyIdToken: jest.Mock };
};
const { UserModel } = jest.requireMock('../models/User.model') as {
  UserModel: { findOne: jest.Mock };
};
const { FamilyModel } = jest.requireMock('../models/Family.model') as {
  FamilyModel: { findOne: jest.Mock };
};
const { FamilyMemberModel } = jest.requireMock('../models/FamilyMember.model') as {
  FamilyMemberModel: { findOne: jest.Mock };
};
const { ExpenseModel } = jest.requireMock('../models/Expense.model') as {
  ExpenseModel: { aggregate: jest.Mock };
};
const { FamilyDocumentModel } = jest.requireMock('../models/FamilyDocument.model') as {
  FamilyDocumentModel: { aggregate: jest.Mock };
};
const { BudgetModel } = jest.requireMock('../models/Budget.model') as {
  BudgetModel: { aggregate: jest.Mock };
};

function dashboardRequest(path: string) {
  return request(app).get(path).set('Authorization', 'Bearer test-firebase-token');
}

function emptyMonthAnalytics() {
  return {
    totals: [],
    byCategory: [],
    byMember: [],
    addedByCount: [],
    dailyTotals: [],
  };
}

function mockSummaryResponses({
  allTime = [],
  today = [],
  previous = [],
  month = [emptyMonthAnalytics()],
  recent = [],
}: {
  allTime?: unknown[];
  today?: unknown[];
  previous?: unknown[];
  month?: unknown[];
  recent?: unknown[];
} = {}) {
  ExpenseModel.aggregate
    .mockReset()
    .mockResolvedValueOnce(allTime)
    .mockResolvedValueOnce(today)
    .mockResolvedValueOnce(previous)
    .mockResolvedValueOnce(month)
    .mockResolvedValueOnce(recent);
}

function getAggregatePipelines(): Array<Array<Record<string, unknown>>> {
  return ExpenseModel.aggregate.mock.calls.map(([pipeline]) => pipeline);
}

function dateKey(parts: { year: number; month: number; day: number }): string {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

function mockHomeExtrasResponses({
  activityDays = [],
  upcomingDocuments = [],
  budget = [],
  monthSpend = [],
}: {
  activityDays?: unknown[];
  upcomingDocuments?: unknown[];
  budget?: unknown[];
  monthSpend?: unknown[];
} = {}) {
  ExpenseModel.aggregate
    .mockReset()
    .mockResolvedValueOnce(activityDays)
    .mockResolvedValueOnce(monthSpend);
  FamilyDocumentModel.aggregate.mockReset().mockResolvedValueOnce(upcomingDocuments);
  BudgetModel.aggregate.mockReset().mockResolvedValueOnce(budget);
}

beforeEach(() => {
  jest.clearAllMocks();
  firebaseAdminAuth.verifyIdToken.mockResolvedValue({
    uid: userA.firebaseUid,
    email: userA.email,
    email_verified: true,
  });
  UserModel.findOne.mockResolvedValue(userA);
  FamilyMemberModel.findOne.mockResolvedValue(membershipA);
  FamilyModel.findOne.mockResolvedValue(familyA);
  mockSummaryResponses();
  FamilyDocumentModel.aggregate.mockResolvedValue([]);
  BudgetModel.aggregate.mockResolvedValue([]);
});

describe('Phase 4 dashboard endpoints', () => {
  it('uses the last seven IST dates through today, or through the selected past month end', () => {
    expect(
      getReportWeekDateRange(2026, 12, new Date('2026-12-22T12:00:00.000Z')),
    ).toEqual({ startDate: '2026-12-16', endDate: '2026-12-22' });
    expect(
      getReportWeekDateRange(2026, 2, new Date('2026-12-22T12:00:00.000Z')),
    ).toEqual({ startDate: '2026-02-22', endDate: '2026-02-28' });
  });

  it('crosses the IST month boundary when the current-month week starts in the previous month', () => {
    expect(
      getReportWeekDateRange(2027, 1, new Date('2027-01-03T12:00:00.000Z')),
    ).toEqual({ startDate: '2026-12-28', endDate: '2027-01-03' });
  });

  it('uses the authenticated family and excludes soft-deleted expenses in every aggregation', async () => {
    const response = await dashboardRequest('/api/v1/dashboard/summary?month=2&year=2026');

    expect(response.status).toBe(200);
    for (const pipeline of getAggregatePipelines()) {
      const match = pipeline.find((stage) => '$match' in stage)?.$match as
        Record<string, unknown> | undefined;
      expect(match).toEqual(
        expect.objectContaining({
          familyId: familyA._id,
          isDeleted: false,
        }),
      );
    }

    const forgedFamilyId = await dashboardRequest(
      '/api/v1/dashboard/summary?month=2&year=2026&familyId=222222222222222222222222',
    );
    expect(forgedFamilyId.status).toBe(400);
    expect(ExpenseModel.aggregate).toHaveBeenCalledTimes(5);
  });

  it('returns exact integer totals and percentages with added-by counts separate from paid-by totals', async () => {
    mockSummaryResponses({
      allTime: [{ totalPaise: 15000, transactionCount: 6 }],
      today: [{ totalPaise: 1000 }],
      previous: [{ totalPaise: 4000 }],
      month: [
        {
          totals: [{ totalPaise: 6000, transactionCount: 3 }],
          byCategory: [
            {
              categoryId: 'cccccccccccccccccccccccc',
              name: 'Grocery',
              translationKey: 'grocery',
              icon: 'cart-outline',
              color: 'mint',
              totalPaise: 2500,
              count: 1,
            },
            {
              categoryId: 'dddddddddddddddddddddddd',
              name: 'Rent',
              translationKey: 'rent',
              icon: 'home-outline',
              color: 'peach',
              totalPaise: 3500,
              count: 2,
            },
          ],
          byMember: [
            {
              userId: userA._id,
              name: 'Member A',
              avatar: null,
              totalPaise: 6000,
              count: 3,
            },
          ],
          addedByCount: [{ userId: userA._id, name: 'Member A', avatar: null, addedByCount: 2 }],
          dailyTotals: [{ date: '2026-02-01', totalPaise: 6000 }],
        },
      ],
      recent: [],
    });

    const response = await dashboardRequest('/api/v1/dashboard/summary?month=2&year=2026');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalAllTimePaise: 15000,
      monthTotalPaise: 6000,
      todayTotalPaise: 1000,
      monthTransactionCount: 3,
      allTimeTransactionCount: 6,
      previousMonthTotalPaise: 4000,
      percentChange: 50,
      byCategory: [
        { totalPaise: 2500, count: 1, percent: 42 },
        { totalPaise: 3500, count: 2, percent: 58 },
      ],
      byMember: [{ totalPaise: 6000, count: 3, percent: 100 }],
      addedByCount: [{ userId: userA._id, addedByCount: 2 }],
    });
    expect(Number.isInteger(response.body.data.percentChange)).toBe(true);
    expect(
      response.body.data.byCategory.every((item: { percent: number }) =>
        Number.isInteger(item.percent),
      ),
    ).toBe(true);
  });

  it('uses IST month boundaries for midnight-crossing expenses', async () => {
    mockSummaryResponses();

    const response = await dashboardRequest('/api/v1/dashboard/summary?month=2&year=2026');

    expect(response.status).toBe(200);
    const monthPipeline = getAggregatePipelines().find((pipeline) =>
      pipeline.some((stage) => '$facet' in stage),
    );
    const match = monthPipeline?.[0].$match as {
      expenseDate: { $gte: Date; $lt: Date };
    };
    expect(match.expenseDate).toEqual({
      $gte: new Date('2026-01-31T18:30:00.000Z'),
      $lt: new Date('2026-02-28T18:30:00.000Z'),
    });

    const january = getIstMonthRange(2026, 1);
    const february = getIstMonthRange(2026, 2);
    const lateJanuaryExpense = new Date('2026-01-31T18:00:00.000Z');
    const earlyFebruaryExpense = new Date('2026-01-31T19:00:00.000Z');
    expect(lateJanuaryExpense >= january.start && lateJanuaryExpense < january.end).toBe(true);
    expect(lateJanuaryExpense >= february.start && lateJanuaryExpense < february.end).toBe(false);
    expect(earlyFebruaryExpense >= february.start && earlyFebruaryExpense < february.end).toBe(
      true,
    );
    expect(JSON.stringify(monthPipeline)).toContain('Asia/Kolkata');
  });

  it('defaults to the current IST month and zero-fills every calendar day for an empty family', async () => {
    mockSummaryResponses();

    const response = await dashboardRequest('/api/v1/dashboard/summary');
    const current = getIstDateParts(new Date());
    const daysInMonth = new Date(Date.UTC(current.year, current.month, 0)).getUTCDate();

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      month: current.month,
      year: current.year,
      totalAllTimePaise: 0,
      monthTotalPaise: 0,
      todayTotalPaise: 0,
      monthTransactionCount: 0,
      allTimeTransactionCount: 0,
      previousMonthTotalPaise: 0,
      percentChange: null,
      recent: [],
      byCategory: [],
      byMember: [],
      addedByCount: [],
    });
    expect(response.body.data.dailyTotals).toHaveLength(daysInMonth);
    expect(
      response.body.data.dailyTotals.every((day: { totalPaise: number }) => day.totalPaise === 0),
    ).toBe(true);
  });

  it('returns the requested number of IST months and fills missing months with zero', async () => {
    const current = getIstDateParts(new Date());
    ExpenseModel.aggregate
      .mockReset()
      .mockResolvedValueOnce([{ month: current.month, year: current.year, totalPaise: 12345 }]);

    const response = await dashboardRequest('/api/v1/dashboard/monthly-trend?months=3');
    const trend = response.body.data.months as Array<{
      month: number;
      year: number;
      totalPaise: number;
    }>;

    expect(response.status).toBe(200);
    expect(trend).toHaveLength(3);
    expect(trend[2]).toEqual({
      month: current.month,
      year: current.year,
      totalPaise: 12345,
    });
    expect(trend.slice(0, 2).every((item) => item.totalPaise === 0)).toBe(true);
    expect(ExpenseModel.aggregate).toHaveBeenCalledWith(
      expect.arrayContaining([
        {
          $match: expect.objectContaining({
            familyId: familyA._id,
            isDeleted: false,
          }),
        },
      ]),
    );
  });

  it('includes December as the final month in a selected twelve-month range', async () => {
    ExpenseModel.aggregate
      .mockReset()
      .mockResolvedValueOnce([{ month: 12, year: 2026, totalPaise: 12345 }]);

    const response = await dashboardRequest(
      '/api/v1/dashboard/monthly-trend?months=12&month=12&year=2026',
    );
    const trend = response.body.data.months as Array<{
      month: number;
      year: number;
      totalPaise: number;
    }>;
    const match = getAggregatePipelines()[0][0].$match as {
      expenseDate: { $gte: Date; $lt: Date };
    };

    expect(response.status).toBe(200);
    expect(trend).toHaveLength(12);
    expect(trend[0]).toEqual({ month: 1, year: 2026, totalPaise: 0 });
    expect(trend[11]).toEqual({ month: 12, year: 2026, totalPaise: 12345 });
    expect(match.expenseDate).toEqual({
      $gte: new Date('2025-12-31T18:30:00.000Z'),
      $lt: new Date('2026-12-31T18:30:00.000Z'),
    });
  });

  it('includes the selected month across the year boundary in a six-month range', async () => {
    ExpenseModel.aggregate
      .mockReset()
      .mockResolvedValueOnce([{ month: 1, year: 2027, totalPaise: 12345 }]);

    const response = await dashboardRequest(
      '/api/v1/dashboard/monthly-trend?months=6&month=1&year=2027',
    );
    const trend = response.body.data.months as Array<{
      month: number;
      year: number;
      totalPaise: number;
    }>;

    expect(response.status).toBe(200);
    expect(trend).toHaveLength(6);
    expect(trend[0]).toEqual({ month: 8, year: 2026, totalPaise: 0 });
    expect(trend[5]).toEqual({ month: 1, year: 2027, totalPaise: 12345 });
  });

  it('ends a twelve-month January range with January inclusive', async () => {
    ExpenseModel.aggregate
      .mockReset()
      .mockResolvedValueOnce([{ month: 1, year: 2027, totalPaise: 12345 }]);

    const response = await dashboardRequest(
      '/api/v1/dashboard/monthly-trend?months=12&month=1&year=2027',
    );
    const trend = response.body.data.months as Array<{
      month: number;
      year: number;
      totalPaise: number;
    }>;

    expect(response.status).toBe(200);
    expect(trend).toHaveLength(12);
    expect(trend[0]).toEqual({ month: 2, year: 2026, totalPaise: 0 });
    expect(trend[11]).toEqual({ month: 1, year: 2027, totalPaise: 12345 });
  });

  it('returns family-scoped pulse, streak, upcoming documents, and daily safe-to-spend', async () => {
    const now = new Date();
    const today = getIstDateParts(now);
    const todayDate = dateKey(today);
    const todayRange = getIstDayRange(todayDate);
    const yesterday = dateKey(
      getIstDateParts(new Date(todayRange.start.getTime() - 24 * 60 * 60 * 1000)),
    );
    const expiryDate = new Date(todayRange.start.getTime() + 2 * 24 * 60 * 60 * 1000);
    const daysInMonth = new Date(Date.UTC(today.year, today.month, 0)).getUTCDate();

    mockHomeExtrasResponses({
      activityDays: [
        { date: todayDate, userIds: [userA._id] },
        { date: yesterday, userIds: ['bbbbbbbbbbbbbbbbbbbbbbbb'] },
      ],
      upcomingDocuments: [
        { id: 'dddddddddddddddddddddddd', title: 'Insurance', expiryDate },
      ],
      budget: [{ totalBudgetPaise: 100000 }],
      monthSpend: [{ totalPaise: 20000 }],
    });

    const response = await dashboardRequest(
      `/api/v1/dashboard/home-extras?month=${today.month}&year=${today.year}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      addedTodayUserIds: [userA._id],
      streakDays: 2,
      upcomingDocuments: [
        { id: 'dddddddddddddddddddddddd', title: 'Insurance', daysLeft: 2 },
      ],
      safeToSpendPaise: Math.floor(80000 / (daysInMonth - today.day + 1)),
    });

    const activityPipeline = ExpenseModel.aggregate.mock.calls[0][0] as Array<
      Record<string, unknown>
    >;
    expect(activityPipeline[0].$match).toEqual({
      familyId: familyA._id,
      isDeleted: false,
      createdAt: { $lt: todayRange.end },
    });
    expect(JSON.stringify(activityPipeline)).toContain('Asia/Kolkata');

    const documentMatch = FamilyDocumentModel.aggregate.mock.calls[0][0][0].$match;
    expect(documentMatch).toEqual({
      familyId: familyA._id,
      isDeleted: false,
      expiryDate: {
        $gte: todayRange.start,
        $lt: new Date(todayRange.start.getTime() + 31 * 24 * 60 * 60 * 1000),
      },
    });
    expect(BudgetModel.aggregate.mock.calls[0][0][0].$match).toEqual({
      familyId: familyA._id,
      month: today.month,
      year: today.year,
    });
    expect(ExpenseModel.aggregate.mock.calls[1][0][0].$match).toEqual(
      expect.objectContaining({
        familyId: familyA._id,
        isDeleted: false,
      }),
    );
  });

  it('rolls family activity over at the IST day boundary and keeps a yesterday streak', () => {
    const activityDays = [
      { date: '2026-02-01', userIds: [userA._id] },
      { date: '2026-01-31', userIds: ['bbbbbbbbbbbbbbbbbbbbbbbb'] },
    ];
    const beforeMidnightIst = getIstDateParts(new Date('2026-02-01T18:29:59.999Z'));
    const afterMidnightIst = getIstDateParts(new Date('2026-02-01T18:30:00.000Z'));

    expect(dateKey(beforeMidnightIst)).toBe('2026-02-01');
    expect(dateKey(afterMidnightIst)).toBe('2026-02-02');
    expect(summarizeFamilyActivity(activityDays, dateKey(beforeMidnightIst))).toEqual({
      addedTodayUserIds: [userA._id],
      streakDays: 2,
    });
    expect(summarizeFamilyActivity(activityDays, dateKey(afterMidnightIst))).toEqual({
      addedTodayUserIds: [],
      streakDays: 2,
    });
  });

  it('returns zero activity and a null safe-to-spend value when extras are empty', async () => {
    const current = getIstDateParts(new Date());
    mockHomeExtrasResponses();

    const response = await dashboardRequest(
      `/api/v1/dashboard/home-extras?month=${current.month}&year=${current.year}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      addedTodayUserIds: [],
      streakDays: 0,
      upcomingDocuments: [],
      safeToSpendPaise: null,
    });
  });
});
