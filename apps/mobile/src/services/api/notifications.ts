import type { ApiResponse } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type {
  AppNotification,
  NotificationListResponse,
  NotificationPreferences,
} from './types';

export async function getNotifications(page = 1, limit = 20): Promise<NotificationListResponse> {
  const response = await apiClient.get<ApiResponse<NotificationListResponse>>('/notifications', {
    params: { page, limit },
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function getUnreadNotificationCount(): Promise<number> {
  const response = await apiClient.get<ApiResponse<{ unreadCount: number }>>(
    '/notifications/unread-count',
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.unreadCount;
}

export async function markNotificationRead(notificationId: string): Promise<AppNotification> {
  const response = await apiClient.patch<ApiResponse<{ notification: AppNotification }>>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.notification;
}

export async function markAllNotificationsRead(): Promise<void> {
  const response = await apiClient.post<ApiResponse<unknown>>('/notifications/read-all');
  if (!response.data.success) throw new Error(response.data.message);
}

export async function deleteNotification(notificationId: string): Promise<void> {
  const response = await apiClient.delete<ApiResponse<unknown>>(
    `/notifications/${encodeURIComponent(notificationId)}`,
  );
  if (!response.data.success) throw new Error(response.data.message);
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const response = await apiClient.get<ApiResponse<{ preferences: NotificationPreferences }>>(
    '/notifications/preferences',
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.preferences;
}

export async function saveNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  const response = await apiClient.put<ApiResponse<{ preferences: NotificationPreferences }>>(
    '/notifications/preferences',
    preferences,
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.preferences;
}

export async function registerNotificationDevice(
  token: string,
  platform: 'ios' | 'android',
): Promise<number> {
  const response = await apiClient.post<ApiResponse<unknown>>('/notifications/devices', {
    token,
    platform,
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.status;
}

export async function unregisterNotificationDevice(token: string): Promise<void> {
  const response = await apiClient.delete<ApiResponse<unknown>>(
    `/notifications/devices/${encodeURIComponent(token)}`,
  );
  if (!response.data.success) throw new Error(response.data.message);
}
