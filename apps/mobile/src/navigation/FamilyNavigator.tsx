import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { CreateFamilyScreen } from '../screens/CreateFamilyScreen';
import { FamilySetupScreen } from '../screens/FamilySetupScreen';
import { InviteCodeScreen } from '../screens/InviteCodeScreen';
import { JoinFamilyScreen } from '../screens/JoinFamilyScreen';
import type { FamilyStackParamList } from './types';

const Stack = createNativeStackNavigator<FamilyStackParamList>();

export function FamilyNavigator() {
  const { t } = useTranslation();

  return (
    <Stack.Navigator
      initialRouteName="FamilySetup"
      screenOptions={{ headerShown: true, headerTitle: t('app.name') }}
    >
      <Stack.Screen name="FamilySetup" component={FamilySetupScreen} />
      <Stack.Screen name="CreateFamily" component={CreateFamilyScreen} />
      <Stack.Screen name="JoinFamily" component={JoinFamilyScreen} />
      <Stack.Screen name="InviteCode" component={InviteCodeScreen} />
    </Stack.Navigator>
  );
}
