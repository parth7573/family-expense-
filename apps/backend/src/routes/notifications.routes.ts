import { Router } from 'express';
import {
  getNotificationPreferences,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerDeviceToken,
  removeDeviceToken,
  deleteNotification,
  updateNotificationPreferences,
} from '../controllers/notifications.controller';
import { authMiddleware, requireFamilyMember } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  emptyBodySchema,
  emptyParamsSchema,
  emptyQuerySchema,
} from '../validators/auth.validators';
import {
  deviceTokenSchema,
  deviceTokenParamsSchema,
  notificationIdParamsSchema,
  notificationPreferencesSchema,
  notificationsQuerySchema,
} from '../validators/notification.validators';

export const notificationsRouter = Router();
notificationsRouter.use(...authMiddleware, requireFamilyMember);

notificationsRouter.get(
  '/',
  validate({ params: emptyParamsSchema, query: notificationsQuerySchema }),
  listNotifications,
);
notificationsRouter.get(
  '/unread-count',
  validate({ params: emptyParamsSchema, query: emptyQuerySchema }),
  getUnreadCount,
);
notificationsRouter.get(
  '/preferences',
  validate({ params: emptyParamsSchema, query: emptyQuerySchema }),
  getNotificationPreferences,
);
notificationsRouter.put(
  '/preferences',
  validate({
    params: emptyParamsSchema,
    query: emptyQuerySchema,
    body: notificationPreferencesSchema,
  }),
  updateNotificationPreferences,
);
notificationsRouter.post(
  '/read-all',
  validate({ params: emptyParamsSchema, query: emptyQuerySchema, body: emptyBodySchema }),
  markAllNotificationsRead,
);
notificationsRouter.patch(
  '/:id/read',
  validate({
    params: notificationIdParamsSchema,
    query: emptyQuerySchema,
    body: emptyBodySchema,
  }),
  markNotificationRead,
);
notificationsRouter.post(
  '/devices',
  validate({ params: emptyParamsSchema, query: emptyQuerySchema, body: deviceTokenSchema }),
  registerDeviceToken,
);
notificationsRouter.delete(
  '/devices/:token',
  validate({
    params: deviceTokenParamsSchema,
    query: emptyQuerySchema,
    body: emptyBodySchema,
  }),
  removeDeviceToken,
);
notificationsRouter.delete(
  '/:id',
  validate({
    params: notificationIdParamsSchema,
    query: emptyQuerySchema,
    body: emptyBodySchema,
  }),
  deleteNotification,
);
