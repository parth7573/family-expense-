import type { Request, RequestHandler } from 'express';
import { Types } from 'mongoose';
import { AuditLogModel } from '../models/AuditLog.model';
import { DeviceTokenModel } from '../models/DeviceToken.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { NotificationModel } from '../models/Notification.model';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NotificationSettingsModel,
} from '../models/NotificationSettings.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import {
  deviceTokenSchema,
  notificationPreferencesSchema,
  notificationsQuerySchema,
} from '../validators/notification.validators';

export const listNotifications: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const query = notificationsQuerySchema.parse(request.query);
  const filter: Record<string, unknown> = { userId: user._id, familyId };
  if (query.unreadOnly === 'true') filter.isRead = false;
  const [notifications, total, unreadCount] = await Promise.all([
    NotificationModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ userId: user._id, familyId, isRead: false }),
  ]);
  const totalPages = Math.ceil(total / query.limit);
  return sendSuccess(response, 'Notifications loaded.', {
    notifications: notifications.map(serializeNotification),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1 && total > 0,
    },
    unreadCount,
  });
});

export const getUnreadCount: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const unreadCount = await NotificationModel.countDocuments({
    userId: user._id,
    familyId,
    isRead: false,
  });
  return sendSuccess(response, 'Unread notifications counted.', { unreadCount });
});

export const getNotificationPreferences: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const settings = await NotificationSettingsModel.findOne({ userId: user._id }).lean();
  return sendSuccess(response, 'Notification preferences loaded.', {
    preferences: settings?.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES,
  });
});

export const updateNotificationPreferences: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const preferences = notificationPreferencesSchema.parse(request.body);
  const before = await NotificationSettingsModel.findOne({ userId: user._id });
  const settings = await NotificationSettingsModel.findOneAndUpdate(
    { userId: user._id },
    { $set: { preferences } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  if (!settings) throw new AppError('Notification preferences could not be saved.', 500);
  await writeUserAudit(request, user._id, settings._id, 'notification_preferences_updated',
    before?.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES, preferences);
  return sendSuccess(response, 'Notification preferences saved.', { preferences });
});

export const markNotificationRead: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const { id } = request.params as { id: string };
  const notification = await NotificationModel.findOne({ _id: id, userId: user._id, familyId });
  if (!notification) throw new AppError('Notification not found.', 404);
  const before = { isRead: notification.isRead, readAt: notification.readAt };
  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
    await writeAudit(notification.familyId, user._id, notification._id,
      'notification_marked_read',
      before,
      { isRead: notification.isRead, readAt: notification.readAt },
    );
  }
  return sendSuccess(response, 'Notification marked as read.', {
    notification: serializeNotification(notification),
  });
});

export const markAllNotificationsRead: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const readAt = new Date();
  const unread = await NotificationModel.find({ userId: user._id, familyId, isRead: false })
    .select('_id familyId')
    .lean();
  await NotificationModel.updateMany(
    { userId: user._id, familyId, isRead: false },
    { $set: { isRead: true, readAt } },
  );
  for (const notification of unread) {
    await writeAudit(notification.familyId, user._id, notification._id,
      'notification_marked_read', { readAt: null }, { readAt });
  }
  return sendSuccess(response, 'Notifications marked as read.', { updatedCount: unread.length });
});

export const registerDeviceToken: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const input = deviceTokenSchema.parse(request.body);
  const before = await DeviceTokenModel.findOne({ userId: user._id, token: input.token });
  const token = await DeviceTokenModel.findOneAndUpdate(
    { userId: user._id, token: input.token },
    { $set: { platform: input.platform } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  if (!token) throw new AppError('Device token could not be saved.', 500);
  await writeUserAudit(request, user._id, token._id, 'device_token_registered',
    before ? { platform: before.platform } : null, { platform: token.platform });
  return sendSuccess(response, 'Device token registered.', { deviceTokenId: token._id.toString() });
});

export const removeDeviceToken: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const { token: tokenValue } = request.params as { token: string };
  const input = deviceTokenSchema.pick({ token: true }).parse({ token: tokenValue });
  const token = await DeviceTokenModel.findOneAndDelete({ userId: user._id, token: input.token });
  if (token) {
    await writeUserAudit(request, user._id, token._id, 'device_token_removed',
      { platform: token.platform }, null);
  }
  return sendSuccess(response, 'Device token removed.', { removed: Boolean(token) });
});

export const deleteNotification: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request);
  const familyId = requireFamilyId(request);
  const { id } = request.params as { id: string };
  const notification = await NotificationModel.findOneAndDelete({
    _id: id,
    userId: user._id,
    familyId,
  });
  if (!notification) throw new AppError('Notification not found.', 404);
  await writeAudit(
    notification.familyId,
    user._id,
    notification._id,
    'notification_deleted',
    serializeNotification(notification),
    null,
  );
  return sendSuccess(response, 'Notification deleted.', { notificationId: id });
});

interface NotificationRecord {
  _id: Types.ObjectId;
  type: string;
  titleKey: string;
  bodyKey: string;
  params?: Record<string, unknown>;
  entityType?: string | null;
  entityId?: Types.ObjectId | null;
  isRead?: boolean;
  readAt?: Date | null;
  createdAt?: Date | null;
}

function serializeNotification(notification: NotificationRecord) {
  return {
    id: notification._id.toString(),
    type: notification.type,
    titleKey: notification.titleKey,
    bodyKey: notification.bodyKey,
    params: notification.params ?? {},
    entityType: notification.entityType ?? null,
    entityId: notification.entityId?.toString() ?? null,
    isRead: Boolean(notification.isRead),
    readAt: notification.readAt?.toISOString() ?? null,
    createdAt: notification.createdAt?.toISOString() ?? null,
  };
}

async function writeUserAudit(
  request: Request,
  userId: Types.ObjectId,
  entityId: Types.ObjectId,
  action: string,
  before: unknown,
  after: unknown,
): Promise<void> {
  if (request.familyId) {
    await writeAudit(request.familyId, userId, entityId, action, before, after);
    return;
  }
  const membership = await FamilyMemberModel.findOne({ userId })
    .sort({ updatedAt: -1 })
    .select('familyId')
    .lean();
  if (membership) await writeAudit(membership.familyId, userId, entityId, action, before, after);
}

async function writeAudit(
  familyId: Types.ObjectId,
  userId: Types.ObjectId,
  entityId: Types.ObjectId,
  action: string,
  before: unknown,
  after: unknown,
): Promise<void> {
  await AuditLogModel.create({
    familyId,
    userId,
    action,
    entityType: action.startsWith('device_token') ? 'DeviceToken'
      : action.startsWith('notification_preferences') ? 'NotificationSettings' : 'Notification',
    entityId,
    before,
    after,
  });
}

function requireUser(request: Request) {
  if (!request.user) throw new AppError('Please log in to continue.', 401);
  return request.user;
}

function requireFamilyId(request: Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}
