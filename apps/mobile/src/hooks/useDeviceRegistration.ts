import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import { registerNotificationDevice } from '../services/api/notifications';

export function useDeviceRegistration(): void {
  useEffect(() => {
    if (!Device.isDevice || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
      return;
    }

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
