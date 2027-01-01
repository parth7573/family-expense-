import request from 'supertest';
import { existsSync } from 'node:fs';

jest.mock('../config/env', () => ({ env: { CORS_ORIGINS: [] } }));
jest.mock('../config/firebase', () => ({
  firebaseAdminAuth: {
    verifyIdToken: jest.fn().mockResolvedValue({ uid: 'user-a', email_verified: true }),
  },
}));
jest.mock('node:fs', () => ({
  ...jest.requireActual('node:fs'),
  existsSync: jest.fn(() => true),
}));
jest.mock('pdfkit', () => {
  const { EventEmitter: Emitter } = jest.requireActual('node:events');
  return {
    __esModule: true,
    default: class MockPdfDocument extends Emitter {
      static fontNames: string[] = [];
      static textValues: string[] = [];
      page = { width: 595, margins: { left: 48, right: 48 } };
      y = 50;

      registerFont() {
        return this;
      }

      font(name: string) {
        MockPdfDocument.fontNames.push(name);
        return this;
      }

      fontSize() {
        return this;
      }

      text(value: string) {
        MockPdfDocument.textValues.push(value);
        this.y += 12;
        return this;
      }

      moveDown() {
        this.y += 8;
        return this;
      }

      rect() {
        return this;
      }

      fill() {
        return this;
      }

      end() {
        this.emit('data', Buffer.from('%PDF-test-content'));
        this.emit('end');
      }
    },
  };
});

jest.mock('../models/User.model', () => ({
  UserModel: { findOne: jest.fn(), find: jest.fn(), create: jest.fn(), collection: { name: 'users' } },
}));
jest.mock('../models/FamilyMember.model', () => ({
  FamilyMemberModel: { findOne: jest.fn(), find: jest.fn(), countDocuments: jest.fn() },
}));
jest.mock('../models/Family.model', () => ({
  FamilyModel: { findOne: jest.fn(), collection: { name: 'families' } },
}));
jest.mock('../models/Budget.model', () => ({
  BudgetModel: { findOne: jest.fn(), findOneAndUpdate: jest.fn() },
}));
jest.mock('../models/Expense.model', () => ({
  ExpenseModel: {
    aggregate: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    collection: { name: 'expenses' },
  },
}));
jest.mock('../models/ExpenseCategory.model', () => ({
  ExpenseCategoryModel: {
    findOne: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    collection: { name: 'expensecategories' },
  },
}));
jest.mock('../models/AuditLog.model', () => ({
  AuditLogModel: { create: jest.fn() },
}));
jest.mock('../utils/mongoTransaction', () => ({
  runAtomic: jest.fn(async (operation: (session?: undefined) => Promise<unknown>) => operation()),
}));
jest.mock('../services/notifications.service', () => ({
  ...jest.requireActual('../services/notifications.service'),
  createForUsers: jest.fn(),
  notifyBudgetThresholds: jest.fn(),
}));

import { app } from '../app';
import { AuditLogModel } from '../models/AuditLog.model';
import { BudgetModel } from '../models/Budget.model';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { ExpenseModel } from '../models/Expense.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { FamilyModel } from '../models/Family.model';
import { UserModel } from '../models/User.model';
import { createForUsers, notifyBudgetThresholds } from '../services/notifications.service';
import { escapeCsvCell } from '../controllers/reports.controller';
import { Types } from 'mongoose';
import PDFDocument from 'pdfkit';

const mockPdf = PDFDocument as unknown as {
  fontNames: string[];
  textValues: string[];
};
const familyA = '64b000000000000000000001';
const userA = '64b000000000000000000002';
const budgetId = '64b000000000000000000003';
let familyRole: 'admin' | 'member' = 'member';

const mocked = (value: unknown) => value as jest.Mock;
const auth = <T extends { set: (field: string, value: string) => T }>(call: T): T =>
  call.set('Authorization', 'Bearer test-token');

function queryResult<T>(value: T) {
  const query = Promise.resolve(value) as Promise<T> & {
    lean: jest.Mock;
    sort: jest.Mock;
    select: jest.Mock;
    populate: jest.Mock;
    skip: jest.Mock;
    limit: jest.Mock;
  };
  query.lean = jest.fn(() => query);
  query.sort = jest.fn(() => query);
  query.select = jest.fn(() => query);
  query.populate = jest.fn(() => query);
  query.skip = jest.fn(() => query);
  query.limit = jest.fn(() => query);
  return query;
}

function monthlyFacet(
  totalPaise = 0,
  paidBy: { _id: Types.ObjectId; totalPaise: number; count: number }[] = [],
) {
  return {
    totals: totalPaise > 0 ? [{ totalPaise, transactionCount: 1 }] : [],
    categories: [],
    paidBy,
    addedBy: [],
    daily: [],
    highestExpense: [],
  };
}

function budgetRecord(totalBudgetPaise = 10000) {
  return {
    _id: budgetId,
    familyId: familyA,
    month: 12,
    year: 2026,
    totalBudgetPaise,
    memberLimits: [],
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  familyRole = 'member';
  mocked(existsSync).mockReturnValue(true);
  mockPdf.fontNames.length = 0;
  mockPdf.textValues.length = 0;
  mocked(UserModel.findOne).mockResolvedValue({
    _id: userA,
    displayName: 'Member A',
    isActive: true,
  });
  mocked(UserModel.find).mockReturnValue(queryResult([]));
  mocked(FamilyMemberModel.findOne).mockResolvedValue({ familyId: familyA, role: familyRole });
  mocked(FamilyMemberModel.find).mockReturnValue(queryResult([]));
  mocked(FamilyMemberModel.countDocuments).mockResolvedValue(0);
  mocked(FamilyModel.findOne).mockReturnValue(
    queryResult({ _id: familyA, name: 'Family A', isDeleted: false }),
  );
  mocked(BudgetModel.findOne).mockReturnValue(queryResult(null));
  mocked(BudgetModel.findOneAndUpdate).mockReturnValue(queryResult(budgetRecord()));
  mocked(ExpenseModel.aggregate).mockResolvedValue([monthlyFacet()]);
  mocked(ExpenseModel.find).mockReturnValue(queryResult([]));
  mocked(ExpenseModel.countDocuments).mockResolvedValue(0);
  mocked(ExpenseCategoryModel.find).mockResolvedValue([]);
  mocked(ExpenseCategoryModel.countDocuments).mockResolvedValue(0);
  mocked(AuditLogModel.create).mockResolvedValue([]);
  mocked(createForUsers).mockResolvedValue(undefined);
  mocked(notifyBudgetThresholds).mockResolvedValue(undefined);
});

describe('budgets API', () => {
  it.each([
    [7900, 79, 'ok'],
    [8000, 80, 'warning'],
    [10000, 100, 'warning'],
    [10100, 101, 'exceeded'],
  ])('previews total and member limits at %i paise', async (afterPaise, percentAfter, status) => {
    const memberId = new Types.ObjectId(userA);
    mocked(BudgetModel.findOne).mockReturnValue(queryResult({
      ...budgetRecord(),
      memberLimits: [{ userId: memberId, limitPaise: 10000 }],
    }));
    mocked(FamilyMemberModel.countDocuments).mockResolvedValue(1);
    mocked(ExpenseModel.aggregate).mockResolvedValue([
      { _id: memberId, spentPaise: afterPaise - 100 },
    ]);

    const response = await auth(request(app).post('/api/v1/budgets/preview').send({
      amountPaise: 100,
      paidBy: userA,
      expenseDate: '2026-12-15T12:00:00.000Z',
    }));

    expect(response.status).toBe(200);
    expect(response.body.data.total).toMatchObject({
      budgetPaise: 10000,
      spentPaise: afterPaise - 100,
      afterPaise,
      remainingAfterPaise: 10000 - afterPaise,
      percentAfter,
      status,
    });
    expect(response.body.data.member).toMatchObject({
      limitPaise: 10000,
      spentPaise: afterPaise - 100,
      afterPaise,
      remainingAfterPaise: 10000 - afterPaise,
      percentAfter,
      status,
    });
  });

  it('excludes the edited expense from preview and scopes the query to the request family', async () => {
    const memberId = new Types.ObjectId(userA);
    const excludeExpenseId = '64b000000000000000000099';
    mocked(BudgetModel.findOne).mockReturnValue(queryResult(budgetRecord()));
    mocked(FamilyMemberModel.countDocuments).mockResolvedValue(1);
    mocked(ExpenseModel.aggregate).mockResolvedValue([{ _id: memberId, spentPaise: 1000 }]);
    const response = await auth(request(app).post('/api/v1/budgets/preview').send({
      amountPaise: 100,
      paidBy: userA,
      expenseDate: '2026-12-15T12:00:00.000Z',
      excludeExpenseId,
    }));

    expect(response.status).toBe(200);
    const pipeline = mocked(ExpenseModel.aggregate).mock.calls[0][0] as Array<{
      $match?: Record<string, unknown>;
    }>;
    expect(pipeline[0].$match).toEqual(expect.objectContaining({
      familyId: familyA,
      isDeleted: false,
      _id: { $ne: new Types.ObjectId(excludeExpenseId) },
    }));
  });

  it('scopes budget reads and spend aggregation to the authenticated family', async () => {
    mocked(BudgetModel.findOne).mockReturnValue(queryResult(budgetRecord()));
    const response = await auth(request(app).get('/api/v1/budgets?month=12&year=2026'));

    expect(response.status).toBe(200);
    expect(response.body.data.budget.totalBudgetPaise).toBe(10000);
    expect(BudgetModel.findOne).toHaveBeenCalledWith({
      familyId: familyA,
      month: 12,
      year: 2026,
    });
    const pipeline = mocked(ExpenseModel.aggregate).mock.calls[0][0] as {
      0: { $match: { familyId: string; isDeleted: boolean } };
    };
    expect(pipeline[0].$match).toEqual(
      expect.objectContaining({
        familyId: familyA,
        isDeleted: false,
      }),
    );
  });

  it('allows only family admins to write budgets', async () => {
    const response = await auth(
      request(app)
        .put('/api/v1/budgets')
        .send({ month: 12, year: 2026, totalBudgetPaise: 10000, memberLimits: [] }),
    );

    expect(response.status).toBe(403);
    expect(BudgetModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('lets a family admin save a budget and writes an audit log', async () => {
    familyRole = 'admin';
    mocked(FamilyMemberModel.findOne).mockResolvedValue({
      familyId: familyA,
      role: 'admin',
    });
    const response = await auth(
      request(app)
        .put('/api/v1/budgets')
        .send({ month: 12, year: 2026, totalBudgetPaise: 10000, memberLimits: [] }),
    );

    expect(response.status).toBe(200);
    expect(BudgetModel.findOneAndUpdate).toHaveBeenCalledWith(
      { familyId: familyA, month: 12, year: 2026 },
      expect.objectContaining({
        $set: { totalBudgetPaise: 10000, memberLimits: [] },
      }),
      { new: true, upsert: true, runValidators: true },
    );
    expect(AuditLogModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        familyId: familyA,
        userId: userA,
        action: 'budget_updated',
        entityType: 'Budget',
      }),
    );
  });

  it('does not accept a client-selected family for budget or report reads', async () => {
    const budgetResponse = await auth(
      request(app).get('/api/v1/budgets?month=12&year=2026&familyId=64b000000000000000000099'),
    );
    const reportResponse = await auth(
      request(app).get('/api/v1/reports/monthly?month=1&year=2026&familyId=64b000000000000000000099'),
    );

    expect(budgetResponse.status).toBe(400);
    expect(reportResponse.status).toBe(400);
    expect(ExpenseModel.aggregate).not.toHaveBeenCalled();
  });

  it.each([
    [7900, 79, 'ok'],
    [8000, 80, 'warning'],
    [10000, 100, 'warning'],
    [10100, 101, 'exceeded'],
  ])('computes budget usage at %i paise', async (spentPaise, expectedPercent, expectedStatus) => {
    mocked(BudgetModel.findOne).mockReturnValue(queryResult(budgetRecord()));
    mocked(ExpenseModel.aggregate).mockResolvedValue([monthlyFacet(spentPaise)]);

    const response = await auth(request(app).get('/api/v1/budgets?month=12&year=2026'));

    expect(response.status).toBe(200);
    expect(response.body.data.percentUsed).toBe(expectedPercent);
    expect(response.body.data.status).toBe(expectedStatus);
    expect(response.body.data.remainingPaise).toBe(10000 - spentPaise);
  });

  it.each([
    [7900, 'ok'],
    [8000, 'warning'],
    [10000, 'warning'],
    [10100, 'exceeded'],
  ])('computes a member limit at %i paise', async (spentPaise, expectedStatus) => {
    const memberId = new Types.ObjectId(userA);
    mocked(BudgetModel.findOne).mockReturnValue(
      queryResult({
        ...budgetRecord(),
        memberLimits: [{ userId: memberId, limitPaise: 10000 }],
      }),
    );
    mocked(FamilyMemberModel.find).mockReturnValue(queryResult([{ userId: memberId }]));
    mocked(UserModel.find).mockReturnValue(
      queryResult([{ _id: memberId, displayName: 'Member A', profileImage: null }]),
    );
    mocked(ExpenseModel.aggregate).mockResolvedValue([
      monthlyFacet(spentPaise, [{ _id: memberId, totalPaise: spentPaise, count: 1 }]),
    ]);

    const response = await auth(request(app).get('/api/v1/budgets?month=12&year=2026'));

    expect(response.status).toBe(200);
    expect(response.body.data.memberUsage).toEqual([
      expect.objectContaining({
        userId: userA,
        limitPaise: 10000,
        spentPaise,
        remainingPaise: 10000 - spentPaise,
        percentUsed: spentPaise / 100,
        status: expectedStatus,
      }),
    ]);
  });

  it('rejects member limits for users outside the authenticated family', async () => {
    familyRole = 'admin';
    mocked(FamilyMemberModel.findOne).mockResolvedValue({ familyId: familyA, role: 'admin' });
    const response = await auth(request(app).put('/api/v1/budgets').send({
      month: 12,
      year: 2026,
      totalBudgetPaise: 10000,
      memberLimits: [{ userId: '64b000000000000000000099', limitPaise: 5000 }],
    }));

    expect(response.status).toBe(400);
    expect(FamilyMemberModel.countDocuments).toHaveBeenCalledWith({
      userId: { $in: [expect.anything()] },
      familyId: familyA,
      status: 'active',
    });
    expect(BudgetModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('copies only limits for active family members', async () => {
    familyRole = 'admin';
    mocked(FamilyMemberModel.findOne).mockResolvedValue({ familyId: familyA, role: 'admin' });
    const activeId = new Types.ObjectId(userA);
    const inactiveId = new Types.ObjectId('64b000000000000000000099');
    const source = {
      ...budgetRecord(),
      memberLimits: [
        { userId: activeId, limitPaise: 5000 },
        { userId: inactiveId, limitPaise: 7000 },
      ],
    };
    mocked(BudgetModel.findOne)
      .mockReturnValueOnce(queryResult(source))
      .mockReturnValueOnce(queryResult(null));
    mocked(FamilyMemberModel.find).mockReturnValue(queryResult([{ userId: activeId }]));
    mocked(BudgetModel.findOneAndUpdate).mockReturnValue(
      queryResult({ ...budgetRecord(), memberLimits: [{ userId: activeId, limitPaise: 5000 }] }),
    );

    const response = await auth(request(app).post('/api/v1/budgets/copy-previous').send({
      month: 1,
      year: 2027,
    }));

    expect(response.status).toBe(200);
    expect(BudgetModel.findOneAndUpdate).toHaveBeenCalledWith(
      { familyId: familyA, month: 1, year: 2027 },
      {
        $set: {
          totalBudgetPaise: 10000,
          memberLimits: [{ userId: activeId, limitPaise: 5000 }],
        },
      },
      { new: true, upsert: true, runValidators: true },
    );
  });
});

describe('reports API', () => {
  it.each([
    { label: 'December 31-day month', month: 12, year: 2026, days: 31 },
    { label: '31-day month', month: 1, year: 2026, days: 31 },
    { label: '30-day month', month: 4, year: 2026, days: 30 },
    { label: 'non-leap February', month: 2, year: 2026, days: 28 },
    { label: 'leap February', month: 2, year: 2024, days: 29 },
  ])('returns every day for a $label', async ({ month, year, days }) => {
    mocked(ExpenseModel.aggregate)
      .mockResolvedValueOnce([monthlyFacet(0)])
      .mockResolvedValueOnce([monthlyFacet(0)]);

    const response = await auth(
      request(app).get(`/api/v1/reports/monthly?month=${month}&year=${year}`),
    );

    expect(response.status).toBe(200);
    expect(response.body.data.dailyTotals).toHaveLength(days);
  });

  it('uses IST month boundaries and fills missing daily totals', async () => {
    mocked(ExpenseModel.aggregate)
      .mockResolvedValueOnce([monthlyFacet(1000)])
      .mockResolvedValueOnce([monthlyFacet(0)]);

    const response = await auth(
      request(app).get('/api/v1/reports/monthly?month=1&year=2026'),
    );

    expect(response.status).toBe(200);
    expect(response.body.data.comparison.percentChange).toBeNull();
    expect(response.body.data.dailyTotals).toHaveLength(31);
    expect(response.body.data.dailyTotals[0]).toEqual({ date: '2026-01-01', totalPaise: 0 });
    const firstMatch = mocked(ExpenseModel.aggregate).mock.calls[0][0][0].$match;
    expect(firstMatch.familyId).toBe(familyA);
    expect(firstMatch.expenseDate.$gte).toEqual(new Date('2025-12-31T18:30:00.000Z'));
    expect(firstMatch.expenseDate.$lt).toEqual(new Date('2026-01-31T18:30:00.000Z'));
  });

  it('exports all non-deleted family expenses', async () => {
    mocked(ExpenseModel.aggregate).mockResolvedValue([]);

    const response = await auth(
      request(app).get('/api/v1/reports/monthly/export.csv?month=1&year=2026'),
    );

    expect(response.status).toBe(200);
    const match = mocked(ExpenseModel.aggregate).mock.calls[0][0][0].$match;
    expect(match).toEqual(
      expect.objectContaining({
        familyId: familyA,
        isDeleted: false,
      }),
    );
  });

  it('fills all months and preserves exact yearly totals', async () => {
    mocked(ExpenseModel.aggregate).mockResolvedValueOnce([
      {
        months: [{ _id: 1, totalPaise: 143880, count: 2 }],
        categories: [],
        paidBy: [],
      },
    ]);

    const response = await auth(request(app).get('/api/v1/reports/yearly?year=2026'));

    expect(response.status).toBe(200);
    expect(response.body.data.months).toHaveLength(12);
    expect(response.body.data.months[0]).toEqual({
      month: 1,
      totalPaise: 143880,
      transactionCount: 2,
    });
    expect(response.body.data.months[1].totalPaise).toBe(0);
  });

  it('escapes CSV cells and prefixes formula-like values', () => {
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Bill, "annual"\ncopy')).toBe('"Bill, ""annual""\ncopy"');
  });

  it('returns an English PDF using Noto Sans when the font is available', async () => {
    mocked(ExpenseModel.aggregate).mockResolvedValue([monthlyFacet()]);

    const response = await auth(
      request(app).get('/api/v1/reports/monthly/export.pdf?month=1&year=2026'),
    );

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.headers['content-disposition']).toContain('.pdf');
    expect(response.body.length).toBeGreaterThan(0);
    expect(mockPdf.fontNames).toContain('NotoSans');
    expect(mockPdf.textValues).toContain('Summary');
    expect(mockPdf.textValues[0]).toContain('Spendoc monthly expense report');
    expect(existsSync).toHaveBeenCalledTimes(1);
    expect(existsSync).toHaveBeenCalledWith(expect.stringMatching(/NotoSans-Regular\.ttf$/));
  });

  it('falls back to Helvetica when the Noto Sans font is missing', async () => {
    mocked(existsSync).mockReturnValue(false);
    mocked(ExpenseModel.aggregate).mockResolvedValue([monthlyFacet()]);

    const response = await auth(
      request(app).get('/api/v1/reports/monthly/export.pdf?month=1&year=2026'),
    );

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.body.length).toBeGreaterThan(0);
    expect(mockPdf.fontNames).toContain('Helvetica');
    expect(existsSync).toHaveBeenCalledTimes(1);
  });

  it('does not accept the removed PDF language parameter', async () => {
    const response = await auth(
      request(app).get('/api/v1/reports/monthly/export.pdf?month=1&year=2026&lang=hi'),
    );

    expect(response.status).toBe(400);
    expect(ExpenseModel.aggregate).not.toHaveBeenCalled();
  });
});

describe('expense notification failure isolation', () => {
  it('succeeds expense creation even when notification persistence fails', async () => {
    const categoryId = '64b000000000000000000010';
    const category = {
      _id: categoryId,
      name: 'Groceries',
      iconKey: 'cart-outline',
      colorKey: 'mint',
      isSystem: true,
      isActive: true,
    };
    mocked(ExpenseCategoryModel.findOne).mockResolvedValue(category);
    mocked(ExpenseModel.create).mockImplementation(async ([values]) => [{
      ...values,
      createdAt: new Date('2026-12-15T12:00:00.000Z'),
      updatedAt: new Date('2026-12-15T12:00:00.000Z'),
    }]);
    mocked(createForUsers).mockRejectedValue(new Error('notification storage unavailable'));
    const logError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const response = await auth(request(app).post('/api/v1/expenses').send({
        amountPaise: 12500,
        categoryId,
        paymentMethod: 'cash',
        expenseDate: '2026-12-15T12:00:00.000Z',
      }));

      expect(response.status).toBe(201);
      expect(response.body.data.expense.amountPaise).toBe(12500);
      expect(logError).toHaveBeenCalledWith(
        expect.stringContaining('"event":"notification_delivery_failed"'),
      );
    } finally {
      logError.mockRestore();
    }
  });
});
