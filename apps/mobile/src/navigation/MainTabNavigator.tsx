import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  createBottomTabNavigator,
  type BottomTabNavigationOptions,
  type BottomTabScreenProps,
} from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Theme } from '@react-navigation/native';
import { AddExpenseScreen } from '../screens/AddExpenseScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { TransactionsScreen } from '../screens/TransactionsScreen';
import { appTheme } from '../theme/theme';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
type TabOptionsProps = BottomTabScreenProps<MainTabParamList> & { theme: Theme };

export function MainTabNavigator() {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      screenOptions={({ route }: TabOptionsProps): BottomTabNavigationOptions => ({
        headerShown: false,
        tabBarActiveTintColor: appTheme.colors.primary,
        tabBarInactiveTintColor: appTheme.colors.onSurfaceVariant,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          height: 68,
          paddingBottom: 8,
          paddingTop: 6,
          backgroundColor: appTheme.colors.surface,
          borderTopColor: appTheme.colors.surfaceVariant,
        },
        tabBarIcon: ({ focused, color }: { focused: boolean; color: string }) =>
          route.name === 'AddExpense' ? (
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: appTheme.colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: -20,
                borderWidth: 4,
                borderColor: appTheme.colors.surface,
              }}
            >
              <MaterialCommunityIcons name="plus" size={28} color={appTheme.colors.onPrimary} />
            </View>
          ) : (
            <MaterialCommunityIcons
              name={getTabIcon(route.name, focused)}
              size={23}
              color={color}
            />
          ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarLabel: t('app.home') }} />
      <Tab.Screen
        name="Transactions"
        component={TransactionsScreen}
        options={{ tabBarLabel: t('app.transactions') }}
      />
      <Tab.Screen
        name="AddExpense"
        component={AddExpenseScreen}
        options={{ tabBarLabel: t('app.addExpense') }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{ tabBarLabel: t('app.reports') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: t('app.profile') }}
      />
    </Tab.Navigator>
  );
}

function getTabIcon(
  routeName: Exclude<keyof MainTabParamList, 'AddExpense'>,
  focused: boolean,
): keyof typeof MaterialCommunityIcons.glyphMap {
  const icons = {
    Home: focused ? 'home' : 'home-outline',
    Transactions: 'format-list-bulleted',
    Reports: focused ? 'chart-box' : 'chart-box-outline',
    Profile: focused ? 'account' : 'account-outline',
  } as const;

  return icons[routeName];
}
