import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, Surface } from 'react-native-paper';
import { AuthNavigator } from './AuthNavigator';
import { FamilyNavigator } from './FamilyNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { useAuth } from '../store/AuthContext';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { user, family, loading, verificationEmail } = useAuth();

  if (loading) {
    return (
      <Surface
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#F5F8F7',
        }}
      >
        <ActivityIndicator size="large" />
      </Surface>
    );
  }

  if (!user && verificationEmail) {
    return (
      <AuthNavigator initialRouteName="VerifyEmail" verificationEmail={verificationEmail} />
    );
  }

  return (
    <Stack.Navigator key={user ? (family ? 'main' : 'family-setup') : 'auth'}>
      {!user ? (
        <Stack.Screen name="Auth" component={AuthNavigator} options={{ headerShown: false }} />
      ) : family ? (
        <Stack.Screen name="Main" component={MainTabNavigator} options={{ headerShown: false }} />
      ) : (
        <Stack.Screen name="Family" component={FamilyNavigator} options={{ headerShown: false }} />
      )}
    </Stack.Navigator>
  );
}
