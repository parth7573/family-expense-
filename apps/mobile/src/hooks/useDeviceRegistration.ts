import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { registerNotificationDevice } from '../services/api/notifications';

export function useDeviceRegistration(): void {
  useEffect(() => {
    if (
      !Device.isDevice ||
      Constants.executionEnvironment === 'storeClient' ||
      Constants.appOwnership === 'expo'
    ) {
      return;
    }
    const messaging = loadFirebaseMessaging();
    if (!messaging) return;

    let active = true;
    let unsubscribeTokenRefresh: (() => void) | undefined;

    const register = async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Family updates',
            importance: Notifications.AndroidImportance.DEFAULT,
          });
        }

        let permission = await Notifications.getPermissionsAsync();
        if (permission.status !== 'granted') {
          permission = await Notifications.requestPermissionsAsync();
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

function loadFirebaseMessaging(): (() => FirebaseMessaging) | null {
  if (
    Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo'
  ) {
    return null;
  }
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
