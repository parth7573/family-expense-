import request from 'supertest';
import { createExpenseSchema } from '../validators/expense.validators';

jest.mock('../config/firebase', () => ({
  firebaseAdminAuth: { verifyIdToken: jest.fn() },
}));

jest.mock('../models/User.model', () => ({
  UserModel: { findOne: jest.fn() },
}));

jest.mock('../models/Family.model', () => ({
  FamilyModel: { findOne: jest.fn() },
}));

jest.mock('../models/FamilyMember.model', () => ({
  FamilyMemberModel: { findOne: jest.fn() },
}));

jest.mock('../models/Expense.model', () => ({
  ExpenseModel: {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
    deleteOne: jest.fn(),
    countDocuments: jest.fn(),
    exists: jest.fn(),
  },
}));

jest.mock('../models/Allowance.model', () => ({
  AllowanceModel: { findOne: jest.fn() },
}));

jest.mock('../models/ExpenseCategory.model', () => ({
  ExpenseCategoryModel: {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
    deleteOne: jest.fn(),
  },
}));

jest.mock('../models/AuditLog.model', () => ({
  AuditLogModel: { create: jest.fn(), deleteOne: jest.fn() },
}));

jest.mock('../utils/mongoTransaction', () => ({
  runAtomic: jest.fn(async (operation: (session?: undefined) => Promise<unknown>) => operation()),
}));

import { app } from '../app';
import { getIstDayRange, getIstMonthRange } from '../utils/istDateRange';

const userA = {
  _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  firebaseUid: 'firebase-user-a',
  displayName: 'Member A',
  profileImage: null,
  email: 'a@example.com',
  isActive: true,
};
const familyA = {
  _id: '111111111111111111111111',
  name: 'Family A',
  isDeleted: false,
};
const membershipA = {
  userId: userA._id,
  familyId: familyA._id,
  role: 'member',
  status: 'active',
};
const categoryA = {
  _id: 'cccccccccccccccccccccccc',
  familyId: familyA._id,
  name: 'Groceries',
  normalizedName: 'groceries',
  iconKey: 'cart-outline',
  colorKey: 'mint',
  isSystem: false,
  isActive: true,
  isDeleted: false,
};
const expenseA = {
  _id: 'eeeeeeeeeeeeeeeeeeeeeeee',
  familyId: familyA._id,
  createdBy: userA._id,
  paidBy: userA._id,
  title: 'Milk',
  amountPaise: 12500,
  categoryId: categoryA._id,
  paymentMethod: 'upi',
  expenseDate: new Date('2026-02-01T10:00:00.000Z'),
  isDeleted: false,
  createdAt: new Date('2026-02-01T10:01:00.000Z'),
  updatedAt: new Date('2026-02-01T10:01:00.000Z'),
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
  ExpenseModel: Record<string, jest.Mock>;
};
const { AllowanceModel: mockedAllowanceModel } = jest.requireMock('../models/Allowance.model') as {
  AllowanceModel: Record<string, jest.Mock>;
};
const { ExpenseCategoryModel } = jest.requireMock('../models/ExpenseCategory.model') as {
  ExpenseCategoryModel: Record<string, jest.Mock>;
};
const { AuditLogModel } = jest.requireMock('../models/AuditLog.model') as {
  AuditLogModel: Record<string, jest.Mock>;
};

function authRequest(method: 'get' | 'post' | 'patch' | 'delete', path: string) {
  return request(app)[method](path).set('Authorization', 'Bearer test-firebase-token');
}

function readQuery(result: unknown) {
  const query: {
    populate: jest.Mock;
    then: (
      resolve: (value: unknown) => unknown,
      reject?: (reason: unknown) => unknown,
    ) => Promise<unknown>;
  } = {
    populate: jest.fn(),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  query.populate.mockReturnValue(query);
  return query;
}

function listQuery(result: unknown[]) {
  const query: {
    populate: jest.Mock;
    sort: jest.Mock;
    skip: jest.Mock;
    limit: jest.Mock;
  } = {
    populate: jest.fn(),
    sort: jest.fn(),
    skip: jest.fn(),
    limit: jest.fn().mockResolvedValue(result),
  };
  query.populate.mockReturnValue(query);
  query.sort.mockReturnValue(query);
  query.skip.mockReturnValue(query);
  return query;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedAllowanceModel.findOne.mockReset();
  firebaseAdminAuth.verifyIdToken.mockResolvedValue({
    uid: userA.firebaseUid,
    email: userA.email,
  });
  UserModel.findOne.mockResolvedValue(userA);
  FamilyMemberModel.findOne.mockResolvedValue(membershipA);
  FamilyModel.findOne.mockResolvedValue(familyA);
  ExpenseCategoryModel.findOne.mockResolvedValue(categoryA);
  ExpenseModel.countDocuments.mockResolvedValue(0);
});

describe('Phase 3 category and expense endpoints', () => {
  it('accepts expense amounts up to ten crore rupees in paise', () => {
    const validExpense = {
      amountPaise: 10_000_000_000,
      categoryId: categoryA._id,
      paymentMethod: 'cash',
      expenseDate: '2026-02-01T12:00:00.000Z',
    };

    expect(createExpenseSchema.safeParse(validExpense).success).toBe(true);
    expect(
      createExpenseSchema.safeParse({ ...validExpense, amountPaise: 10_000_000_001 }).success,
    ).toBe(false);
  });

  it('calculates calendar day and month boundaries in India Standard Time', () => {
    expect(getIstDayRange('2026-02-01')).toEqual({
      start: new Date('2026-01-31T18:30:00.000Z'),
      end: new Date('2026-02-01T18:30:00.000Z'),
    });
    expect(getIstMonthRange(2026, 1)).toEqual({
      start: new Date('2025-12-31T18:30:00.000Z'),
      end: new Date('2026-01-31T18:30:00.000Z'),
    });
  });

  it('scopes detail, update, and delete lookups to the authenticated family', async () => {
    ExpenseModel.findOne.mockImplementation((filter: Record<string, unknown>) =>
      readQuery(filter.familyId === familyA._id ? null : expenseA),
    );

    const detail = await authRequest('get', `/api/v1/expenses/${expenseA._id}`);
    const update = await authRequest('patch', `/api/v1/expenses/${expenseA._id}`).send({
      title: 'Changed',
    });
    const remove = await authRequest('delete', `/api/v1/expenses/${expenseA._id}`).send({});

    expect(detail.status).toBe(404);
    expect(update.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(ExpenseModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(ExpenseModel.updateOne).not.toHaveBeenCalled();
  });

  it('prevents a member from editing another member expense but allows an admin', async () => {
    ExpenseModel.findOne.mockResolvedValue({ ...expenseA, createdBy: 'bbbbbbbbbbbbbbbbbbbbbbbb' });

    const denied = await authRequest('patch', `/api/v1/expenses/${expenseA._id}`).send({
      title: 'Changed',
    });
    expect(denied.status).toBe(403);
    expect(ExpenseModel.findOneAndUpdate).not.toHaveBeenCalled();

    FamilyMemberModel.findOne.mockResolvedValue({ ...membershipA, role: 'admin' });
    ExpenseModel.findOneAndUpdate.mockReturnValue(
      readQuery({
        ...expenseA,
        title: 'Changed',
        categoryId: categoryA,
        paidBy: userA,
        createdBy: userA,
      }),
    );
    AuditLogModel.create.mockResolvedValue([]);

    const allowed = await authRequest('patch', `/api/v1/expenses/${expenseA._id}`).send({
      title: 'Changed',
    });
    expect(allowed.status).toBe(200);
    expect(ExpenseModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ familyId: familyA._id }),
      { $set: { title: 'Changed' } },
      expect.objectContaining({ new: true, runValidators: true }),
    );
    expect(AuditLogModel.create).toHaveBeenCalled();
  });

  it('soft-deletes expenses and excludes deleted records from lists', async () => {
    ExpenseModel.findOne.mockResolvedValue(expenseA);
    ExpenseModel.updateOne.mockResolvedValue({ matchedCount: 1 });
    AuditLogModel.create.mockResolvedValue([]);

    const removed = await authRequest('delete', `/api/v1/expenses/${expenseA._id}`).send({});
    expect(removed.status).toBe(200);
    expect(ExpenseModel.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({ isDeleted: false, familyId: familyA._id }),
      expect.objectContaining({
        $set: expect.objectContaining({ isDeleted: true, deletedBy: userA._id }),
      }),
      expect.any(Object),
    );

    ExpenseModel.find.mockReturnValue(listQuery([]));
    ExpenseModel.countDocuments.mockResolvedValue(0);
    const list = await authRequest('get', '/api/v1/expenses');

    expect(list.status).toBe(200);
    expect(ExpenseModel.find).toHaveBeenCalledWith({
      familyId: familyA._id,
      isDeleted: false,
      isAllowanceExpense: { $ne: true },
    });
  });

  it('rejects fractional and negative paise amounts', async () => {
    const invalidAmounts = [125.5, -1, 10_000_000_001];
    for (const amountPaise of invalidAmounts) {
      const response = await authRequest('post', '/api/v1/expenses').send({
        amountPaise,
        categoryId: categoryA._id,
        paymentMethod: 'cash',
        expenseDate: '2026-02-01T12:00:00.000Z',
      });
      expect(response.status).toBe(400);
    }

    expect(ExpenseModel.create).not.toHaveBeenCalled();
  });

  it('paginates and filters expenses with escaped search and IST day boundaries', async () => {
    ExpenseModel.find.mockReturnValue(listQuery([expenseA]));
    ExpenseModel.countDocuments.mockResolvedValue(21);

    const response = await authRequest(
      'get',
      `/api/v1/expenses?page=2&limit=10&search=milk.*&memberId=${userA._id}&categoryId=${categoryA._id}&paymentMethod=upi&dateFrom=2026-01-31&dateTo=2026-02-01&minAmountPaise=100&maxAmountPaise=20000`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 21,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(ExpenseModel.find).toHaveBeenCalledWith(
      expect.objectContaining({
        familyId: familyA._id,
        isDeleted: false,
        isAllowanceExpense: { $ne: true },
        title: { $regex: 'milk\\.\\*', $options: 'i' },
        paidBy: userA._id,
        categoryId: categoryA._id,
        paymentMethod: 'upi',
        amountPaise: { $gte: 100, $lte: 20000 },
        expenseDate: {
          $gte: new Date('2026-01-30T18:30:00.000Z'),
          $lt: new Date('2026-02-01T18:30:00.000Z'),
        },
      }),
    );
    const query = ExpenseModel.find.mock.results[0].value;
    expect(query.skip).toHaveBeenCalledWith(10);
    expect(query.limit).toHaveBeenCalledWith(10);
  });

  it('rejects custom category names that match an existing family category', async () => {
    ExpenseCategoryModel.findOne.mockResolvedValue(categoryA);

    const response = await authRequest('post', '/api/v1/categories').send({
      name: '  GROCERIES ',
      iconKey: 'cart-outline',
      colorKey: 'mint',
    });

    expect(response.status).toBe(409);
    expect(ExpenseCategoryModel.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ normalizedName: 'groceries' }),
    );
    expect(ExpenseCategoryModel.create).not.toHaveBeenCalled();
  });

  it('returns system and own-family categories while excluding deleted records', async () => {
    const query = {
      sort: jest.fn().mockResolvedValue([categoryA]),
    };
    ExpenseCategoryModel.find.mockReturnValue(query);

    const response = await authRequest('get', '/api/v1/categories');

    expect(response.status).toBe(200);
    expect(ExpenseCategoryModel.find).toHaveBeenCalledWith({
      $or: [{ isSystem: true }, { familyId: familyA._id }],
      isDeleted: { $ne: true },
    });
    expect(query.sort).toHaveBeenCalledWith({ isSystem: -1, name: 1 });
  });

  it('archives a custom category when family expenses reference it', async () => {
    FamilyMemberModel.findOne.mockResolvedValue({ ...membershipA, role: 'admin' });
    ExpenseCategoryModel.findOne.mockResolvedValue(categoryA);
    ExpenseModel.exists.mockResolvedValue(true);

    const response = await authRequest('delete', `/api/v1/categories/${categoryA._id}`).send({});

    expect(response.status).toBe(200);
    expect(ExpenseCategoryModel.updateOne).toHaveBeenCalledWith(
      { _id: categoryA._id, familyId: familyA._id, isSystem: false },
      { $set: { isActive: false } },
    );
    expect(response.body.data.isActive).toBe(false);
  });

  it('creates an expense with the category name as the empty-title fallback and audits it', async () => {
    ExpenseModel.create.mockResolvedValue([{ ...expenseA, title: categoryA.name }]);
    FamilyMemberModel.findOne.mockResolvedValue(membershipA);
    AuditLogModel.create.mockResolvedValue([]);

    const response = await authRequest('post', '/api/v1/expenses').send({
      title: ' ',
      amountPaise: 12500,
      categoryId: categoryA._id,
      paymentMethod: 'upi',
      expenseDate: '2026-02-01T12:00:00.000Z',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.expense.title).toBe(categoryA.name);
    expect(ExpenseModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          familyId: familyA._id,
          createdBy: userA._id,
          paidBy: userA._id,
          title: categoryA.name,
          amountPaise: 12500,
        }),
      ],
      {},
    );
    expect(AuditLogModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          action: 'expense_created',
          entityType: 'Expense',
        }),
      ],
      {},
    );
  });

  it('records allowance purchases against the payer’s active family allowance', async () => {
    const allowanceQuery = Promise.resolve({
      memberUserId: userA._id,
      startDate: new Date('2026-01-01T00:00:00+05:30'),
    }) as Promise<{
      memberUserId: string;
      startDate: Date;
    }> & { select: jest.Mock };
    allowanceQuery.select = jest.fn(() => allowanceQuery);
    mockedAllowanceModel.findOne.mockReturnValue(allowanceQuery);
    ExpenseModel.create.mockResolvedValue([{ ...expenseA, isAllowanceExpense: true }]);

    const response = await authRequest('post', '/api/v1/expenses').send({
      amountPaise: 12500,
      categoryId: categoryA._id,
      paymentMethod: 'upi',
      expenseDate: '2026-02-01T12:00:00.000Z',
      allowanceId: 'dddddddddddddddddddddddd',
    });

    expect(response.status).toBe(201);
    expect(ExpenseModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          allowanceId: 'dddddddddddddddddddddddd',
          isAllowanceExpense: true,
        }),
      ],
      {},
    );
    expect(response.body.data.expense.isAllowanceExpense).toBe(true);
  });

  it('does not allow a member to use another member’s allowance', async () => {
    const allowanceQuery = Promise.resolve({
      memberUserId: 'bbbbbbbbbbbbbbbbbbbbbbbb',
      startDate: new Date('2026-01-01T00:00:00+05:30'),
    }) as Promise<{ memberUserId: string; startDate: Date }> & { select: jest.Mock };
    allowanceQuery.select = jest.fn(() => allowanceQuery);
    mockedAllowanceModel.findOne.mockReturnValue(allowanceQuery);

    const response = await authRequest('post', '/api/v1/expenses').send({
      amountPaise: 12500,
      categoryId: categoryA._id,
      paymentMethod: 'upi',
      expenseDate: '2026-02-01T12:00:00.000Z',
      allowanceId: 'dddddddddddddddddddddddd',
    });

    expect(response.status).toBe(403);
    expect(ExpenseModel.create).not.toHaveBeenCalled();
  });

  it('does not let an admin spend from another member’s allowance', async () => {
    FamilyMemberModel.findOne.mockResolvedValue({ ...membershipA, role: 'admin' });
    const allowanceQuery = Promise.resolve({
      memberUserId: 'bbbbbbbbbbbbbbbbbbbbbbbb',
      startDate: new Date('2026-01-01T00:00:00+05:30'),
    }) as Promise<{ memberUserId: string; startDate: Date }> & { select: jest.Mock };
    allowanceQuery.select = jest.fn(() => allowanceQuery);
    mockedAllowanceModel.findOne.mockReturnValue(allowanceQuery);

    const response = await authRequest('post', '/api/v1/expenses').send({
      amountPaise: 12500,
      categoryId: categoryA._id,
      paymentMethod: 'upi',
      expenseDate: '2026-02-01T12:00:00.000Z',
      allowanceId: 'dddddddddddddddddddddddd',
    });

    expect(response.status).toBe(403);
    expect(ExpenseModel.create).not.toHaveBeenCalled();
  });

  it('hides another member’s allowance expense from the expense detail route', async () => {
    ExpenseModel.findOne.mockReturnValue(
      readQuery({
        ...expenseA,
        paidBy: 'bbbbbbbbbbbbbbbbbbbbbbbb',
        allowanceId: 'dddddddddddddddddddddddd',
        isAllowanceExpense: true,
      }),
    );

    const response = await authRequest('get', `/api/v1/expenses/${expenseA._id}`);

    expect(response.status).toBe(404);
    expect(ExpenseModel.findOne).toHaveBeenCalledWith({
      _id: expenseA._id,
      familyId: familyA._id,
      isDeleted: false,
    });
  });
});
