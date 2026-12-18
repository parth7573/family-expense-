import request from 'supertest';
import { existsSync } from 'node:fs';

jest.mock('../config/env', () => ({ env: { CORS_ORIGINS: [] } }));
jest.mock('../config/firebase', () => ({
  firebaseAdminAuth: {
    verifyIdToken: jest.fn().mockResolvedValue({ uid: 'user-a' }),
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
  FamilyMemberModel: { findOne: jest.fn() },
}));
jest.mock('../models/Family.model', () => ({
  FamilyModel: { findOne: jest.fn(), collection: { name: 'families' } },
}));
jest.mock('../models/Budget.model', () => ({
  BudgetModel: { findOne: jest.fn(), findOneAndUpdate: jest.fn() },
}));
jest.mock('../models/Expense.model', () => ({
  ExpenseModel: { aggregate: jest.fn(), collection: { name: 'expenses' } },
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

import { app } from '../app';
import { AuditLogModel } from '../models/AuditLog.model';
import { BudgetModel } from '../models/Budget.model';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { ExpenseModel } from '../models/Expense.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { FamilyModel } from '../models/Family.model';
import { UserModel } from '../models/User.model';
import { escapeCsvCell } from '../controllers/reports.controller';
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
  };
  query.lean = jest.fn(() => query);
  query.sort = jest.fn(() => query);
  query.select = jest.fn(() => query);
  return query;
}

function monthlyFacet(totalPaise = 0) {
  return {
    totals: totalPaise > 0 ? [{ totalPaise, transactionCount: 1 }] : [],
    categories: [],
    paidBy: [],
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
    categoryLimits: [],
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
  mocked(UserModel.find).mockResolvedValue([]);
  mocked(FamilyMemberModel.findOne).mockResolvedValue({ familyId: familyA, role: familyRole });
  mocked(FamilyModel.findOne).mockReturnValue(
    queryResult({ _id: familyA, name: 'Family A', isDeleted: false }),
  );
  mocked(BudgetModel.findOne).mockReturnValue(queryResult(null));
  mocked(BudgetModel.findOneAndUpdate).mockReturnValue(queryResult(budgetRecord()));
  mocked(ExpenseModel.aggregate).mockResolvedValue([monthlyFacet()]);
  mocked(ExpenseCategoryModel.find).mockResolvedValue([]);
  mocked(ExpenseCategoryModel.countDocuments).mockResolvedValue(0);
  mocked(AuditLogModel.create).mockResolvedValue([]);
});

describe('budgets API', () => {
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
    expect(pipeline[0].$match).toEqual(expect.objectContaining({ familyId: familyA, isDeleted: false }));
  });

  it('allows only family admins to write budgets', async () => {
    const response = await auth(
      request(app)
        .put('/api/v1/budgets')
        .send({ month: 12, year: 2026, totalBudgetPaise: 10000, categoryLimits: [] }),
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
        .send({ month: 12, year: 2026, totalBudgetPaise: 10000, categoryLimits: [] }),
    );

    expect(response.status).toBe(200);
    expect(BudgetModel.findOneAndUpdate).toHaveBeenCalledWith(
      { familyId: familyA, month: 12, year: 2026 },
      expect.objectContaining({
        $set: { totalBudgetPaise: 10000, categoryLimits: [] },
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
});

describe('reports API', () => {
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
    expect(mockPdf.textValues[0]).toContain('Monthly expense report');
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
