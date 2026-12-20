import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ExpenseDetailScreen } from '../screens/ExpenseDetailScreen';
import { EditExpenseScreen } from '../screens/EditExpenseScreen';
import { TransactionsScreen } from '../screens/TransactionsScreen';
import { appColors } from '../theme/theme';
import type { ExpenseStackParamList } from './types';

const Stack = createNativeStackNavigator<ExpenseStackParamList>();

export function TransactionsNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: appColors.primary },
      }}
    >
      <Stack.Screen name="TransactionsList" component={TransactionsScreen} />
      <Stack.Screen name="ExpenseDetail" component={ExpenseDetailScreen} />
      <Stack.Screen name="EditExpense" component={EditExpenseScreen} />
    </Stack.Navigator>
  );
}
