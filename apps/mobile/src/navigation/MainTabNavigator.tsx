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
import { TransactionsNavigator } from './TransactionsNavigator';
import { ProfileNavigator } from './ProfileNavigator';
import { ReportsScreen } from '../screens/ReportsScreen';
import { appColors, appTheme, componentSizes, radii, shadows, spacing } from '../theme/theme';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
type TabOptionsProps = BottomTabScreenProps<MainTabParamList> & { theme: Theme };

export function MainTabNavigator() {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      screenOptions={({ route }: TabOptionsProps): BottomTabNavigationOptions => ({
        headerShown: false,
        tabBarActiveTintColor: appColors.primary,
        tabBarInactiveTintColor: appTheme.colors.onSurfaceVariant,
        tabBarLabelStyle: { fontSize: componentSizes.tab, fontWeight: '600' },
        tabBarItemStyle: { flex: 1, minWidth: 0 },
        tabBarStyle: {
          height: componentSizes.tabBarHeight,
          paddingBottom: spacing.sm,
          paddingTop: spacing.sm,
          backgroundColor: appColors.surface,
          borderTopColor: appColors.surfaceVariant,
          ...shadows.tabBar,
        },
        tabBarIcon: ({ focused, color }: { focused: boolean; color: string }) =>
          route.name === 'AddExpense' ? (
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: radii.pill,
                backgroundColor: appColors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: -20,
                borderWidth: 4,
                borderColor: appColors.surface,
              }}
            >
              <MaterialCommunityIcons name="plus" size={28} color={appColors.surface} />
              {focused ? <View style={styles.centerDot} /> : null}
            </View>
          ) : (
            <View
              style={{
                minWidth: 48,
                minHeight: 48,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MaterialCommunityIcons
                name={getTabIcon(route.name, focused)}
                size={23}
                color={color}
              />
              {focused ? <View style={styles.activeDot} /> : null}
            </View>
          ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarLabel: t('app.home') }} />
      <Tab.Screen
        name="TransactionsStack"
        component={TransactionsNavigator}
        options={{ tabBarLabel: t('app.historyLabel') }}
      />
      <Tab.Screen
        name="AddExpense"
        component={AddExpenseScreen}
        options={{ tabBarLabel: t('app.addLabel') }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{ tabBarLabel: t('app.reports') }}
      />
      <Tab.Screen
        name="ProfileStack"
        component={ProfileNavigator}
        options={{ tabBarLabel: t('app.profile') }}
        listeners={({ navigation }) => ({
          tabPress: (event) => {
            event.preventDefault();
            navigation.navigate('ProfileStack', { screen: 'ProfileHome' });
          },
        })}
      />
    </Tab.Navigator>
  );
}

const styles = {
  activeDot: {
    position: 'absolute' as const,
    bottom: 1,
    width: spacing.xs + 2,
    height: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: appColors.accent,
  },
  centerDot: {
    position: 'absolute' as const,
    bottom: spacing.sm,
    right: spacing.sm,
    width: spacing.xs + 2,
    height: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: appColors.accent,
  },
};

function getTabIcon(
  routeName: Exclude<keyof MainTabParamList, 'AddExpense'>,
  focused: boolean,
): keyof typeof MaterialCommunityIcons.glyphMap {
  const icons = {
    Home: focused ? 'home' : 'home-outline',
    TransactionsStack: 'format-list-bulleted',
    Reports: focused ? 'chart-box' : 'chart-box-outline',
    ProfileStack: focused ? 'account' : 'account-outline',
  } as const;

  return icons[routeName];
}
