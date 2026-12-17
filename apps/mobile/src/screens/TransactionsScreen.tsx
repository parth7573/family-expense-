import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PAYMENT_METHODS, type PaymentMethod } from '@family-expense-manager/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Chip, IconButton, Modal, Portal, Snackbar, Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  EmptyState,
  HeaderHero,
  ListRow,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../components/ui';
import { useCategories } from '../hooks/useCategories';
import { useInfiniteExpenses } from '../hooks/useInfiniteExpenses';
import type { ExpenseStackParamList } from '../navigation/types';
import type { ExpenseFilters } from '../services/api/types';
import { useAuth } from '../store/AuthContext';
import { appColors, componentSizes, radii, shadows, spacing, typography } from '../theme/theme';
import { formatPaise, parseRupeesToPaise } from '../utils/currency';
import { formatExpenseDate, getExpenseCategoryLabel } from '../utils/expensePresentation';

type Props = NativeStackScreenProps<ExpenseStackParamList, 'Transactions'>;
type PaymentFilter = PaymentMethod | '';

interface FilterDraft {
  categoryId: string;
  memberId: string;
  paymentMethod: PaymentFilter;
  dateFrom: string;
  dateTo: string;
  minAmount: string;
  maxAmount: string;
}

const EMPTY_DRAFT: FilterDraft = {
  categoryId: '',
  memberId: '',
  paymentMethod: '',
  dateFrom: '',
  dateTo: '',
  minAmount: '',
  maxAmount: '',
};

export function TransactionsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { family } = useAuth();
  const { categories } = useCategories();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState<ExpenseFilters>({});
  const [draft, setDraft] = useState<FilterDraft>(EMPTY_DRAFT);
  const [filterVisible, setFilterVisible] = useState(false);
  const [filterError, setFilterError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const firstFocus = useRef(true);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const activeFilters = useMemo(
    () => ({ ...filters, search: debouncedSearch || undefined }),
    [debouncedSearch, filters],
  );
  const { expenses, loading, loadingMore, error, refresh, loadMore } =
    useInfiniteExpenses(activeFilters);

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  useEffect(() => {
    if (error) setErrorMessage(error);
  }, [error]);

  const openFilters = () => {
    setFilterError('');
    setDraft({
      categoryId: filters.categoryId ?? '',
      memberId: filters.memberId ?? '',
      paymentMethod: filters.paymentMethod ?? '',
      dateFrom: filters.dateFrom ?? '',
      dateTo: filters.dateTo ?? '',
      minAmount:
        filters.minAmountPaise === undefined ? '' : paiseToRupeesInput(filters.minAmountPaise),
      maxAmount:
        filters.maxAmountPaise === undefined ? '' : paiseToRupeesInput(filters.maxAmountPaise),
    });
    setFilterVisible(true);
  };

  const applyFilters = () => {
    const dateFrom = draft.dateFrom.trim();
    const dateTo = draft.dateTo.trim();
    if ((dateFrom && !isValidDateOnly(dateFrom)) || (dateTo && !isValidDateOnly(dateTo))) {
      setFilterError(t('errors.invalidDate'));
      return;
    }

    const minAmountPaise = parseFilterAmount(draft.minAmount);
    const maxAmountPaise = parseFilterAmount(draft.maxAmount);
    if (
      (draft.minAmount.trim() && minAmountPaise === null) ||
      (draft.maxAmount.trim() && maxAmountPaise === null)
    ) {
      setFilterError(t('errors.invalidAmount'));
      return;
    }
    if (
      minAmountPaise !== null &&
      minAmountPaise !== undefined &&
      maxAmountPaise !== null &&
      maxAmountPaise !== undefined &&
      minAmountPaise > maxAmountPaise
    ) {
      setFilterError(t('errors.amountRange'));
      return;
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setFilterError(t('errors.dateRange'));
      return;
    }

    setFilters({
      ...(draft.categoryId ? { categoryId: draft.categoryId } : {}),
      ...(draft.memberId ? { memberId: draft.memberId } : {}),
      ...(draft.paymentMethod ? { paymentMethod: draft.paymentMethod } : {}),
      ...(dateFrom ? { dateFrom } : {}),
      ...(dateTo ? { dateTo } : {}),
      ...(minAmountPaise !== null && minAmountPaise !== undefined ? { minAmountPaise } : {}),
      ...(maxAmountPaise !== null && maxAmountPaise !== undefined ? { maxAmountPaise } : {}),
    });
    setFilterVisible(false);
  };

  const clearFilters = () => {
    setFilters({});
    setDraft(EMPTY_DRAFT);
    setFilterError('');
    setFilterVisible(false);
  };

  const activeFilterCount = Object.keys(filters).length;
  const hasSearchOrFilters = Boolean(debouncedSearch || activeFilterCount);

  return (
    <ScreenContainer hero scroll={false}>
      <HeaderHero title={t('app.historyLabel')}>
        <View style={styles.screenContent}>
          <View style={styles.searchRow}>
            <View style={styles.searchInput}>
              <AppTextInput
                label={t('expenses.search')}
                value={search}
                onChangeText={setSearch}
                left={<TextInputIcon />}
                autoCapitalize="none"
                returnKeyType="search"
              />
            </View>
            <IconButton
              icon="tune-variant"
              size={24}
              mode="contained-tonal"
              accessibilityLabel={t('expenses.filters')}
              onPress={openFilters}
              style={styles.filterButton}
            />
          </View>

          {loading && expenses.length === 0 ? (
            <AppCard style={styles.loadingCard}>
              <View style={styles.skeletonRow} />
              <View style={styles.skeletonRow} />
              <View style={styles.skeletonRow} />
            </AppCard>
          ) : (
            <FlatList
              style={styles.expenseList}
              data={expenses}
              keyExtractor={(expense) => expense.id}
              contentContainerStyle={[
                styles.listContent,
                expenses.length === 0 && styles.emptyListContent,
              ]}
              refreshControl={
                <RefreshControl
                  refreshing={loading && expenses.length > 0}
                  onRefresh={refresh}
                  tintColor={appColors.primary}
                />
              }
              onEndReached={() => void loadMore()}
              onEndReachedThreshold={0.45}
              ListEmptyComponent={
                <EmptyState
                  title={
                    hasSearchOrFilters ? t('expenses.noResults') : t('expenses.addFirstExpense')
                  }
                />
              }
              ListFooterComponent={
                loadingMore ? (
                  <Text style={styles.loadingMore}>{t('expenses.loadMore')}</Text>
                ) : error ? (
                  <SecondaryButton label={t('common.retry')} onPress={refresh} />
                ) : undefined
              }
              renderItem={({ item }) => {
                const category = item.category;
                const tint = category ? appColors[category.colorKey] : appColors.surfaceVariant;
                const iconName = category?.iconKey ?? 'dots-horizontal-circle-outline';
                return (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => navigation.navigate('ExpenseDetail', { expenseId: item.id })}
                  >
                    <AppCard style={styles.expenseCard}>
                      <ListRow
                        title={item.title}
                        subtitle={t('expenses.paidByLine', {
                          name: item.paidBy.name,
                          date: formatExpenseDate(item.expenseDate, i18n.language),
                        })}
                        leading={
                          <View style={[styles.categoryIcon, { backgroundColor: tint }]}>
                            <MaterialCommunityIcons
                              name={iconName as keyof typeof MaterialCommunityIcons.glyphMap}
                              size={24}
                              color={appColors.primary}
                            />
                          </View>
                        }
                        right={
                          <Text style={styles.expenseAmount}>{formatPaise(item.amountPaise)}</Text>
                        }
                      />
                      <Text style={styles.categoryName}>
                        {getExpenseCategoryLabel(category, t)}
                      </Text>
                    </AppCard>
                  </Pressable>
                );
              }}
            />
          )}
          {error && expenses.length > 0 ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>

        <Portal>
          <Modal
            visible={filterVisible}
            onDismiss={() => setFilterVisible(false)}
            contentContainerStyle={styles.filterSheet}
          >
            <ScrollView
              contentContainerStyle={styles.filterContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text variant="titleLarge" style={styles.sheetTitle}>
                {t('expenses.filters')}
              </Text>
              <View style={styles.filterSection}>
                <Text variant="labelLarge" style={styles.filterLabel}>
                  {t('expenses.categoryFilter')}
                </Text>
                <View style={styles.chipWrap}>
                  <Chip
                    selected={!draft.categoryId}
                    onPress={() => setDraft((value) => ({ ...value, categoryId: '' }))}
                    style={styles.filterChip}
                    textStyle={styles.chipText}
                  >
                    {t('expenses.allCategories')}
                  </Chip>
                  {categories
                    .filter((category) => category.isActive)
                    .map((category) => (
                      <Chip
                        key={category.id}
                        selected={draft.categoryId === category.id}
                        onPress={() => setDraft((value) => ({ ...value, categoryId: category.id }))}
                        style={styles.filterChip}
                        textStyle={styles.chipText}
                      >
                        {getExpenseCategoryLabel(category, t)}
                      </Chip>
                    ))}
                </View>
              </View>
              <View style={styles.filterSection}>
                <Text variant="labelLarge" style={styles.filterLabel}>
                  {t('expenses.memberFilter')}
                </Text>
                <View style={styles.chipWrap}>
                  <Chip
                    selected={!draft.memberId}
                    onPress={() => setDraft((value) => ({ ...value, memberId: '' }))}
                    style={styles.filterChip}
                    textStyle={styles.chipText}
                  >
                    {t('expenses.allMembers')}
                  </Chip>
                  {family?.members.map((member) => (
                    <Chip
                      key={member.userId}
                      selected={draft.memberId === member.userId}
                      onPress={() => setDraft((value) => ({ ...value, memberId: member.userId }))}
                      style={styles.filterChip}
                      textStyle={styles.chipText}
                    >
                      {member.name}
                    </Chip>
                  ))}
                </View>
              </View>
              <View style={styles.filterSection}>
                <Text variant="labelLarge" style={styles.filterLabel}>
                  {t('expenses.methodFilter')}
                </Text>
                <View style={styles.chipWrap}>
                  <Chip
                    selected={!draft.paymentMethod}
                    onPress={() => setDraft((value) => ({ ...value, paymentMethod: '' }))}
                    style={styles.filterChip}
                    textStyle={styles.chipText}
                  >
                    {t('expenses.allMethods')}
                  </Chip>
                  {PAYMENT_METHODS.map((method) => (
                    <Chip
                      key={method}
                      selected={draft.paymentMethod === method}
                      onPress={() => setDraft((value) => ({ ...value, paymentMethod: method }))}
                      style={styles.filterChip}
                      textStyle={styles.chipText}
                    >
                      {t(`payment.${method}`)}
                    </Chip>
                  ))}
                </View>
              </View>
              <View style={styles.filterTwoColumns}>
                <AppTextInput
                  label={t('expenses.dateFrom')}
                  value={draft.dateFrom}
                  onChangeText={(dateFrom) => setDraft((value) => ({ ...value, dateFrom }))}
                  placeholder={t('expenses.dateFormatHint')}
                  autoCapitalize="none"
                />
                <AppTextInput
                  label={t('expenses.dateTo')}
                  value={draft.dateTo}
                  onChangeText={(dateTo) => setDraft((value) => ({ ...value, dateTo }))}
                  placeholder={t('expenses.dateFormatHint')}
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.filterTwoColumns}>
                <AppTextInput
                  label={t('expenses.minAmount')}
                  value={draft.minAmount}
                  onChangeText={(minAmount) => setDraft((value) => ({ ...value, minAmount }))}
                  keyboardType="decimal-pad"
                />
                <AppTextInput
                  label={t('expenses.maxAmount')}
                  value={draft.maxAmount}
                  onChangeText={(maxAmount) => setDraft((value) => ({ ...value, maxAmount }))}
                  keyboardType="decimal-pad"
                />
              </View>
              {filterError ? <Text style={styles.errorText}>{filterError}</Text> : null}
              <View style={styles.filterActions}>
                <SecondaryButton
                  label={t('expenses.clearFilters')}
                  onPress={clearFilters}
                  style={styles.filterAction}
                />
                <PrimaryButton
                  label={t('expenses.applyFilters')}
                  onPress={applyFilters}
                  style={styles.filterAction}
                />
              </View>
            </ScrollView>
          </Modal>
        </Portal>
        <Snackbar
          visible={Boolean(errorMessage)}
          onDismiss={() => setErrorMessage('')}
          duration={3000}
        >
          {errorMessage}
        </Snackbar>
      </HeaderHero>
    </ScreenContainer>
  );
}

function TextInputIcon() {
  return <MaterialCommunityIcons name="magnify" size={22} color={appColors.secondaryText} />;
}

function parseFilterAmount(value: string): number | null | undefined {
  if (!value.trim()) return undefined;
  return parseRupeesToPaise(value, true);
}

function paiseToRupeesInput(amountPaise: number): string {
  return `${Math.floor(amountPaise / 100)}.${(amountPaise % 100).toString().padStart(2, '0')}`;
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

const styles = StyleSheet.create({
  screenContent: { flex: 1, gap: spacing.md },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchInput: { flex: 1 },
  filterButton: {
    width: componentSizes.buttonHeight,
    height: componentSizes.buttonHeight,
    borderRadius: radii.field,
    backgroundColor: appColors.accentTint,
  },
  listContent: { gap: spacing.sm, paddingBottom: spacing.xl },
  emptyListContent: { flexGrow: 1, justifyContent: 'center' },
  expenseCard: { gap: spacing.xs, paddingVertical: spacing.sm },
  categoryIcon: {
    width: componentSizes.categoryIcon,
    height: componentSizes.categoryIcon,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  expenseAmount: { color: appColors.text, fontSize: typography.body, fontWeight: '800' },
  categoryName: {
    paddingLeft: 60,
    color: appColors.secondaryText,
    fontSize: typography.body,
  },
  expenseList: { flex: 1 },
  loadingCard: { gap: spacing.md },
  skeletonRow: {
    height: componentSizes.skeletonRow,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  loadingMore: {
    paddingVertical: spacing.lg,
    color: appColors.secondaryText,
    textAlign: 'center',
    fontSize: typography.body,
  },
  errorText: { color: appColors.danger, fontSize: typography.body },
  filterSheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    maxHeight: '90%',
    padding: spacing.xl,
    backgroundColor: appColors.surface,
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
    ...shadows.card,
  },
  filterContent: { gap: spacing.lg, paddingBottom: spacing.xl },
  sheetTitle: { color: appColors.text, fontWeight: '700' },
  filterSection: { gap: spacing.sm },
  filterLabel: { color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  filterChip: {
    minHeight: componentSizes.touchTarget,
    justifyContent: 'center',
    backgroundColor: appColors.background,
  },
  chipText: { color: appColors.text, fontSize: typography.body },
  filterTwoColumns: { flexDirection: 'row', gap: spacing.sm },
  filterActions: { flexDirection: 'row', gap: spacing.sm },
  filterAction: { flex: 1 },
});
