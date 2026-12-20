import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BarChart, type barDataItem } from 'react-native-gifted-charts';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { TFunction } from 'i18next';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconButton, ProgressBar, Snackbar, Text } from 'react-native-paper';
import type { MainTabParamList } from '../navigation/types';
import {
  AppCard,
  Avatar,
  EmptyState,
  ExpenseRow,
  HeaderHero,
  PrimaryButton,
  ScreenContainer,
  SectionTitle,
  SkeletonPlaceholder,
} from '../components/ui';
import { useDashboard } from '../hooks/useDashboard';
import { useBudget } from '../hooks/useBudget';
import type {
  BudgetStatus,
  DashboardCategoryTotal,
  DashboardMemberTotal,
  DashboardRecentExpense,
  FamilyBudget,
} from '../services/api/types';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  componentSizes,
  dashboardLayout,
  dashboardTypeScale,
  iconSizes,
  radii,
  shadows,
  spacing,
} from '../theme/theme';
import { formatPaise, formatShortRupees } from '../utils/currency';

type Props = BottomTabScreenProps<MainTabParamList, 'Home'>;
type PastelTint = 'lavender' | 'peach' | 'mint' | 'sky' | 'butter' | 'rose';

const memberTints: PastelTint[] = ['mint', 'lavender', 'peach', 'sky', 'butter', 'rose'];

export function HomeScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<Props['navigation']>();
  const { user, family } = useAuth();
  const currentMonth = useMemo(getCurrentIstMonth, []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [chartMessage, setChartMessage] = useState('');
  const { summary, monthlyTrend, loading, error, refresh } = useDashboard(
    selectedMonth.month,
    selectedMonth.year,
  );
  const {
    data: budget,
    loading: budgetLoading,
    error: budgetError,
    refresh: refreshBudget,
  } = useBudget(currentMonth.month, currentMonth.year);
  const locale = getLocale(i18n.language);
  const refreshAll = useCallback(() => {
    refresh();
    refreshBudget();
  }, [refresh, refreshBudget]);
  const currentMonthLabel = formatMonth(selectedMonth.month, selectedMonth.year, locale);
  const canGoForward =
    selectedMonth.year < currentMonth.year ||
    (selectedMonth.year === currentMonth.year && selectedMonth.month < currentMonth.month);

  const openHistory = useCallback(
    (filter?: { categoryId?: string; memberId?: string }) => {
      navigation.navigate('TransactionsStack', {
        screen: 'TransactionsList',
        params: {
          ...filter,
          month: selectedMonth.month,
          year: selectedMonth.year,
        },
      });
    },
    [navigation, selectedMonth],
  );

  const changeMonth = (delta: -1 | 1) => {
    setSelectedMonth((value) => {
      const date = new Date(Date.UTC(value.year, value.month - 1 + delta, 1));
      return { month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
    });
  };

  const categoryRows = useMemo(() => {
    const categories = summary?.byCategory ?? [];
    if (categories.length <= 5) return categories.map((category) => ({ category }));
    const topCategories = categories.slice(0, 5).map((category) => ({ category }));
    const others: DashboardCategoryTotal = {
      categoryId: 'others',
      name: t('dashboard.others'),
      translationKey: null,
      icon: 'dots-horizontal-circle-outline',
      color: 'lavender',
      totalPaise: categories.slice(5).reduce((total, category) => total + category.totalPaise, 0),
      count: categories.slice(5).reduce((total, category) => total + category.count, 0),
      percent: categories.slice(5).reduce((total, category) => total + category.percent, 0),
    };
    return [...topCategories, { category: others }];
  }, [summary?.byCategory, t]);

  const monthlyChartData = useMemo<barDataItem[]>(
    () =>
      monthlyTrend.map((point) => ({
        value: point.totalPaise / 100,
        label: formatShortMonth(point.month, point.year, locale),
        frontColor: appColors.primary,
        onPress: () => setChartMessage(formatPaise(point.totalPaise, locale)),
      })),
    [locale, monthlyTrend],
  );

  const dailyChartData = useMemo<barDataItem[]>(
    () =>
      (summary?.dailyTotals ?? []).map((point, index) => ({
        value: point.totalPaise / 100,
        label: index % 5 === 0 ? (index + 1).toLocaleString(locale) : '',
        frontColor: appColors.primary,
        onPress: () => setChartMessage(formatPaise(point.totalPaise, locale)),
      })),
    [locale, summary?.dailyTotals],
  );

  const openRecentExpense = useCallback(
    (expense: DashboardRecentExpense) => {
      navigation.navigate('TransactionsStack', {
        screen: 'ExpenseDetail',
        params: { expenseId: expense.id },
      });
    },
    [navigation],
  );

  return (
    <ScreenContainer hero scroll={false}>
      <HeaderHero
        title={t('dashboard.greeting', { name: user?.name ?? '' })}
        subtitle={family?.family.name}
        meta={
          <View style={styles.heroMeta}>
            <Text style={styles.heroEyebrow}>{t('dashboard.thisMonth')}</Text>
            <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
              {summary ? formatPaise(summary.monthTotalPaise, locale) : '—'}
            </Text>
            {summary?.percentChange !== null &&
            summary?.percentChange !== undefined &&
            summary.monthTransactionCount > 0 ? (
              <View
                style={[
                  styles.changeChip,
                  summary.percentChange < 0 ? styles.changeDown : styles.changeUp,
                ]}
              >
                <MaterialCommunityIcons
                  name={summary.percentChange < 0 ? 'arrow-down' : 'arrow-up'}
                  size={iconSizes.small}
                  color={summary.percentChange < 0 ? appColors.success : appColors.danger}
                />
                <Text
                  style={[
                    styles.changeText,
                    summary.percentChange < 0 ? styles.changeDownText : styles.changeUpText,
                  ]}
                >
                  {t('dashboard.changeVsLastMonth', {
                    percent: Math.abs(summary.percentChange).toLocaleString(locale, {
                      maximumFractionDigits: 0,
                    }),
                  })}
                </Text>
              </View>
            ) : null}
            <View style={styles.monthSwitcher}>
              <IconButton
                icon="chevron-left"
                size={iconSizes.medium}
                accessibilityLabel={t('common.previousMonth')}
                onPress={() => changeMonth(-1)}
                style={styles.monthButton}
                iconColor={appColors.surface}
              />
              <Text style={styles.monthLabel} numberOfLines={1}>
                {currentMonthLabel}
              </Text>
              <IconButton
                icon="chevron-right"
                size={iconSizes.medium}
                accessibilityLabel={t('common.nextMonth')}
                disabled={!canGoForward}
                onPress={() => changeMonth(1)}
                style={styles.monthButton}
                iconColor={appColors.surface}
              />
            </View>
          </View>
        }
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={loading && Boolean(summary)}
              onRefresh={refreshAll}
              tintColor={appColors.primary}
            />
          }
        >
          {error ? (
            <View style={styles.errorBlock}>
              <Text style={styles.errorText}>{error}</Text>
              <PrimaryButton label={t('common.retry')} onPress={refreshAll} />
            </View>
          ) : null}

          <SectionTitle
            title={t('dashboard.quickStats')}
            titleStyle={styles.dashboardSectionTitle}
          />
          {loading && !summary ? (
            <SkeletonPlaceholder lines={2} />
          ) : summary ? (
            <View style={styles.quickStats}>
              <QuickStat
                label={t('dashboard.today')}
                value={formatPaise(summary.todayTotalPaise, locale)}
              />
              <QuickStat
                label={t('dashboard.transactionsThisMonth')}
                value={summary.monthTransactionCount.toLocaleString(locale)}
              />
              <QuickStat
                label={t('dashboard.allTimeTotal')}
                value={formatPaise(summary.totalAllTimePaise, locale)}
              />
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate('ProfileStack', { screen: 'FamilyDocuments' })
            }
            style={styles.documentsShortcut}
          >
            <MaterialCommunityIcons
              name="folder-lock-outline"
              size={iconSizes.large}
              color={appColors.primary}
            />
            <View style={styles.documentsShortcutCopy}>
              <Text style={styles.documentsShortcutTitle}>{t('documents.title')}</Text>
              <Text style={styles.documentsShortcutSubtitle} numberOfLines={2}>
                {t('documents.shortcutSubtitle')}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={iconSizes.medium}
              color={appColors.secondaryText}
            />
          </Pressable>

          {!budgetLoading && !budgetError && (budget?.budget || family?.role === 'admin') ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('ProfileStack', {
                  screen: 'Budget',
                  params: { month: currentMonth.month, year: currentMonth.year },
                })
              }
            >
              <BudgetCard
                budget={budget?.budget ?? null}
                spentPaise={budget?.spentPaise ?? 0}
                percentUsed={budget?.percentUsed ?? 0}
                status={budget?.status ?? 'ok'}
                locale={locale}
                translate={t}
              />
            </Pressable>
          ) : null}

          <SectionTitle
            title={t('dashboard.categoryWise')}
            titleStyle={styles.dashboardSectionTitle}
          />
          {loading && !summary ? (
            <SkeletonPlaceholder />
          ) : summary?.monthTransactionCount === 0 ? (
            <EmptyState
              title={t('dashboard.noExpensesMonth')}
              description={t('dashboard.noExpensesMonthHint')}
            />
          ) : summary ? (
            <AppCard style={styles.sectionCard}>
              {categoryRows.map(({ category }) => (
                <CategoryRow
                  key={category.categoryId}
                  category={category}
                  totalPaise={summary.monthTotalPaise}
                  locale={locale}
                  label={
                    category.translationKey
                      ? t(`expenseCategories.${category.translationKey}`)
                      : category.name
                  }
                  onPress={() =>
                    category.categoryId === 'others'
                      ? openHistory()
                      : openHistory({ categoryId: category.categoryId })
                  }
                />
              ))}
            </AppCard>
          ) : null}

          <SectionTitle
            title={t('dashboard.memberWise')}
            titleStyle={styles.dashboardSectionTitle}
          />
          {loading && !summary ? (
            <SkeletonPlaceholder />
          ) : summary && summary.byMember.length > 0 ? (
            <AppCard style={styles.sectionCard}>
              <Text style={styles.sectionEyebrow}>{t('dashboard.paidBy')}</Text>
              {summary.byMember.map((member, index) => (
                <MemberRow
                  key={member.userId}
                  member={member}
                  tint={memberTints[index % memberTints.length]}
                  locale={locale}
                  paidByLabel={t('dashboard.paidBy')}
                  onPress={() => openHistory({ memberId: member.userId })}
                />
              ))}
            </AppCard>
          ) : summary ? (
            <EmptyState title={t('dashboard.noExpensesMonth')} />
          ) : null}

          <SectionTitle
            title={t('dashboard.monthlyTrend')}
            titleStyle={styles.dashboardSectionTitle}
          />
          {loading && !summary ? (
            <SkeletonPlaceholder lines={3} />
          ) : (
            <AppCard style={styles.sectionCard}>
              {monthlyChartData.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <BarChart
                    data={monthlyChartData}
                    height={dashboardLayout.chartHeight}
                    barWidth={dashboardLayout.monthlyBarWidth}
                    spacing={dashboardLayout.monthlyBarSpacing}
                    noOfSections={3}
                    formatYLabel={(label) => formatShortRupees(Number(label), locale)}
                    barBorderRadius={radii.small}
                    xAxisLabelTextStyle={styles.chartLabel}
                    yAxisTextStyle={styles.chartLabel}
                    yAxisLabelWidth={componentSizes.chartAxisLabelWidth}
                  />
                </ScrollView>
              ) : (
                <SkeletonPlaceholder lines={2} />
              )}
            </AppCard>
          )}

          <SectionTitle
            title={t('dashboard.dailySpending')}
            titleStyle={styles.dashboardSectionTitle}
          />
          {loading && !summary ? (
            <SkeletonPlaceholder lines={3} />
          ) : summary ? (
            <AppCard style={styles.sectionCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <BarChart
                  data={dailyChartData}
                  barWidth={getDailyBarWidth(dailyChartData.length)}
                  width={Math.max(
                    getDailyBarWidth(dailyChartData.length) + dashboardLayout.dailyBarSpacing,
                    dailyChartData.length *
                      (getDailyBarWidth(dailyChartData.length) + dashboardLayout.dailyBarSpacing),
                  )}
                  height={dashboardLayout.chartHeight}
                  spacing={dashboardLayout.dailyBarSpacing}
                  noOfSections={3}
                  formatYLabel={(label) => formatShortRupees(Number(label), locale)}
                  barBorderRadius={radii.small}
                  xAxisLabelTextStyle={styles.chartLabel}
                  yAxisTextStyle={styles.chartLabel}
                  yAxisLabelWidth={componentSizes.chartAxisLabelWidth}
                />
              </ScrollView>
            </AppCard>
          ) : null}

          <SectionTitle
            title={t('dashboard.recentTransactions')}
            titleStyle={styles.dashboardSectionTitle}
            action={
              <Pressable
                accessibilityRole="button"
                onPress={() => openHistory()}
                style={styles.seeAllButton}
              >
                <Text style={styles.seeAllText}>{t('dashboard.seeAll')}</Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={iconSizes.medium}
                  color={appColors.primary}
                />
              </Pressable>
            }
          />
          {loading && !summary ? (
            <SkeletonPlaceholder lines={3} />
          ) : summary?.recent.length ? (
            <AppCard style={styles.recentCard}>
              {summary.recent.map((expense, index) => (
                <View key={expense.id}>
                  <ExpenseRow
                    title={expense.title}
                    subtitle={getRecentSubtitle(expense, t)}
                    amountPaise={expense.amountPaise}
                    locale={locale}
                    icon={expense.category?.icon}
                    color={expense.category?.color}
                    onPress={() => openRecentExpense(expense)}
                  />
                  {index < summary.recent.length - 1 ? <View style={styles.divider} /> : null}
                </View>
              ))}
            </AppCard>
          ) : summary ? (
            <EmptyState title={t('dashboard.noExpensesMonth')} />
          ) : null}
        </ScrollView>
        <Snackbar visible={Boolean(chartMessage)} onDismiss={() => setChartMessage('')}>
          {chartMessage}
        </Snackbar>
      </HeaderHero>
    </ScreenContainer>
  );
}

function QuickStat({ label, value }: { label: string; value: string }) {
  return (
    <AppCard style={styles.statCard}>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </AppCard>
  );
}

function BudgetCard({
  budget,
  spentPaise,
  percentUsed,
  status,
  locale,
  translate,
}: {
  budget: FamilyBudget | null;
  spentPaise: number;
  percentUsed: number;
  status: BudgetStatus;
  locale: string;
  translate: TFunction;
}) {
  const barColor =
    status === 'exceeded'
      ? appColors.danger
      : status === 'warning'
        ? appColors.warning
        : appColors.primary;
  return (
    <AppCard style={styles.budgetCard}>
      <View style={styles.budgetHeading}>
        <View style={styles.budgetIcon}>
          <MaterialCommunityIcons
            name="wallet-outline"
            size={iconSizes.medium}
            color={appColors.primary}
          />
        </View>
        <View style={styles.budgetCopy}>
          <Text style={styles.budgetTitle} numberOfLines={2}>
            {translate(budget ? 'budget.title' : 'budget.setPrompt')}
          </Text>
          {budget ? (
            <Text style={styles.budgetAmount} numberOfLines={1}>
              {formatPaise(spentPaise, locale)} / {formatPaise(budget.totalBudgetPaise, locale)}
            </Text>
          ) : null}
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={iconSizes.medium}
          color={appColors.secondaryText}
        />
      </View>
      {budget ? (
        <>
          <ProgressBar
            progress={Math.min(percentUsed / 100, 1)}
            color={barColor}
            style={styles.budgetProgress}
          />
          <Text style={[styles.budgetPercent, { color: barColor }]}>
            {translate('budget.percentUsed', { percent: percentUsed })}
          </Text>
        </>
      ) : null}
    </AppCard>
  );
}

function CategoryRow({
  category,
  totalPaise,
  locale,
  label,
  onPress,
}: {
  category: DashboardCategoryTotal;
  totalPaise: number;
  locale: string;
  label: string;
  onPress: () => void;
}) {
  const width = totalPaise > 0 ? `${Math.max(category.percent, 2)}%` : '0%';
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.categoryRow}>
      <View style={[styles.categoryIcon, { backgroundColor: appColors[category.color] }]}>
        <MaterialCommunityIcons
          name={category.icon}
          size={iconSizes.small}
          color={appColors.primary}
        />
      </View>
      <View style={styles.categoryCopy}>
        <View style={styles.categoryTextRow}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.rowAmount} numberOfLines={1}>
            {formatPaise(category.totalPaise, locale)}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressFill, { width, backgroundColor: appColors[category.color] }]}
          />
        </View>
      </View>
      <Text style={styles.percentText}>
        {category.percent.toLocaleString(locale, { maximumFractionDigits: 0 })}%
      </Text>
    </Pressable>
  );
}

function MemberRow({
  member,
  tint,
  locale,
  paidByLabel,
  onPress,
}: {
  member: DashboardMemberTotal;
  tint: PastelTint;
  locale: string;
  paidByLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.memberRow}>
      <Avatar name={member.name} imageUri={member.avatar} size="sm" tint={tint} />
      <View style={styles.memberCopy}>
        <View style={styles.categoryTextRow}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {member.name}
          </Text>
          <Text style={styles.rowAmount} numberOfLines={1}>
            {formatPaise(member.totalPaise, locale)}
          </Text>
        </View>
        <View style={styles.memberMetaRow}>
          <Text style={styles.memberCount}>
            {member.count.toLocaleString(locale)} · {paidByLabel}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${member.percent}%`, backgroundColor: appColors.primary },
              ]}
            />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function getRecentSubtitle(expense: DashboardRecentExpense, translate: TFunction): string {
  const translatedCategory = expense.category?.translationKey
    ? translate(`expenseCategories.${expense.category.translationKey}`)
    : expense.category?.name;
  const sameTitle = [expense.category?.name, translatedCategory].some(
    (name) => name?.trim().toLocaleLowerCase() === expense.title.trim().toLocaleLowerCase(),
  );
  return sameTitle || !translatedCategory
    ? translate('expenses.paidByShort', { name: expense.paidBy.name })
    : translate('expenses.paidByWithCategory', {
        name: expense.paidBy.name,
        category: translatedCategory,
      });
}

function getCurrentIstMonth(): { month: number; year: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: 'numeric',
    year: 'numeric',
  }).formatToParts(new Date());
  return {
    month: Number(parts.find((part) => part.type === 'month')?.value),
    year: Number(parts.find((part) => part.type === 'year')?.value),
  };
}

function formatMonth(month: number, year: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(Date.UTC(year, month - 1, 15)));
}

function formatShortMonth(month: number, year: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(Date.UTC(year, month - 1, 15)));
}

function getLocale(language: string): string {
  const baseLanguage = language.split('-')[0];
  if (baseLanguage === 'hi') return 'hi-IN';
  if (baseLanguage === 'gu') return 'gu-IN';
  return 'en-IN';
}

function getDailyBarWidth(count: number): number {
  return Math.max(
    dashboardLayout.dailyBarWidth,
    Math.min(
      dashboardLayout.monthlyBarWidth,
      Math.floor(280 / Math.max(count, 1)),
    ),
  );
}

const styles = StyleSheet.create({
  heroMeta: { gap: spacing.sm },
  heroEyebrow: {
    color: appColors.heroText,
    fontSize: dashboardTypeScale.body,
    fontWeight: '600',
  },
  heroAmount: {
    color: appColors.surface,
    fontSize: dashboardTypeScale.display,
    lineHeight: dashboardTypeScale.display + spacing.sm,
    fontWeight: '800',
  },
  changeChip: {
    alignSelf: 'flex-start',
    minHeight: componentSizes.touchTarget - spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  changeDown: { backgroundColor: appColors.mint },
  changeUp: { backgroundColor: appColors.rose },
  changeText: { fontSize: dashboardTypeScale.caption, fontWeight: '700' },
  changeDownText: { color: appColors.success },
  changeUpText: { color: appColors.danger },
  monthSwitcher: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  monthButton: { margin: 0 },
  monthLabel: {
    maxWidth: componentSizes.monthLabelWidth,
    color: appColors.surface,
    fontSize: dashboardTypeScale.body,
    fontWeight: '700',
    textAlign: 'center',
  },
  scroll: { flex: 1 },
  content: { gap: spacing.md, paddingBottom: spacing.xxl },
  documentsShortcut: {
    minHeight: componentSizes.touchTarget + spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.card,
    backgroundColor: appColors.surface,
    ...shadows.card,
  },
  documentsShortcutCopy: { flex: 1, gap: spacing.xs },
  documentsShortcutTitle: {
    color: appColors.text,
    fontSize: dashboardTypeScale.subtitle,
    fontWeight: '700',
  },
  documentsShortcutSubtitle: {
    color: appColors.secondaryText,
    fontSize: dashboardTypeScale.body,
  },
  budgetCard: { gap: spacing.sm },
  budgetHeading: { minHeight: componentSizes.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  budgetIcon: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: appColors.mint,
  },
  budgetCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  budgetTitle: { color: appColors.text, fontSize: dashboardTypeScale.subtitle, fontWeight: '700' },
  budgetAmount: { color: appColors.secondaryText, fontSize: dashboardTypeScale.caption },
  budgetProgress: { height: dashboardLayout.progressHeight, borderRadius: radii.pill },
  budgetPercent: { fontSize: dashboardTypeScale.caption, fontWeight: '700', textAlign: 'right' },
  dashboardSectionTitle: {
    fontSize: dashboardTypeScale.title,
    lineHeight: dashboardTypeScale.title + spacing.sm,
  },
  quickStats: { flexDirection: 'row', gap: spacing.sm },
  statCard: {
    flex: 1,
    minWidth: 0,
    minHeight: componentSizes.dashboardStatHeight,
    justifyContent: 'space-between',
    padding: spacing.md,
    ...shadows.card,
  },
  statLabel: {
    color: appColors.secondaryText,
    fontSize: dashboardTypeScale.caption,
    lineHeight: dashboardTypeScale.caption + spacing.xs,
  },
  statValue: {
    color: appColors.text,
    fontSize: dashboardTypeScale.body,
    fontWeight: '800',
  },
  sectionCard: { gap: spacing.md },
  sectionEyebrow: {
    color: appColors.secondaryText,
    fontSize: dashboardTypeScale.caption,
    fontWeight: '600',
  },
  categoryRow: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  categoryIcon: {
    width: componentSizes.dashboardCategoryIcon,
    height: componentSizes.dashboardCategoryIcon,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCopy: { flex: 1, minWidth: 0, gap: spacing.sm },
  categoryTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowTitle: {
    flex: 1,
    minWidth: 0,
    color: appColors.text,
    fontSize: dashboardTypeScale.body,
    fontWeight: '700',
  },
  rowAmount: {
    flexShrink: 0,
    color: appColors.text,
    fontSize: dashboardTypeScale.subtitle,
    fontWeight: '700',
  },
  progressTrack: {
    height: dashboardLayout.progressHeight,
    overflow: 'hidden',
    borderRadius: radii.pill,
    backgroundColor: appColors.surfaceVariant,
  },
  progressFill: { height: '100%', borderRadius: radii.pill },
  percentText: {
    width: componentSizes.dashboardPercentWidth,
    color: appColors.secondaryText,
    fontSize: dashboardTypeScale.caption,
    textAlign: 'right',
  },
  memberRow: {
    minHeight: avatarSizeForRow(),
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  memberCopy: { flex: 1, minWidth: 0, gap: spacing.sm },
  memberMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  memberCount: {
    flexShrink: 0,
    color: appColors.secondaryText,
    fontSize: dashboardTypeScale.caption,
  },
  chartLabel: {
    color: appColors.secondaryText,
    fontSize: dashboardTypeScale.caption,
  },
  seeAllButton: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  seeAllText: {
    color: appColors.primary,
    fontSize: dashboardTypeScale.body,
    fontWeight: '700',
  },
  recentCard: { gap: 0, paddingVertical: spacing.sm },
  divider: { height: componentSizes.divider, backgroundColor: appColors.surfaceVariant },
  errorBlock: { gap: spacing.md },
  errorText: {
    color: appColors.danger,
    fontSize: dashboardTypeScale.body,
  },
});

function avatarSizeForRow(): number {
  return componentSizes.dashboardMemberRowHeight;
}
