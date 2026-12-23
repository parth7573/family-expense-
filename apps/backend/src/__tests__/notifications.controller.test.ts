import type { Request, Response } from 'express';
import {
  deleteNotification,
  listNotifications,
  markNotificationRead,
} from '../controllers/notifications.controller';
import { NotificationModel } from '../models/Notification.model';

type InvocationResult = { data?: unknown };

jest.mock('../models/Notification.model', () => ({
  NotificationModel: {
    find: jest.fn(),
    countDocuments: jest.fn(),
    findOne: jest.fn(),
    findOneAndDelete: jest.fn(),
  },
}));
jest.mock('../models/NotificationSettings.model', () => ({
  DEFAULT_NOTIFICATION_PREFERENCES: {
    expenses: true,
    members: true,
    budget: true,
    documents: true,
    reports: true,
  },
  NotificationSettingsModel: { findOne: jest.fn() },
}));
jest.mock('../models/DeviceToken.model', () => ({ DeviceTokenModel: {} }));
jest.mock('../models/AuditLog.model', () => ({ AuditLogModel: { create: jest.fn() } }));
jest.mock('../models/FamilyMember.model', () => ({ FamilyMemberModel: { findOne: jest.fn() } }));

const mockFind = NotificationModel.find as jest.Mock;
const mockCount = NotificationModel.countDocuments as jest.Mock;
const mockFindOne = NotificationModel.findOne as jest.Mock;
const mockFindOneAndDelete = NotificationModel.findOneAndDelete as jest.Mock;

describe('notification API user scoping', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lists only the authenticated user notifications in the stable mobile shape', async () => {
    const userId = '000000000000000000000001';
    const familyId = '100000000000000000000001';
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    mockFind.mockReturnValue({
      sort: () => ({
        skip: () => ({
          limit: () => ({
            lean: async () => [{
              _id: { toString: () => '200000000000000000000001' },
              type: 'expense_added',
              titleKey: 'notifications.items.expense_added.title',
              bodyKey: 'notifications.items.expense_added.body',
              params: { title: 'Food' },
              entityType: 'expense',
              entityId: { toString: () => '300000000000000000000001' },
              readAt: null,
              createdAt,
            }],
          }),
        }),
      }),
    });
    mockCount.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    const result = await invoke(listNotifications, {
      user: { _id: userId },
      familyId,
      query: { page: '1', limit: '20' },
    });

    expect(mockFind).toHaveBeenCalledWith({ userId, familyId });
    expect(result.data).toMatchObject({
      notifications: [{
        id: '200000000000000000000001',
        type: 'expense_added',
        titleKey: 'notifications.items.expense_added.title',
        bodyKey: 'notifications.items.expense_added.body',
        isRead: false,
        readAt: null,
        createdAt: createdAt.toISOString(),
      }],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
      unreadCount: 2,
    });
  });

  it('only looks up a mark-read target under the authenticated user ID', async () => {
    const userId = '000000000000000000000002';
    const familyId = '100000000000000000000002';
    const notificationId = '200000000000000000000002';
    mockFindOne.mockResolvedValue(null);
    const result = await invoke(markNotificationRead, {
      user: { _id: userId },
      familyId,
      params: { id: notificationId },
    }, true);
    expect(mockFindOne).toHaveBeenCalledWith({ _id: notificationId, userId, familyId });
    expect(result).toBeInstanceOf(Error);
    expect((result as Error).message).toContain('Notification not found.');
  });

  it('only deletes a notification owned by the authenticated user', async () => {
    const userId = '000000000000000000000003';
    const familyId = '100000000000000000000003';
    const notificationId = '200000000000000000000003';
    mockFindOneAndDelete.mockResolvedValue(null);
    const result = await invoke(deleteNotification, {
      user: { _id: userId },
      familyId,
      params: { id: notificationId },
    }, true);
    expect(mockFindOneAndDelete).toHaveBeenCalledWith({ _id: notificationId, userId, familyId });
    expect(result).toBeInstanceOf(Error);
    expect((result as Error).message).toContain('Notification not found.');
  });
});

function invoke(
  handler: (request: Request, response: Response, next: (error?: unknown) => void) => void,
  values: Record<string, unknown>,
  expectError = false,
): Promise<InvocationResult> {
  return new Promise((resolve, reject) => {
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn((body: InvocationResult) => resolve(body)),
    };
    const request = values as unknown as Request;
    handler(request, response as unknown as Response, (error) => {
      if (error && expectError) resolve(error);
      else if (error) reject(error);
    });
  });
}
