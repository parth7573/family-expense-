import { PAYMENT_METHODS, type PaymentMethod } from '@family-expense-manager/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import {
  Chip as PaperChip,
  IconButton,
  Modal,
  Portal,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  Chip,
  EmptyState,
  IconCircle,
  ListRow,
  PrimaryButton,
  HeroBody,
  SlimHero,
  SecondaryButton,
} from '../components/ui';
import { useCategories } from '../hooks/useCategories';
import { useInfiniteExpenses } from '../hooks/useInfiniteExpenses';
import type { ExpenseStackParamList } from '../navigation/types';
import type { MainTabParamList } from '../navigation/types';
import type { Expense, ExpenseFilters } from '../services/api/types';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  componentSizes,
  iconSizes,
  radii,
  shadows,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise, parseRupeesToPaise } from '../utils/currency';
import { getExpenseCategoryLabel } from '../utils/expensePresentation';

type Props = NativeStackScreenProps<ExpenseStackParamList, 'TransactionsList'>;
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

export function TransactionsScreen({ navigation, route }: Props) {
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
  const lastDisplayedError = useRef('');
  const firstFocus = useRef(true);
  const { categoryId, memberId, month, year } = route.params ?? {};

  useEffect(() => {
    if (!categoryId && !memberId && (month === undefined || year === undefined)) return;
    const monthRange =
      month !== undefined && year !== undefined
        ? {
            dateFrom: `${year}-${String(month).padStart(2, '0')}-01`,
            dateTo: `${year}-${String(month).padStart(2, '0')}-${String(
              new Date(Date.UTC(year, month, 0)).getUTCDate(),
            ).padStart(2, '0')}`,
          }
        : {};
    setFilters({
      ...(categoryId ? { categoryId } : {}),
      ...(memberId ? { memberId } : {}),
      ...monthRange,
    });
    navigation.setParams({
      categoryId: undefined,
      memberId: undefined,
      month: undefined,
      year: undefined,
    });
  }, [categoryId, memberId, month, navigation, year]);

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
  const dayGroups = useMemo(
    () =>
      groupExpensesByISTDate(expenses, i18n.language, t('expenses.today'), t('expenses.yesterday')),
    [expenses, i18n.language, t],
  );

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
    if (!error) {
      lastDisplayedError.current = '';
      return;
    }
    if (error !== lastDisplayedError.current) {
      lastDisplayedError.current = error;
      setErrorMessage(error);
    }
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
  const activeFilterChips: { key: string; label: string; remove: () => void }[] = [];
  const removeFilters = (...keys: (keyof ExpenseFilters)[]) => {
    setFilters((current) => {
      const next = { ...current };
      keys.forEach((key) => delete next[key]);
      return next;
    });
  };

  if (filters.categoryId) {
    const category = categories.find((item) => item.id === filters.categoryId);
    activeFilterChips.push({
      key: 'category',
      label: `${t('expenses.categoryFilter')}: ${getExpenseCategoryLabel(category ?? null, t)}`,
      remove: () => removeFilters('categoryId'),
    });
  }
  if (filters.memberId) {
    const member = family?.members.find((item) => item.userId === filters.memberId);
    activeFilterChips.push({
      key: 'member',
      label: `${t('expenses.memberFilter')}: ${member?.name ?? ''}`,
      remove: () => removeFilters('memberId'),
    });
  }
  if (filters.paymentMethod) {
    activeFilterChips.push({
      key: 'paymentMethod',
      label: `${t('expenses.methodFilter')}: ${t(`payment.${filters.paymentMethod}`)}`,
      remove: () => removeFilters('paymentMethod'),
    });
  }
  if (filters.dateFrom || filters.dateTo) {
    activeFilterChips.push({
      key: 'dateRange',
      label: formatDateRange(filters.dateFrom, filters.dateTo, getLocale(i18n.language)),
      remove: () => removeFilters('dateFrom', 'dateTo'),
    });
  }
  if (filters.minAmountPaise !== undefined || filters.maxAmountPaise !== undefined) {
    activeFilterChips.push({
      key: 'amountRange',
      label: t('expenses.activeAmountRange', {
        min:
          filters.minAmountPaise === undefined
            ? '…'
            : formatPaise(filters.minAmountPaise, getLocale(i18n.language)),
        max:
          filters.maxAmountPaise === undefined
            ? '…'
            : formatPaise(filters.maxAmountPaise, getLocale(i18n.language)),
      }),
      remove: () => removeFilters('minAmountPaise', 'maxAmountPaise'),
    });
  }

  return (
    <View style={styles.screen}>
      <SlimHero
        title={t('app.historyLabel')}
        onBack={() => navigation.goBack()}
        backAccessibilityLabel={t('common.back')}
      />
      <HeroBody overlap={spacing.lg}>
        <View style={styles.screenContent}>
          <View style={styles.searchRow}>
            <View style={styles.searchInput}>
              <AppTextInput
                accessibilityLabel={t('expenses.search')}
                value={search}
                onChangeText={setSearch}
                placeholder={t('expenses.search')}
                left={<TextInput.Icon icon="magnify" />}
                autoCapitalize="none"
                returnKeyType="search"
                style={styles.searchField}
                contentStyle={styles.searchInputContent}
              />
            </View>
            <View style={styles.filterButtonWrap}>
              <IconButton
                icon="tune-variant"
                size={componentSizes.historySearchHeight / 2}
                mode="contained-tonal"
                accessibilityLabel={t('expenses.filters')}
                onPress={openFilters}
                style={styles.filterButton}
              />
              {activeFilterChips.length > 0 ? (
                <View style={styles.filterCountBadge}>
                  <Text style={styles.filterCountText}>{activeFilterChips.length}</Text>
                </View>
              ) : null}
            </View>
          </View>
          {activeFilterChips.length ? (
            <ScrollView
              horizontal
              style={styles.activeFilterScroll}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.activeFilterChips}
            >
              {activeFilterChips.map((filter) => (
                <Chip
                  key={filter.key}
                  label={filter.label}
                  compact
                  onRemove={filter.remove}
                  removeAccessibilityLabel={t('common.remove')}
                  style={styles.activeFilterChip}
                />
              ))}
            </ScrollView>
          ) : null}

          {loading && expenses.length === 0 ? (
            <ExpenseListSkeleton />
          ) : (
            <FlatList
              style={styles.expenseList}
              data={dayGroups}
              keyExtractor={(group) => group.key}
              contentContainerStyle={[
                styles.listContent,
                dayGroups.length === 0 && styles.emptyListContent,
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
                error ? (
                  <View style={styles.emptyStateActions}>
                    <EmptyState title={error} />
                    <SecondaryButton label={t('common.retry')} onPress={refresh} />
                  </View>
                ) : hasSearchOrFilters ? (
                  <EmptyState title={t('expenses.noResults')} />
                ) : (
                  <View style={styles.emptyStateActions}>
                    <EmptyState title={t('expenses.addFirstExpense')} />
                    <PrimaryButton
                      label={t('expenses.addTitle')}
                      onPress={() =>
                        navigation
                          .getParent<BottomTabNavigationProp<MainTabParamList>>()
                          ?.navigate('AddExpense')
                      }
                    />
                  </View>
                )
              }
              ListFooterComponent={
                loadingMore ? (
                  <ExpenseListSkeleton rows={2} />
                ) : error ? (
                  <SecondaryButton label={t('common.retry')} onPress={refresh} />
                ) : undefined
              }
              renderItem={({ item: group }) => {
                return (
                  <View style={styles.dayGroup}>
                    <AppCard style={styles.dayCard}>
                      <View style={styles.dayHeader}>
                        <Text style={styles.dayTitle} numberOfLines={1}>
                          {group.label}
                        </Text>
                        <Text style={styles.dayTotal} numberOfLines={1}>
                          {formatPaise(group.totalPaise, getLocale(i18n.language))}
                        </Text>
                      </View>
                      {group.expenses.map((expense, index) => {
                        const category = expense.category;
                        return (
                          <View key={expense.id}>
                            <View style={styles.expenseListRow}>
                              <ListRow
                                title={expense.title}
                                subtitle={t('expenses.paidByShort', { name: expense.paidBy.name })}
                                leading={
                                  <IconCircle
                                    icon={category?.iconKey ?? 'dots-horizontal-circle-outline'}
                                    size={componentSizes.historyCategoryCircle}
                                    iconSize={iconSizes.small}
                                    backgroundColor={
                                      category
                                        ? appColors[category.colorKey]
                                        : appColors.surfaceVariant
                                    }
                                  />
                                }
                                right={
                                  <Text style={styles.expenseAmount} numberOfLines={1}>
                                    {formatPaise(expense.amountPaise, getLocale(i18n.language))}
                                  </Text>
                                }
                                onPress={() =>
                                  navigation.navigate('ExpenseDetail', { expenseId: expense.id })
                                }
                              />
                            </View>
                            {index < group.expenses.length - 1 ? (
                              <View style={styles.rowDivider} />
                            ) : null}
                          </View>
                        );
                      })}
                    </AppCard>
                  </View>
                );
              }}
            />
          )}
          {error && expenses.length > 0 ? <Text style={styles.errorText}>{error}</Text> : null}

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
                  <PaperChip
                    selected={!draft.categoryId}
                    onPress={() => setDraft((value) => ({ ...value, categoryId: '' }))}
                    style={styles.filterChip}
                    textStyle={styles.chipText}
                  >
                    {t('expenses.allCategories')}
                  </PaperChip>
                  {categories
                    .filter((category) => category.isActive)
                    .map((category) => (
                      <PaperChip
                        key={category.id}
                        selected={draft.categoryId === category.id}
                        onPress={() => setDraft((value) => ({ ...value, categoryId: category.id }))}
                        style={styles.filterChip}
                        textStyle={styles.chipText}
                      >
                        {getExpenseCategoryLabel(category, t)}
                      </PaperChip>
                    ))}
                </View>
              </View>
              <View style={styles.filterSection}>
                <Text variant="labelLarge" style={styles.filterLabel}>
                  {t('expenses.memberFilter')}
                </Text>
                <View style={styles.chipWrap}>
                  <PaperChip
                    selected={!draft.memberId}
                    onPress={() => setDraft((value) => ({ ...value, memberId: '' }))}
                    style={styles.filterChip}
                    textStyle={styles.chipText}
                  >
                    {t('expenses.allMembers')}
                  </PaperChip>
                  {family?.members.map((member) => (
                    <PaperChip
                      key={member.userId}
                      selected={draft.memberId === member.userId}
                      onPress={() => setDraft((value) => ({ ...value, memberId: member.userId }))}
                      style={styles.filterChip}
                      textStyle={styles.chipText}
                    >
                      {member.name}
                    </PaperChip>
                  ))}
                </View>
              </View>
              <View style={styles.filterSection}>
                <Text variant="labelLarge" style={styles.filterLabel}>
                  {t('expenses.methodFilter')}
                </Text>
                <View style={styles.chipWrap}>
                  <PaperChip
                    selected={!draft.paymentMethod}
                    onPress={() => setDraft((value) => ({ ...value, paymentMethod: '' }))}
                    style={styles.filterChip}
                    textStyle={styles.chipText}
                  >
                    {t('expenses.allMethods')}
                  </PaperChip>
                  {PAYMENT_METHODS.map((method) => (
                    <PaperChip
                      key={method}
                      selected={draft.paymentMethod === method}
                      onPress={() => setDraft((value) => ({ ...value, paymentMethod: method }))}
                      style={styles.filterChip}
                      textStyle={styles.chipText}
                    >
                      {t(`payment.${method}`)}
                    </PaperChip>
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
        </View>
      </HeroBody>
    </View>
  );
}

interface ExpenseDayGroup {
  key: string;
  label: string;
  totalPaise: number;
  expenses: Expense[];
}

function groupExpensesByISTDate(
  expenses: Expense[],
  language: string,
  todayLabel: string,
  yesterdayLabel: string,
): ExpenseDayGroup[] {
  const todayKey = getISTDateKey(new Date());
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const groups = new Map<string, ExpenseDayGroup>();
  const locale = getLocale(language);

  expenses.forEach((expense) => {
    const key = getISTDateKey(new Date(expense.expenseDate));
    let group = groups.get(key);
    if (!group) {
      const date = new Date(`${key}T12:00:00Z`);
      group = {
        key,
        label:
          key === todayKey
            ? todayLabel
            : key === yesterdayKey
              ? yesterdayLabel
              : new Intl.DateTimeFormat(locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  timeZone: 'Asia/Kolkata',
                }).format(date),
        totalPaise: 0,
        expenses: [],
      };
      groups.set(key, group);
    }
    group.totalPaise += expense.amountPaise;
    group.expenses.push(expense);
  });

  return Array.from(groups.values());
}

function getISTDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function shiftDateKey(dateKey: string, offsetDays: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return [
    date.getUTCFullYear(),
    (date.getUTCMonth() + 1).toString().padStart(2, '0'),
    date.getUTCDate().toString().padStart(2, '0'),
  ].join('-');
}

function getLocale(language: string): string {
  if (language === 'hi') return 'hi-IN';
  if (language === 'gu') return 'gu-IN';
  return 'en-IN';
}

function formatDateRange(from: string | undefined, to: string | undefined, locale: string): string {
  const formatDate = (value: string | undefined) => {
    if (!value) return '…';
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(`${value}T12:00:00Z`));
  };
  return `${formatDate(from)} - ${formatDate(to)}`;
}

function ExpenseListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <View style={styles.skeletonGroup}>
      <View style={styles.skeletonHeader}>
        <View style={styles.skeletonDayTitle} />
        <View style={styles.skeletonDayTotal} />
      </View>
      <AppCard style={styles.dayCard}>
        {Array.from({ length: rows }, (_, index) => (
          <View key={index}>
            <View style={styles.expenseRow}>
              <View style={styles.skeletonCircle} />
              <View style={styles.skeletonCopy}>
                <View style={styles.skeletonTitle} />
                <View style={styles.skeletonSubtitle} />
              </View>
              <View style={styles.skeletonAmount} />
            </View>
            {index < rows - 1 ? <View style={styles.rowDivider} /> : null}
          </View>
        ))}
      </AppCard>
    </View>
  );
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
  screen: { flex: 1, backgroundColor: appColors.background },
  screenContent: {
    flex: 1,
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  activeFilterScroll: {
    height: componentSizes.historySearchHeight - spacing.sm,
    flexGrow: 0,
    flexShrink: 0,
  },
  activeFilterChips: {
    height: componentSizes.historySearchHeight - spacing.sm,
    alignItems: 'center',
    gap: spacing.sm,
  },
  activeFilterChip: {
    height: componentSizes.historySearchHeight - spacing.md,
    minHeight: componentSizes.historySearchHeight - spacing.md,
    backgroundColor: appColors.surfaceVariant,
  },
  searchInput: { flex: 1 },
  searchField: { height: componentSizes.historySearchHeight },
  searchInputContent: { textAlign: 'left' },
  filterButton: {
    width: componentSizes.historySearchHeight,
    height: componentSizes.historySearchHeight,
    margin: 0,
    borderRadius: radii.field,
    backgroundColor: appColors.accentTint,
  },
  listContent: { gap: spacing.lg, paddingBottom: spacing.xl },
  emptyListContent: { flexGrow: 0 },
  dayGroup: { gap: spacing.sm },
  dayHeader: {
    minHeight: componentSizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  dayTitle: { flex: 1, minWidth: 0, color: appColors.text, fontSize: typography.subtitle, fontWeight: '700' },
  dayTotal: { flexShrink: 1, color: appColors.secondaryText, fontSize: typography.caption },
  dayCard: { gap: 0, padding: 0, overflow: 'hidden' },
  expenseListRow: { paddingHorizontal: spacing.lg },
  expenseAmount: { color: appColors.text, fontSize: typography.historyAmount, fontWeight: '800' },
  filterButtonWrap: { position: 'relative' },
  filterCountBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    minWidth: spacing.lg,
    height: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: appColors.danger,
  },
  filterCountText: { color: appColors.surface, fontSize: typography.caption, fontWeight: '700' },
  emptyStateActions: { gap: spacing.lg },
  expenseRow: {
    height: componentSizes.historyRowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowDivider: {
    height: componentSizes.divider,
    marginHorizontal: spacing.lg,
    backgroundColor: appColors.surfaceVariant,
  },
  expenseList: { flexGrow: 1, flexShrink: 1 },
  skeletonGroup: { gap: spacing.sm },
  skeletonHeader: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skeletonDayTitle: {
    width: '38%',
    height: spacing.lg,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  skeletonDayTotal: {
    width: '24%',
    height: spacing.md,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  skeletonCircle: {
    width: componentSizes.historyCategoryCircle,
    height: componentSizes.historyCategoryCircle,
    borderRadius: radii.pill,
    backgroundColor: appColors.surfaceVariant,
  },
  skeletonCopy: { flex: 1, gap: spacing.sm },
  skeletonTitle: {
    width: '72%',
    height: spacing.md,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  skeletonSubtitle: {
    width: '52%',
    height: spacing.sm,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  skeletonAmount: {
    width: spacing.xxl * 2,
    height: spacing.md,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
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
