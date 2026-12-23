import {
  NavigationContainer,
  useNavigationContainerRef,
  type NavigationState,
  type PartialState,
} from '@react-navigation/native';
import { useCallback, useState } from 'react';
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
          </NavigationContainer>
        </NotificationCountProvider>
      </AuthProvider>
    </PaperProvider>
  );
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
