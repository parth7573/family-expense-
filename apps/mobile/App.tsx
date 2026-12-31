import {
  NavigationContainer,
  useNavigationContainerRef,
  type NavigationState,
  type NavigationContainerRef,
  type PartialState,
} from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import './src/i18n';
import { RootNavigator } from './src/navigation/RootNavigator';
import type { RootStackParamList } from './src/navigation/types';
import { AuthProvider } from './src/store/AuthContext';
import { NotificationCountProvider } from './src/store/NotificationCountContext';
import { appTheme } from './src/theme/theme';

export default function App() {
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [notificationScreenFocused, setNotificationScreenFocused] = useState(false);
  const updateNotificationFocus = useCallback(() => {
    const routeName = getActiveRouteName(navigationRef.getRootState());
    setNotificationScreenFocused(routeName === 'Home' || routeName === 'NotificationCenter');
  }, [navigationRef]);

  return (
    <PaperProvider theme={appTheme}>
      <AuthProvider>
        <NotificationCountProvider screenFocused={notificationScreenFocused}>
          <NavigationContainer
            ref={navigationRef}
            onReady={updateNotificationFocus}
            onStateChange={updateNotificationFocus}
          >
            <StatusBar style="dark" />
            <RootNavigator />
            <PushNotificationNavigation navigationRef={navigationRef} />
          </NavigationContainer>
        </NotificationCountProvider>
      </AuthProvider>
    </PaperProvider>
  );
}

function PushNotificationNavigation({
  navigationRef,
}: {
  navigationRef: NavigationContainerRef<RootStackParamList>;
}) {
  const notifications = loadExpoNotifications();
  const handleResponse = useCallback(
    (response: ExpoNotificationResponse) => {
      navigateFromNotificationData(
        response.notification.request.content.data,
        navigationRef,
      );
    },
    [navigationRef],
  );
  const handleFirebaseNotification = useCallback(
    (data: Record<string, string> | undefined) => {
      navigateFromNotificationData(data, navigationRef);
    },
    [navigationRef],
  );

  useEffect(() => {
    if (!notifications || isExpoGo()) return;
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    const expoSubscription = notifications.addNotificationResponseReceivedListener(handleResponse);
    const messaging = loadFirebaseMessaging();
    if (!messaging) {
      return () => expoSubscription.remove();
    }
    const unsubscribeOpened = messaging().onNotificationOpenedApp((remoteMessage) => {
      handleFirebaseNotification(remoteMessage.data);
    });
    const unsubscribeForeground = messaging().onMessage(async (remoteMessage) => {
      try {
        await notifications.scheduleNotificationAsync({
          content: {
            title: remoteMessage.notification?.title ?? 'Spendoc',
            body: remoteMessage.notification?.body ?? '',
            data: remoteMessage.data ?? {},
          },
          trigger: null,
        });
      } catch {
        console.warn('Could not display a foreground notification.');
      }
    });
    void messaging()
      .getInitialNotification()
      .then((remoteMessage) => {
        if (remoteMessage) handleFirebaseNotification(remoteMessage.data);
      });
    void notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) handleResponse(response);
    });
    return () => {
      expoSubscription.remove();
      unsubscribeOpened();
      unsubscribeForeground();
    };
  }, [handleFirebaseNotification, handleResponse, notifications]);

  return null;
}

type ExpoNotificationResponse = {
  notification: { request: { content: { data?: Record<string, unknown> } } };
};

type ExpoNotifications = {
  setNotificationHandler: (handler: { handleNotification: () => Promise<unknown> }) => void;
  addNotificationResponseReceivedListener: (
    listener: (response: ExpoNotificationResponse) => void,
  ) => { remove: () => void };
  getLastNotificationResponseAsync: () => Promise<ExpoNotificationResponse | null>;
  scheduleNotificationAsync: (request: {
    content: { title: string; body: string; data: Record<string, unknown> };
    trigger: null;
  }) => Promise<string>;
};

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
  } catch {
    return null;
  }
}

type FirebaseMessaging = {
  onNotificationOpenedApp: (listener: (message: { data?: Record<string, string> }) => void) => () => void;
  onMessage: (
    listener: (message: {
      notification?: { title?: string; body?: string };
      data?: Record<string, string>;
    }) => Promise<void> | void,
  ) => () => void;
  getInitialNotification: () => Promise<{
    notification?: { title?: string; body?: string };
    data?: Record<string, string>;
  } | null>;
};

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

function navigateFromNotificationData(
  data: Record<string, unknown> | undefined,
  navigationRef: NavigationContainerRef<RootStackParamList>,
): void {
  const entityType = typeof data?.entityType === 'string' ? data.entityType : '';
  const entityId = typeof data?.entityId === 'string' ? data.entityId : '';
  if (entityType === 'expense' && entityId) {
    navigationRef.navigate('Main', {
      screen: 'TransactionsStack',
      params: { screen: 'ExpenseDetail', params: { expenseId: entityId } },
    });
  } else if (entityType === 'document' && entityId) {
    navigationRef.navigate('Main', {
      screen: 'ProfileStack',
      params: { screen: 'DocumentDetail', params: { documentId: entityId } },
    });
  } else if (entityType === 'budget') {
    navigationRef.navigate('Main', {
      screen: 'ProfileStack',
      params: { screen: 'Budget' },
    });
  } else if (entityType === 'report') {
    navigationRef.navigate('Main', { screen: 'Reports' });
  } else if (entityType === 'member' || entityType === 'family') {
    navigationRef.navigate('Main', {
      screen: 'ProfileStack',
      params: { screen: 'ProfileHome' },
    });
  } else {
    navigationRef.navigate('Main', {
      screen: 'ProfileStack',
      params: { screen: 'NotificationCenter' },
    });
  }
}

function getActiveRouteName(
  state: NavigationState | PartialState<NavigationState> | undefined,
): string | undefined {
  if (!state) return undefined;
  const route = state.routes[state.index ?? 0];
  if (route?.state) {
    return getActiveRouteName(route.state as NavigationState | PartialState<NavigationState>);
  }
  return route?.name;
}
