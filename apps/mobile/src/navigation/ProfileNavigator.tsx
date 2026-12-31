import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { FamilyDocumentsScreen } from '../screens/FamilyDocumentsScreen';
import { DocumentFormScreen } from '../screens/DocumentFormScreen';
import { DocumentDetailScreen } from '../screens/DocumentDetailScreen';
import { BudgetScreen } from '../screens/BudgetScreen';
import { NotificationCenterScreen } from '../screens/NotificationCenterScreen';
import { NotificationPreferencesScreen } from '../screens/NotificationPreferencesScreen';
import { PushDiagnosticsScreen } from '../screens/PushDiagnosticsScreen';
import type { ProfileStackParamList } from './types';

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export function ProfileNavigator() {
  return (
    <Stack.Navigator initialRouteName="ProfileHome" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ProfileHome" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="FamilyDocuments" component={FamilyDocumentsScreen} />
      <Stack.Screen name="DocumentForm" component={DocumentFormScreen} />
      <Stack.Screen name="DocumentDetail" component={DocumentDetailScreen} />
      <Stack.Screen name="Budget" component={BudgetScreen} />
      <Stack.Screen name="NotificationCenter" component={NotificationCenterScreen} />
      <Stack.Screen name="NotificationPreferences" component={NotificationPreferencesScreen} />
      <Stack.Screen name="PushDiagnostics" component={PushDiagnosticsScreen} />
    </Stack.Navigator>
  );
}
