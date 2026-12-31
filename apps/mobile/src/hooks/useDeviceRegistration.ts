import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import axios from 'axios';
import { apiClient } from '../services/api/client';
import { registerNotificationDevice } from '../services/api/notifications';

export function useDeviceRegistration(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !Device.isDevice || isExpoGo()) return;
    const notifications = loadExpoNotifications();
    if (!notifications) return;

    let active = true;
    let unsubscribeFirebaseTokenRefresh: (() => void) | undefined;

    const register = async () => {
      try {
        if (Platform.OS === 'android') {
          await notifications.setNotificationChannelAsync('default', {
            name: 'Family updates',
            importance: notifications.AndroidImportance.MAX,
          });
        }

        let permission = await notifications.getPermissionsAsync();
        console.info('Notification permission:', permission.status);
        if (permission.status !== 'granted') {
          permission = await notifications.requestPermissionsAsync();
          console.info('Notification permission request:', permission.status);
        }
        if (!active || permission.status !== 'granted') {
          console.warn('Notification permission not granted.');
          return;
        }

        const expoToken = await getExpoDeviceToken(notifications);
        let token = expoToken;
        let source = 'expo-notifications';
        if (!token) {
          const messaging = loadFirebaseMessaging();
          if (messaging) {
            try {
              token = await messaging().getToken();
              source = 'react-native-firebase';
            } catch (error) {
              console.warn('[push] RNFB getToken failed:', errorMessage(error));
            }
          }
        }
        if (!token) {
          console.warn('[push] No device token available.');
          return;
        }
        console.info('[push] Token obtained from:', source);
        await registerWithRetry(token, active);
      } catch (error) {
        console.warn('Could not register this device for notifications:', error);
      }
    };

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void register();
    });
    const pushTokenSubscription = notifications.addPushTokenListener((pushToken) => {
      if (active) {
        const token = typeof pushToken === 'string' ? pushToken : pushToken.data;
        void registerWithRetry(token, active);
      }
    });
    const unsubscribePushToken = () => pushTokenSubscription.remove();
    const messaging = loadFirebaseMessaging();
    if (messaging) {
      unsubscribeFirebaseTokenRefresh = messaging().onTokenRefresh((refreshedToken) => {
        if (active) void registerWithRetry(refreshedToken, active);
      });
    }
    void register();
    return () => {
      active = false;
      subscription.remove();
      unsubscribePushToken?.();
      unsubscribeFirebaseTokenRefresh?.();
    };
  }, [enabled]);
}

type FirebaseMessaging = {
  getToken: () => Promise<string>;
  onTokenRefresh: (listener: (token: string) => void) => () => void;
};

type ExpoNotifications = {
  AndroidImportance: { DEFAULT: unknown; MAX: unknown };
  setNotificationChannelAsync: (
    channelId: string,
    channel: { name: string; importance: unknown },
  ) => Promise<void>;
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
  getDevicePushTokenAsync: () => Promise<string | { data: string }>;
  addPushTokenListener: (
    listener: (token: string | { data: string }) => void,
  ) => { remove: () => void };
};

export interface PushDiagnosticResult {
  appModule: { loaded: boolean; error?: string };
  messagingModule: { loaded: boolean; error?: string };
  expoNotificationsModule: { loaded: boolean; error?: string };
  permissionCurrent: string;
  permissionRequest: string;
  channel: { success: boolean; error?: string };
  nativeToken: { success: boolean; tokenLength?: number; tokenPrefix?: string; error?: string };
  expoToken: { success: boolean; tokenLength?: number; tokenPrefix?: string; error?: string };
  api: { attempted: boolean; status?: number; body?: unknown; error?: string };
  tokenSource?: 'expo-notifications' | 'react-native-firebase';
  rnfbError?: string;
}

let lastRegisteredToken = '';
let launchRegistrationSent = false;

export async function runPushDiagnostics(): Promise<PushDiagnosticResult> {
  const result: PushDiagnosticResult = {
    appModule: checkFirebaseAppModule(),
    messagingModule: checkFirebaseMessagingModule(),
    expoNotificationsModule: checkExpoNotificationsModule(),
    permissionCurrent: 'not checked',
    permissionRequest: 'not requested',
    channel: { success: false },
    nativeToken: { success: false },
    expoToken: { success: false },
    api: { attempted: false },
  };

  const notifications = loadExpoNotificationsForDiagnostics();
  const messaging = loadFirebaseMessagingForDiagnostics();
  let expoTokenValue = '';

  if (notifications) {
    try {
      const current = await notifications.getPermissionsAsync();
      result.permissionCurrent = current.status;
      const requested = await notifications.requestPermissionsAsync();
      result.permissionRequest = requested.status;
    } catch (error) {
      result.permissionRequest = `error: ${errorMessage(error)}`;
    }

    if (Platform.OS === 'android') {
      try {
        await notifications.setNotificationChannelAsync('default', {
          name: 'Family updates',
          importance: notifications.AndroidImportance.MAX,
        });
        result.channel = { success: true };
      } catch (error) {
        result.channel = { success: false, error: errorMessage(error) };
      }
    } else {
      result.channel = { success: true };
    }

    try {
      const token = await notifications.getDevicePushTokenAsync();
      expoTokenValue = typeof token === 'string' ? token : token.data;
      result.expoToken = tokenResult(expoTokenValue);
    } catch (error) {
      result.expoToken = { success: false, error: errorMessage(error) };
    }
  }

  let nativeToken = '';
  if (messaging) {
    try {
      nativeToken = await messaging().getToken();
      result.nativeToken = tokenResult(nativeToken);
    } catch (error) {
      result.nativeToken = { success: false, error: errorMessage(error) };
      result.rnfbError = errorMessage(error).slice(0, 300);
    }
  }

  let token = '';
  let source: 'expo-notifications' | 'react-native-firebase' | undefined;
  if (result.expoToken.success) {
    token = expoTokenValue;
    source = 'expo-notifications';
  }
  if (!token && nativeToken) {
    token = nativeToken;
    source = 'react-native-firebase';
  }
  result.tokenSource = source;

  if (token) {
    result.api.attempted = true;
    try {
      const response = await apiClient.post('/notifications/devices', {
        token,
        platform: 'android',
      });
      result.api = { attempted: true, status: response.status, body: response.data };
    } catch (error) {
      result.api = {
        attempted: true,
        status: axios.isAxiosError(error) ? error.response?.status : undefined,
        body: axios.isAxiosError(error) ? error.response?.data : undefined,
        error: errorMessage(error),
      };
    }

  }

  return result;
}

async function registerWithRetry(token: string, active: boolean): Promise<void> {
  if (!active) return;
  const shouldSend = !launchRegistrationSent || token !== lastRegisteredToken;
  if (!shouldSend) return;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const status = await registerNotificationDevice(token, 'android');
      console.info('[push] Device registration API status:', status);
      lastRegisteredToken = token;
      launchRegistrationSent = true;
      return;
    } catch (error) {
      const networkError = axios.isAxiosError(error) && !error.response;
      if (!networkError || attempt === 2) {
        console.warn('[push] Device registration failed:', errorMessage(error));
        return;
      }
      await delay(1000 * 2 ** attempt);
    }
  }
}

async function getExpoDeviceToken(notifications: ExpoNotifications): Promise<string> {
  try {
    const token = await notifications.getDevicePushTokenAsync();
    return typeof token === 'string' ? token : token.data;
  } catch (error) {
    console.warn('[push] Expo getDevicePushTokenAsync failed:', errorMessage(error));
    return '';
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function checkFirebaseAppModule(): { loaded: boolean; error?: string } {
  if (isExpoGo()) return { loaded: false, error: 'Expo Go: native module require blocked' };
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@react-native-firebase/app');
    return { loaded: true };
  } catch (error) {
    return { loaded: false, error: errorMessage(error) };
  }
}

  function checkFirebaseMessagingModule(): { loaded: boolean; error?: string } {
    if (isExpoGo()) return { loaded: false, error: 'Expo Go: native module require blocked' };
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@react-native-firebase/app');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@react-native-firebase/messaging');
      return { loaded: true };
    } catch (error) {
      return { loaded: false, error: errorMessage(error) };
    }
  }

  function checkExpoNotificationsModule(): { loaded: boolean; error?: string } {
    if (isExpoGo()) return { loaded: false, error: 'Expo Go: native module require blocked' };
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('expo-notifications');
      return { loaded: true };
    } catch (error) {
      return { loaded: false, error: errorMessage(error) };
    }
  }

  function loadExpoNotificationsForDiagnostics(): ExpoNotifications | null {
    if (isExpoGo()) return null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return require('expo-notifications') as ExpoNotifications;
    } catch (error) {
      console.warn('[push] expo-notifications load failed:', errorMessage(error));
      return null;
    }
  }

  function loadFirebaseMessagingForDiagnostics(): (() => FirebaseMessaging) | null {
    if (isExpoGo()) return null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@react-native-firebase/app');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const messagingModule = require('@react-native-firebase/messaging') as
        | { default?: () => FirebaseMessaging }
        | (() => FirebaseMessaging);
      return typeof messagingModule === 'function' ? messagingModule : messagingModule.default ?? null;
    } catch (error) {
      console.warn('[push] messaging load failed:', errorMessage(error));
      return null;
    }
  }

function tokenResult(token: string): PushDiagnosticResult['nativeToken'] {
  return {
    success: true,
    tokenLength: token.length,
    tokenPrefix: token.slice(0, 8),
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isExpoGo(): boolean {
  return (
    Constants.executionEnvironment === 'storeClient' ||
    (Constants.appOwnership === 'expo' &&
      Constants.executionEnvironment !== 'standalone')
  );
}

function loadExpoNotifications(): ExpoNotifications | null {
  if (isExpoGo()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as ExpoNotifications;
  } catch (error) {
    console.warn('Could not load expo-notifications:', error);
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
  } catch (error) {
    console.warn('Could not load @react-native-firebase/messaging:', error);
    return null;
  }
}
