import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Snackbar, Text } from 'react-native-paper';
import {
  AppCard,
  EmptyState,
  ImageViewer,
  HeroBody,
  ListRow,
  PrimaryButton,
  SlimHero,
  TextButton,
} from '../components/ui';
import { deleteExpense, getExpense } from '../services/api/expenses';
import type { Expense } from '../services/api/types';
import type { ExpenseStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, componentSizes, iconSizes, radii, spacing, typography } from '../theme/theme';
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
  const translateRef = useRef(t);
  translateRef.current = t;
  const { user, family } = useAuth();
  const [expense, setExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receiptVisible, setReceiptVisible] = useState(false);
  const [receiptUrlRefreshAttempted, setReceiptUrlRefreshAttempted] = useState(false);

  const loadExpense = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setExpense(await getExpense(route.params.expenseId));
    } catch (loadError) {
      setError(friendlyError(loadError, translateRef.current));
    } finally {
      setLoading(false);
    }
  }, [route.params.expenseId]);

  useFocusEffect(
    useCallback(() => {
      setReceiptUrlRefreshAttempted(false);
      void loadExpense();
    }, [loadExpense]),
  );

  const canEdit = Boolean(
    expense && (expense.createdBy.id === user?.id || family?.role === 'admin'),
  );

  const shareReceipt = async () => {
    if (!expense?.receipt) return;
    setBusy(true);
    setError('');
    try {
      const localFile = `${FileSystem.cacheDirectory ?? ''}expense-receipt-${expense.id}.${expense.receipt.format}`;
      const download = await FileSystem.downloadAsync(expense.receipt.url, localFile);
      if (!(await Sharing.isAvailableAsync())) {
        await Linking.openURL(expense.receipt.url);
        return;
      }
      await Sharing.shareAsync(download.uri, {
        mimeType: `image/${expense.receipt.format}`,
        dialogTitle: t('documents.share'),
      });
    } catch (shareError) {
      setError(friendlyError(shareError, translateRef.current));
    } finally {
      setBusy(false);
    }
  };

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
              setError(friendlyError(deleteError, translateRef.current));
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
    <View style={styles.screen}>
      <ScrollView style={styles.detailScroll} contentContainerStyle={styles.detailContent}>
        <SlimHero
          title={t('expenses.detailTitle')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.back')}
        />
        <HeroBody overlap={spacing.lg} style={styles.detailBody}>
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
                  size={iconSizes.large}
                  color={appColors.primary}
                />
              </View>
              <Text style={styles.amount}>{formatPaise(expense.amountPaise)}</Text>
              <Text style={styles.categoryName}>
                {getExpenseCategoryLabel(category ?? null, t)}
              </Text>
              <Text style={styles.categoryName}>
                {formatExpenseDate(expense.expenseDate, i18n.language)}
              </Text>
            </AppCard>
            <AppCard title={t('expenses.detailTitle')}>
              <ListRow
                title={t('expenses.paidBy')}
                subtitle={expense.paidBy.name}
                leading={
                  <MaterialCommunityIcons
                    name="account-outline"
                    size={iconSizes.medium}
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
                    size={iconSizes.medium}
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
                    size={iconSizes.medium}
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
                    size={iconSizes.medium}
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
                      size={iconSizes.medium}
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
                      size={iconSizes.medium}
                      color={appColors.primary}
                    />
                  }
                />
              ) : null}
            </AppCard>
            {expense.receipt ? (
              <AppCard>
                <Text style={styles.receiptTitle}>{t('expenses.receipt')}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('documents.openReceipt')}
                  onPress={() => setReceiptVisible(true)}
                  style={styles.receiptPreview}
                >
                  <Image
                    source={{ uri: expense.receipt.thumbnailUrl }}
                    style={styles.receiptImage}
                    onError={() => {
                      if (receiptUrlRefreshAttempted) return;
                      setReceiptUrlRefreshAttempted(true);
                      void loadExpense();
                    }}
                  />
                </Pressable>
              </AppCard>
            ) : null}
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
          {expense?.receipt ? (
            <ImageViewer
              visible={receiptVisible}
              uri={expense.receipt.url}
              closeLabel={t('common.close')}
              shareLabel={t('documents.share')}
              onClose={() => setReceiptVisible(false)}
              onShare={() => void shareReceipt()}
              onImageError={() => {
                if (receiptUrlRefreshAttempted) return;
                setReceiptUrlRefreshAttempted(true);
                void loadExpense();
              }}
            />
          ) : null}
        </HeroBody>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  detailScroll: { flex: 1 },
  detailContent: { flexGrow: 1, paddingBottom: spacing.xxl },
  detailBody: { gap: spacing.md },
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
  receiptTitle: { color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  receiptPreview: {
    height: componentSizes.receiptDetailHeight,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  receiptImage: { width: '100%', height: '100%', resizeMode: 'cover' },
});
