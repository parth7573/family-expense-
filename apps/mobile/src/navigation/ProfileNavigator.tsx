import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { FamilyDocumentsScreen } from '../screens/FamilyDocumentsScreen';
import { DocumentFormScreen } from '../screens/DocumentFormScreen';
import { DocumentDetailScreen } from '../screens/DocumentDetailScreen';
import { BudgetScreen } from '../screens/BudgetScreen';
import { AllowanceDetailScreen } from '../screens/AllowanceDetailScreen';
import { AllowancesListScreen } from '../screens/AllowancesListScreen';
import { CreateAllowanceScreen } from '../screens/CreateAllowanceScreen';
import { TopUpAllowanceScreen } from '../screens/TopUpAllowanceScreen';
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
      <Stack.Screen name="Allowances" component={AllowancesListScreen} />
      <Stack.Screen name="AllowanceDetail" component={AllowanceDetailScreen} />
      <Stack.Screen name="CreateAllowance" component={CreateAllowanceScreen} />
      <Stack.Screen name="TopUpAllowance" component={TopUpAllowanceScreen} />
    </Stack.Navigator>
  );
}
