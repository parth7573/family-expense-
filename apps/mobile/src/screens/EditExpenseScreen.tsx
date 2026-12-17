import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AddExpenseForm } from './AddExpenseScreen';
import type { ExpenseStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<ExpenseStackParamList, 'EditExpense'>;

export function EditExpenseScreen({ route, navigation }: Props) {
  return (
    <AddExpenseForm
      expenseId={route.params.expenseId}
      onBack={navigation.goBack}
      onSaved={navigation.goBack}
    />
  );
}
