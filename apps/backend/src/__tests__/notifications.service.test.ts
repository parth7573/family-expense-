import { Types } from 'mongoose';
import {
  createForUsers,
  notifyBudgetThresholds,
  notifyWithoutAffectingRequest,
} from '../services/notifications.service';
import { calculateBudgetPreviewUsage } from '../controllers/budgets.controller';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { NotificationSettingsModel } from '../models/NotificationSettings.model';
import { NotificationModel } from '../models/Notification.model';
import { BudgetModel } from '../models/Budget.model';
import { UserModel } from '../models/User.model';
import { getMonthlyAnalytics } from '../services/financialAnalytics.service';
import { DeviceTokenModel } from '../models/DeviceToken.model';
import { firebaseAdminMessaging } from '../config/firebase';
import { env } from '../config/env';

jest.mock('../models/FamilyMember.model', () => ({
  FamilyMemberModel: { find: jest.fn() },
}));
jest.mock('../models/NotificationSettings.model', () => ({
  DEFAULT_NOTIFICATION_PREFERENCES: {
    expenses: true,
    members: true,
    budget: true,
    documents: true,
    reports: true,
  },
  NotificationSettingsModel: { find: jest.fn() },
}));
jest.mock('../models/Notification.model', () => ({
  NotificationModel: { insertMany: jest.fn() },
}));
jest.mock('../models/Budget.model', () => ({
  BudgetModel: { findOne: jest.fn() },
}));
jest.mock('../models/User.model', () => ({
  UserModel: { find: jest.fn() },
}));
jest.mock('../models/DeviceToken.model', () => ({
  DeviceTokenModel: { find: jest.fn(), deleteMany: jest.fn() },
}));
jest.mock('../config/firebase', () => ({
  firebaseAdminMessaging: { sendEachForMulticast: jest.fn() },
}));
jest.mock('../services/financialAnalytics.service', () => ({
  getMonthlyAnalytics: jest.fn(),
}));

const mockFamilyFind = FamilyMemberModel.find as jest.Mock;
const mockSettingsFind = NotificationSettingsModel.find as jest.Mock;
const mockInsertMany = NotificationModel.insertMany as jest.Mock;
const mockBudgetFindOne = BudgetModel.findOne as jest.Mock;
const mockUserFind = UserModel.find as jest.Mock;
const mockMonthlyAnalytics = getMonthlyAnalytics as jest.Mock;
const mockDeviceFind = DeviceTokenModel.find as jest.Mock;
const mockDeleteTokens = DeviceTokenModel.deleteMany as jest.Mock;
const mockSendMulticast = firebaseAdminMessaging.sendEachForMulticast as jest.Mock;

function queryResult<T>(value: T) {
  return { select: () => ({ lean: async () => value }) };
}

describe('notification delivery', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFamilyFind.mockReturnValue(queryResult([
      { userId: new Types.ObjectId('000000000000000000000001'), role: 'admin' },
      { userId: new Types.ObjectId('000000000000000000000002'), role: 'member' },
      { userId: new Types.ObjectId('000000000000000000000003'), role: 'admin' },
    ]));
    mockSettingsFind.mockReturnValue({ lean: async () => [{
      userId: new Types.ObjectId('000000000000000000000003'),
      preferences: { expenses: false },
    }] });
    mockInsertMany.mockResolvedValue([]);
    mockDeleteTokens.mockResolvedValue({ deletedCount: 0 });
  });

  it('excludes the actor, respects category preferences, and persists translation keys and dedupe key', async () => {
    const familyId = new Types.ObjectId('100000000000000000000001');
    await createForUsers({
      familyId,
      actorId: '000000000000000000000001',
      type: 'expense_added',
      category: 'expenses',
      dedupeKey: 'expense-added:expense-1',
      params: { actor: 'Riya', amountPaise: 12500, title: 'Groceries' },
      entityType: 'expense',
      entityId: '200000000000000000000001',
    });

    expect(mockFamilyFind).toHaveBeenCalledWith({ familyId, status: 'active' });
    expect(mockInsertMany).toHaveBeenCalledTimes(1);
    const [documents] = mockInsertMany.mock.calls[0];
    expect(documents).toHaveLength(1);
    expect(String(documents[0].userId)).toBe('000000000000000000000002');
    expect(documents[0]).toMatchObject({
      type: 'expense_added',
      titleKey: 'notifications.items.expense_added.title',
      bodyKey: 'notifications.items.expense_added.body',
      dedupeKey: 'expense-added:expense-1',
      params: { actor: 'Riya', amountPaise: 12500, title: 'Groceries' },
    });
  });

  it('does not fail the originating operation when notification delivery fails', async () => {
    const error = new Error('notification storage unavailable');
    const logError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(notifyWithoutAffectingRequest('expense added', async () => {
      throw error;
    })).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalledWith(expect.stringContaining('"event":"notification_delivery_failed"'));
    expect(logError).not.toHaveBeenCalledWith(expect.anything(), error);
    logError.mockRestore();
  });

  it('sends FCM pushes to registered tokens and removes invalid registrations', async () => {
    const previousPushEnabled = env.PUSH_ENABLED;
    env.PUSH_ENABLED = true;
    mockDeviceFind.mockReturnValue({
      select: () => ({
        lean: async () => [
          { userId: '000000000000000000000002', token: 'valid-fcm-token' },
          { userId: '000000000000000000000002', token: 'expired-fcm-token' },
        ],
      }),
    });
    mockUserFind.mockReturnValue(queryResult([{
      _id: new Types.ObjectId('000000000000000000000002'),
      language: 'en',
    }]));
    mockSendMulticast.mockResolvedValue({
      responses: [
        { success: true },
        { success: false, error: { code: 'messaging/registration-token-not-registered' } },
      ],
    });

    try {
      const { sendPush } = await import('../services/notifications.service');
      await sendPush(['000000000000000000000002'], {
        type: 'expense_added',
        entityType: 'expense',
        entityId: '200000000000000000000001',
        params: { actor: 'Riya', amountPaise: 12500, title: 'Groceries' },
      });

      expect(mockDeviceFind).toHaveBeenCalledWith({
        userId: { $in: [new Types.ObjectId('000000000000000000000002')] },
      });
      expect(mockSendMulticast).toHaveBeenCalledWith(expect.objectContaining({
        tokens: ['valid-fcm-token', 'expired-fcm-token'],
        notification: {
          title: 'New family expense',
          body: 'Riya added 12500 for Groceries.',
        },
        android: {
          priority: 'high',
          notification: { channelId: 'default' },
        },
        data: expect.objectContaining({ entityType: 'expense' }),
      }));
      expect(mockDeleteTokens).toHaveBeenCalledWith({
        token: { $in: ['expired-fcm-token'] },
      });
    } finally {
      env.PUSH_ENABLED = previousPushEnabled;
    }
  });

  it('dedupes already-created notification rows without failing a repeated trigger', async () => {
    mockInsertMany.mockRejectedValue({ writeErrors: [{ code: 11000 }] });
    await expect(createForUsers({
      familyId: new Types.ObjectId('100000000000000000000001'),
      type: 'expense_added',
      category: 'expenses',
      dedupeKey: 'same-event',
    })).resolves.toBeUndefined();
  });

  it('respects disabled budget preferences', async () => {
    mockSettingsFind.mockReturnValue({ lean: async () => [{
      userId: new Types.ObjectId('000000000000000000000003'),
      preferences: { budget: false },
    }] });
    await createForUsers({
      familyId: new Types.ObjectId('100000000000000000000001'),
      type: 'budget_warning',
      category: 'budget',
      dedupeKey: 'budget-warning',
    });

    const [documents] = mockInsertMany.mock.calls[0];
    expect(documents.map((document: { userId: Types.ObjectId }) => String(document.userId)))
      .toEqual(['000000000000000000000001', '000000000000000000000002']);
  });

  it('creates monthly total and member threshold events with stable dedupe keys', async () => {
    const familyId = new Types.ObjectId('100000000000000000000001');
    const budgetId = new Types.ObjectId('400000000000000000000001');
    mockBudgetFindOne.mockReturnValue({
      lean: async () => ({
        _id: budgetId,
        totalBudgetPaise: 10000,
        memberLimits: [{
          userId: new Types.ObjectId('000000000000000000000002'),
          limitPaise: 4000,
        }],
      }),
    });
    mockMonthlyAnalytics.mockResolvedValue({
      totalPaise: 11000,
      byMember: [{ userId: '000000000000000000000002', totalPaise: 4500, name: 'Riya' }],
    });
    mockUserFind.mockReturnValue({
      select: () => ({
        lean: async () => [{
          _id: new Types.ObjectId('000000000000000000000002'),
          displayName: 'Riya',
        }],
      }),
    });

    await notifyBudgetThresholds(
      familyId,
      '000000000000000000000001',
      new Date('2026-04-15T12:00:00.000Z'),
    );

    const keys = mockInsertMany.mock.calls.map(([documents]) => documents[0].dedupeKey);
    expect(keys).toEqual(expect.arrayContaining([
      `budget:${budgetId}:total:2026-04:80`,
      `budget:${budgetId}:total:2026-04:100`,
      `budget:${budgetId}:member:000000000000000000000002:2026-04:80`,
      `budget:${budgetId}:member:000000000000000000000002:2026-04:100`,
    ]));
    const memberWarningCall = mockInsertMany.mock.calls.find(([documents]) =>
      documents[0].type === 'member_budget_warning',
    );
    expect(memberWarningCall?.[0].map((document: { userId: Types.ObjectId }) => String(document.userId)))
      .toEqual(['000000000000000000000002', '000000000000000000000003']);
  });
});

describe('budget preview math', () => {
  it.each([
    [7900, 79, 'ok'],
    [8000, 80, 'warning'],
    [10000, 100, 'warning'],
    [10100, 101, 'exceeded'],
  ])('calculates total and member preview at %i paise', (afterPaise, percentAfter, status) => {
    const total = calculateBudgetPreviewUsage(10000, afterPaise - 100, afterPaise);
    const member = calculateBudgetPreviewUsage(10000, afterPaise - 100, afterPaise);
    expect(total).toMatchObject({
      budgetPaise: 10000,
      spentPaise: afterPaise - 100,
      afterPaise,
      remainingAfterPaise: 10000 - afterPaise,
      percentAfter,
      status,
    });
    expect(member).toEqual(total);
  });
});
