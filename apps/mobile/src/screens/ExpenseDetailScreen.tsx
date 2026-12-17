import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Snackbar, Text } from 'react-native-paper';
import {
  AppCard,
  EmptyState,
  HeaderHero,
  ListRow,
  PrimaryButton,
  ScreenContainer,
  TextButton,
} from '../components/ui';
import { deleteExpense, getExpense } from '../services/api/expenses';
import type { Expense } from '../services/api/types';
import type { ExpenseStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, componentSizes, radii, spacing, typography } from '../theme/theme';
import { formatPaise } from '../utils/currency';
import {
  formatExpenseDate,
  getExpenseCategoryLabel,
  getPaymentMethodLabel,
} from '../utils/expensePresentation';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<ExpenseStackParamList, 'ExpenseDetail'>;

export function ExpenseDetailScreen({ route, navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { user, family } = useAuth();
  const [expense, setExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadExpense = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setExpense(await getExpense(route.params.expenseId));
    } catch (loadError) {
      setError(friendlyError(loadError, t));
    } finally {
      setLoading(false);
    }
  }, [route.params.expenseId, t]);

  useFocusEffect(
    useCallback(() => {
      void loadExpense();
    }, [loadExpense]),
  );

  const canEdit = Boolean(
    expense && (expense.createdBy.id === user?.id || family?.role === 'admin'),
  );

  const confirmDelete = () => {
    Alert.alert(t('expenses.deleteConfirmTitle'), t('expenses.deleteConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('expenses.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusy(true);
            setError('');
            try {
              await deleteExpense(route.params.expenseId);
              navigation.goBack();
            } catch (deleteError) {
              setError(friendlyError(deleteError, t));
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  const category = expense?.category;

  return (
    <ScreenContainer hero>
      <HeaderHero
        title={t('expenses.detailTitle')}
        subtitle={expense?.title}
        onBack={navigation.goBack}
        backLabel={t('common.back')}
      >
        {loading ? (
          <AppCard>
            <View style={styles.skeletonBlock} />
            <View style={styles.skeletonBlock} />
          </AppCard>
        ) : expense ? (
          <>
            <AppCard style={styles.amountCard}>
              <View
                style={[
                  styles.categoryIcon,
                  {
                    backgroundColor: category
                      ? appColors[category.colorKey]
                      : appColors.surfaceVariant,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={
                    (category?.iconKey ??
                      'dots-horizontal-circle-outline') as keyof typeof MaterialCommunityIcons.glyphMap
                  }
                  size={28}
                  color={appColors.primary}
                />
              </View>
              <Text style={styles.amount}>{formatPaise(expense.amountPaise)}</Text>
              <Text style={styles.categoryName}>
                {getExpenseCategoryLabel(category ?? null, t)}
              </Text>
            </AppCard>
            <AppCard>
              <ListRow
                title={t('expenses.paidBy')}
                subtitle={expense.paidBy.name}
                leading={
                  <MaterialCommunityIcons
                    name="account-outline"
                    size={24}
                    color={appColors.primary}
                  />
                }
              />
              <ListRow
                title={t('expenses.addedBy')}
                subtitle={expense.createdBy.name}
                leading={
                  <MaterialCommunityIcons
                    name="account-plus-outline"
                    size={24}
                    color={appColors.primary}
                  />
                }
              />
              <ListRow
                title={t('expenses.date')}
                subtitle={formatExpenseDate(expense.expenseDate, i18n.language)}
                leading={
                  <MaterialCommunityIcons
                    name="calendar-month-outline"
                    size={24}
                    color={appColors.primary}
                  />
                }
              />
              <ListRow
                title={t('expenses.paymentMethod')}
                subtitle={getPaymentMethodLabel(expense.paymentMethod, t)}
                leading={
                  <MaterialCommunityIcons
                    name="credit-card-outline"
                    size={24}
                    color={appColors.primary}
                  />
                }
              />
              {expense.description ? (
                <ListRow
                  title={t('expenses.description')}
                  subtitle={expense.description}
                  leading={
                    <MaterialCommunityIcons
                      name="text-box-outline"
                      size={24}
                      color={appColors.primary}
                    />
                  }
                />
              ) : null}
              {expense.notes ? (
                <ListRow
                  title={t('expenses.notes')}
                  subtitle={expense.notes}
                  leading={
                    <MaterialCommunityIcons
                      name="note-text-outline"
                      size={24}
                      color={appColors.primary}
                    />
                  }
                />
              ) : null}
              {expense.receipt?.url ? (
                <ListRow
                  title={t('expenses.receipt')}
                  subtitle={expense.receipt.url}
                  leading={
                    <MaterialCommunityIcons
                      name="receipt-text-outline"
                      size={24}
                      color={appColors.primary}
                    />
                  }
                />
              ) : null}
            </AppCard>
            {canEdit ? (
              <View style={styles.actions}>
                <PrimaryButton
                  label={t('expenses.edit')}
                  icon="pencil-outline"
                  onPress={() => navigation.navigate('EditExpense', { expenseId: expense.id })}
                  disabled={busy}
                  style={styles.actionButton}
                />
                <TextButton
                  label={t('expenses.delete')}
                  icon="delete-outline"
                  onPress={confirmDelete}
                  disabled={busy}
                  textColor={appColors.danger}
                  style={styles.actionButton}
                />
              </View>
            ) : null}
          </>
        ) : (
          <EmptyState title={error || t('expenses.noResults')} />
        )}
        {error && expense ? <Text style={styles.error}>{error}</Text> : null}
        {!expense && !loading && error ? (
          <PrimaryButton label={t('common.retry')} onPress={() => void loadExpense()} />
        ) : null}
        <Snackbar visible={Boolean(error && expense)} onDismiss={() => setError('')}>
          {error}
        </Snackbar>
      </HeaderHero>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  amountCard: { alignItems: 'center', paddingVertical: spacing.xl },
  categoryIcon: {
    width: componentSizes.categoryIcon,
    height: componentSizes.categoryIcon,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  amount: { color: appColors.text, fontSize: typography.hero, fontWeight: '800' },
  categoryName: { color: appColors.secondaryText, fontSize: typography.body },
  actions: { gap: spacing.sm },
  actionButton: { width: '100%' },
  error: { color: appColors.danger, fontSize: typography.body },
  skeletonBlock: {
    height: componentSizes.buttonHeight,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
});
