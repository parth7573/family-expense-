import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { registerNotificationDevice } from '../services/api/notifications';

export function useDeviceRegistration(): void {
  useEffect(() => {
    if (!Device.isDevice || isExpoGo()) return;
    const notifications = loadExpoNotifications();
    if (!notifications) return;
    const messaging = loadFirebaseMessaging();
    if (!messaging) return;

    let active = true;
    let unsubscribeTokenRefresh: (() => void) | undefined;

    const register = async () => {
      try {
        if (Platform.OS === 'android') {
          await notifications.setNotificationChannelAsync('default', {
            name: 'Family updates',
            importance: notifications.AndroidImportance.DEFAULT,
          });
        }

        let permission = await notifications.getPermissionsAsync();
        if (permission.status !== 'granted') {
          permission = await notifications.requestPermissionsAsync();
        }
        if (!active || permission.status !== 'granted') return;

        const token = await messaging().getToken();
        if (active) {
          await registerNotificationDevice(token, Platform.OS === 'ios' ? 'ios' : 'android');
        }
        unsubscribeTokenRefresh = messaging().onTokenRefresh((refreshedToken) => {
          if (active) {
            void registerNotificationDevice(
              refreshedToken,
              Platform.OS === 'ios' ? 'ios' : 'android',
            ).catch(() => {
              console.warn('Could not update notification device registration.');
            });
          }
        });
      } catch {
        console.warn('Could not register this device for notifications.');
      }
    };

    void register();
    return () => {
      active = false;
      unsubscribeTokenRefresh?.();
    };
  }, []);
}

type FirebaseMessaging = {
  getToken: () => Promise<string>;
  onTokenRefresh: (listener: (token: string) => void) => () => void;
};

type ExpoNotifications = {
  AndroidImportance: { DEFAULT: unknown };
  setNotificationChannelAsync: (
    channelId: string,
    channel: { name: string; importance: unknown },
  ) => Promise<void>;
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
};

function isExpoGo(): boolean {
  return (
    Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo'
  );
}

function loadExpoNotifications(): ExpoNotifications | null {
  if (isExpoGo()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as ExpoNotifications;
  } catch {
    return null;
  }
}

function loadFirebaseMessaging(): (() => FirebaseMessaging) | null {
  if (isExpoGo()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@react-native-firebase/app');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const messagingModule = require('@react-native-firebase/messaging') as
      | { default?: () => FirebaseMessaging }
      | (() => FirebaseMessaging);
    return typeof messagingModule === 'function' ? messagingModule : messagingModule.default ?? null;
  } catch {
    return null;
  }
}
