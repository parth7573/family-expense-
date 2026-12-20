import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BarChart, type barDataItem } from 'react-native-gifted-charts';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { TFunction } from 'i18next';
import * as Sharing from 'expo-sharing';
import { useCallback, useMemo, useState } from 'react';
import {
  Dimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  IconButton,
  ProgressBar,
  SegmentedButtons,
  Snackbar,
  Text,
} from 'react-native-paper';
import {
  AppCard,
  Avatar,
  EmptyState,
  HeaderHero,
  PrimaryButton,
  ScreenContainer,
  SectionTitle,
  SkeletonPlaceholder,
} from '../components/ui';
import type { MainTabParamList } from '../navigation/types';
import { useReports, type ReportMode } from '../hooks/useReports';
import type {
  BudgetStatus,
  MonthlyReport,
  ReportCategoryTotal,
  ReportMemberTotal,
  YearlyReport,
} from '../services/api/types';
import { downloadMonthlyExport } from '../services/api/reports';
import {
  appColors,
  componentSizes,
  dashboardLayout,
  dashboardTypeScale,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise, formatShortRupees } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';

type Props = BottomTabScreenProps<MainTabParamList, 'Reports'>;

export function ReportsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const currentMonth = useMemo(getCurrentIstMonth, []);
  const [selectedPeriod, setSelectedPeriod] = useState(currentMonth);
  const [mode, setMode] = useState<ReportMode>('monthly');
  const [chartMessage, setChartMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [exporting, setExporting] = useState(false);
  const { monthly, yearly, loading, error, refresh } = useReports(
    selectedPeriod.month,
    selectedPeriod.year,
    mode,
  );
  const locale = getLocale(i18n.language);
  const canGoBack =
    selectedPeriod.year > 2000 ||
    (mode === 'monthly' && selectedPeriod.year === 2000 && selectedPeriod.month > 1);
  const canGoForward =
    selectedPeriod.year < currentMonth.year ||
    (selectedPeriod.year === currentMonth.year && selectedPeriod.month < currentMonth.month);
  const periodLabel =
    mode === 'monthly'
      ? formatMonth(selectedPeriod.month, selectedPeriod.year, locale)
      : selectedPeriod.year.toLocaleString(locale);
  const visibleTotal =
    mode === 'monthly'
      ? monthly?.totalPaise ?? null
      : yearly
        ? yearly.months.reduce((sum, item) => sum + item.totalPaise, 0)
        : null;

  const changePeriod = (delta: -1 | 1) => {
    setSelectedPeriod((current) => {
      if (mode === 'yearly') {
        return { ...current, year: current.year + delta };
      }
      const next = new Date(Date.UTC(current.year, current.month - 1 + delta, 1));
      return { month: next.getUTCMonth() + 1, year: next.getUTCFullYear() };
    });
  };

  const openBudget = useCallback(() => {
    navigation.navigate('ProfileStack', {
      screen: 'Budget',
      params: { month: selectedPeriod.month, year: selectedPeriod.year },
    });
  }, [navigation, selectedPeriod]);

  const exportReport = async (format: 'pdf' | 'csv') => {
    setExporting(true);
    setActionError('');
    try {
      const uri = await downloadMonthlyExport(
        format,
        selectedPeriod.month,
        selectedPeriod.year,
      );
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error(t('reports.sharingUnavailable'));
      }
      await Sharing.shareAsync(uri, {
        mimeType: format === 'pdf' ? 'application/pdf' : 'text/csv',
        dialogTitle: t(format === 'pdf' ? 'reports.downloadPdf' : 'reports.exportCsv'),
      });
    } catch (exportError) {
      setActionError(friendlyError(exportError, t));
    } finally {
      setExporting(false);
    }
  };

  const monthlyBars = useMemo<barDataItem[]>(
    () =>
      (monthly?.dailyTotals ?? []).map((day, index) => ({
        value: day.totalPaise / 100,
        label: index % 5 === 0 ? (index + 1).toLocaleString(locale) : '',
        frontColor: appColors.primary,
        onPress: () => setChartMessage(formatPaise(day.totalPaise, locale)),
      })),
    [locale, monthly?.dailyTotals],
  );
  const yearlyBars = useMemo<barDataItem[]>(
    () =>
      (yearly?.months ?? []).map((item) => ({
        value: item.totalPaise / 100,
        label: formatShortMonth(item.month, locale, yearly?.year ?? selectedPeriod.year),
        frontColor: appColors.primary,
        onPress: () => setChartMessage(formatPaise(item.totalPaise, locale)),
      })),
    [locale, selectedPeriod.year, yearly?.months, yearly?.year],
  );
  const dailyBarWidth = getBarWidth(monthlyBars.length);
  const yearlyBarWidth = getBarWidth(yearlyBars.length);

  return (
    <ScreenContainer hero scroll={false}>
      <HeaderHero
        title={t('reports.title')}
        subtitle={periodLabel}
        meta={
          <View style={styles.heroMeta}>
            <Text style={styles.heroEyebrow}>{t('reports.totalSpent')}</Text>
            <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
              {visibleTotal === null ? '—' : formatPaise(visibleTotal, locale)}
            </Text>
            {mode === 'monthly' && monthly?.comparison.percentChange !== null &&
            monthly?.comparison.percentChange !== undefined ? (
              <Text
                style={[
                  styles.heroChange,
                  monthly.comparison.percentChange <= 0 ? styles.changeDown : styles.changeUp,
                ]}
              >
                {t('reports.changeVsPrevious', {
                  percent: monthly.comparison.percentChange.toLocaleString(locale),
                })}
              </Text>
            ) : null}
            <View style={styles.periodSwitcher}>
              <IconButton
                icon="chevron-left"
                accessibilityLabel={t(mode === 'yearly' ? 'reports.previousYear' : 'common.previousMonth')}
                disabled={!canGoBack}
                onPress={() => changePeriod(-1)}
                iconColor={appColors.surface}
                style={styles.periodButton}
              />
              <Text style={styles.periodLabel} numberOfLines={2}>
                {periodLabel}
              </Text>
              <IconButton
                icon="chevron-right"
                accessibilityLabel={t(mode === 'yearly' ? 'reports.nextYear' : 'common.nextMonth')}
                disabled={!canGoForward}
                onPress={() => changePeriod(1)}
                iconColor={appColors.surface}
                style={styles.periodButton}
              />
            </View>
          </View>
        }
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={loading && Boolean(mode === 'monthly' ? monthly : yearly)}
              onRefresh={refresh}
              tintColor={appColors.primary}
            />
          }
        >
          <SegmentedButtons
            value={mode}
            onValueChange={(value) => setMode(value as ReportMode)}
            buttons={[
              { value: 'monthly', label: t('reports.monthly') },
              { value: 'yearly', label: t('reports.yearly') },
            ]}
            style={styles.segmented}
          />
          {error ? (
            <AppCard style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
              <PrimaryButton label={t('common.retry')} onPress={refresh} />
            </AppCard>
          ) : null}
          {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

          {loading && !(mode === 'monthly' ? monthly : yearly) ? (
            <SkeletonPlaceholder lines={8} />
          ) : mode === 'monthly' && monthly ? (
            <MonthlySections
              report={monthly}
              bars={monthlyBars}
              barWidth={dailyBarWidth}
              locale={locale}
              translate={t}
              onOpenBudget={openBudget}
              onExport={exportReport}
              exporting={exporting}
            />
          ) : mode === 'yearly' && yearly ? (
            <YearlySections
              report={yearly}
              bars={yearlyBars}
              barWidth={yearlyBarWidth}
              locale={locale}
              translate={t}
            />
          ) : null}
        </ScrollView>
        <Snackbar visible={Boolean(chartMessage)} onDismiss={() => setChartMessage('')}>
          {chartMessage}
        </Snackbar>
      </HeaderHero>
    </ScreenContainer>
  );
}

function MonthlySections({
  report,
  bars,
  barWidth,
  locale,
  translate,
  onOpenBudget,
  onExport,
  exporting,
}: {
  report: MonthlyReport;
  bars: barDataItem[];
  barWidth: number;
  locale: string;
  translate: TFunction;
  onOpenBudget: () => void;
  onExport: (format: 'pdf' | 'csv') => Promise<void>;
  exporting: boolean;
}) {
  const isEmpty = report.totalPaise === 0;
  const highestAmount = report.highestExpense
    ? formatPaise(report.highestExpense.amountPaise, locale)
    : translate('reports.noHighestExpense');
  const budgetStatus = report.budgetUtilization?.status ?? 'ok';
  return (
    <>
      {isEmpty ? (
        <EmptyState
          title={translate('reports.emptyTitle')}
          description={translate('reports.emptyDescription')}
        />
      ) : null}

      {report.budgetUtilization ? (
        <>
          <SectionTitle title={translate('budget.title')} />
          <Pressable accessibilityRole="button" onPress={onOpenBudget}>
            <AppCard style={styles.budgetCard}>
              <View style={styles.rowSpread}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {translate('budget.spent')}: {formatPaise(report.budgetUtilization.spentPaise, locale)}
                </Text>
                <Text style={styles.percentText}>
                  {translate('budget.percentUsed', { percent: report.budgetUtilization.percentUsed })}
                </Text>
              </View>
              <ProgressBar
                progress={Math.min(report.budgetUtilization.percentUsed / 100, 1)}
                color={getStatusColor(budgetStatus)}
                style={styles.progress}
              />
              <Text style={styles.mutedText}>
                {translate('budget.remaining')}: {formatPaise(report.budgetUtilization.remainingPaise, locale)}
              </Text>
            </AppCard>
          </Pressable>
        </>
      ) : (
        <AppCard style={styles.budgetEmptyCard}>
          <Text style={styles.cardTitle}>{translate('budget.noBudgetInReport')}</Text>
          <PrimaryButton label={translate('budget.manage')} onPress={onOpenBudget} />
        </AppCard>
      )}

      <SectionTitle title={translate('reports.summary')} />
      <View style={styles.statsGrid}>
        <StatCard label={translate('reports.transactions')} value={report.transactionCount.toLocaleString(locale)} />
        <StatCard label={translate('reports.averagePerDay')} value={formatPaise(report.averageDailyPaise, locale)} />
        <StatCard
          label={translate('reports.topCategory')}
          value={report.highestCategory ? categoryLabel(report.highestCategory, translate) : translate('reports.none')}
        />
        <StatCard label={translate('reports.highestExpense')} value={highestAmount} />
      </View>

      <SectionTitle title={translate('reports.categoryBreakdown')} />
      {report.byCategory.length ? (
        <AppCard style={styles.rowsCard}>
          {report.byCategory.map((category) => (
            <CategoryReportRow key={category.categoryId} category={category} locale={locale} translate={translate} />
          ))}
        </AppCard>
      ) : (
        <EmptyState title={translate('reports.noCategories')} />
      )}

      <SectionTitle title={translate('reports.memberBreakdown')} />
      {report.byMember.length ? (
        <AppCard style={styles.rowsCard}>
          <Text style={styles.sectionEyebrow}>{translate('dashboard.paidBy')}</Text>
          {report.byMember.map((member) => (
            <MemberReportRow key={member.userId} member={member} locale={locale} translate={translate} />
          ))}
        </AppCard>
      ) : (
        <EmptyState title={translate('reports.noMembers')} />
      )}

      <SectionTitle title={translate('reports.dailySpending')} />
      <AppCard style={styles.chartCard}>
        {bars.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <BarChart
              data={bars}
              width={Math.max(
                Dimensions.get('window').width - spacing.xxl * 2,
                bars.length * (barWidth + dashboardLayout.dailyBarSpacing),
              )}
              height={dashboardLayout.chartHeight}
              barWidth={barWidth}
              spacing={dashboardLayout.dailyBarSpacing}
              noOfSections={3}
              barBorderRadius={radii.small}
              formatYLabel={(label) => formatShortRupees(Number(label), locale)}
              xAxisLabelTextStyle={styles.chartLabel}
              yAxisTextStyle={styles.chartLabel}
              yAxisLabelWidth={componentSizes.chartAxisLabelWidth}
            />
          </ScrollView>
        ) : (
          <SkeletonPlaceholder lines={2} />
        )}
      </AppCard>

      <SectionTitle title={translate('reports.previousComparison')} />
      <AppCard style={styles.comparisonCard}>
        <Text style={styles.cardTitle}>
          {translate('reports.previousTotal')}: {formatPaise(report.comparison.previousTotalPaise, locale)}
        </Text>
        <Text style={styles.comparisonValue}>
          {report.comparison.percentChange === null
            ? translate('reports.noPreviousData')
            : translate('reports.changeVsPrevious', {
                percent: report.comparison.percentChange.toLocaleString(locale),
              })}
        </Text>
        {report.comparison.categories.slice(0, 5).map((change) => (
          <View key={change.categoryId} style={styles.rowSpread}>
            <Text style={styles.mutedText} numberOfLines={2}>{change.category}</Text>
            <Text style={styles.mutedText}>
              {change.percentChange === null ? '—' : `${change.percentChange > 0 ? '+' : ''}${change.percentChange}%`}
            </Text>
          </View>
        ))}
      </AppCard>

      <SectionTitle title={translate('reports.insightsTitle')} />
      {report.insights.length ? (
        report.insights.map((insight, index) => (
          <AppCard key={`${insight.key}-${index}`} style={styles.insightCard}>
            <MaterialCommunityIcons
              name="lightbulb-on-outline"
              size={iconSizes.medium}
              color={appColors.primary}
            />
            <Text style={styles.insightText} numberOfLines={3}>
              {translate(`reports.insights.${insight.key}`, insight.params)}
            </Text>
          </AppCard>
        ))
      ) : (
        <EmptyState title={translate('reports.noInsights')} />
      )}

      <SectionTitle title={translate('reports.exportTitle')} />
      <View style={styles.exportButtons}>
        <PrimaryButton
          label={translate('reports.downloadPdf')}
          icon="file-pdf-box"
          loading={exporting}
          disabled={exporting}
          onPress={() => void onExport('pdf')}
        />
        <PrimaryButton
          label={translate('reports.share')}
          icon="share-variant"
          loading={exporting}
          disabled={exporting}
          onPress={() => void onExport('pdf')}
        />
        <PrimaryButton
          label={translate('reports.exportCsv')}
          icon="file-delimited-outline"
          loading={exporting}
          disabled={exporting}
          onPress={() => void onExport('csv')}
        />
      </View>
    </>
  );
}

function YearlySections({
  report,
  bars,
  barWidth,
  locale,
  translate,
}: {
  report: YearlyReport;
  bars: barDataItem[];
  barWidth: number;
  locale: string;
  translate: TFunction;
}) {
  const hasExpenses = report.months.some((month) => month.totalPaise > 0);
  return (
    <>
      {!hasExpenses ? (
        <EmptyState title={translate('reports.yearEmptyTitle')} description={translate('reports.yearEmptyDescription')} />
      ) : null}
      <SectionTitle title={translate('reports.monthlyTotals')} />
      <AppCard style={styles.chartCard}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <BarChart
            data={bars}
            width={Math.max(
              Dimensions.get('window').width - spacing.xxl * 2,
              bars.length * (barWidth + dashboardLayout.monthlyBarSpacing),
            )}
            height={dashboardLayout.chartHeight}
            barWidth={barWidth}
            spacing={dashboardLayout.monthlyBarSpacing}
            noOfSections={3}
            barBorderRadius={radii.small}
            formatYLabel={(label) => formatShortRupees(Number(label), locale)}
            xAxisLabelTextStyle={styles.chartLabel}
            yAxisTextStyle={styles.chartLabel}
            yAxisLabelWidth={componentSizes.chartAxisLabelWidth}
          />
        </ScrollView>
      </AppCard>
      <View style={styles.extremeRow}>
        <AppCard style={styles.extremeCard}>
          <Text style={styles.mutedText}>{translate('reports.bestMonth')}</Text>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {report.bestMonth
              ? `${formatMonth(report.bestMonth.month, report.year, locale)} · ${formatPaise(report.bestMonth.totalPaise, locale)}`
              : translate('reports.none')}
          </Text>
        </AppCard>
        <AppCard style={styles.extremeCard}>
          <Text style={styles.mutedText}>{translate('reports.lowestMonth')}</Text>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {report.worstMonth
              ? `${formatMonth(report.worstMonth.month, report.year, locale)} · ${formatPaise(report.worstMonth.totalPaise, locale)}`
              : translate('reports.none')}
          </Text>
        </AppCard>
      </View>
      <SectionTitle title={translate('reports.categoryBreakdown')} />
      {report.byCategory.length ? (
        <AppCard style={styles.rowsCard}>
          {report.byCategory.map((category) => (
            <CategoryReportRow key={category.categoryId} category={category} locale={locale} translate={translate} />
          ))}
        </AppCard>
      ) : (
        <EmptyState title={translate('reports.noCategories')} />
      )}
      <SectionTitle title={translate('reports.memberBreakdown')} />
      {report.byMember.length ? (
        <AppCard style={styles.rowsCard}>
          <Text style={styles.sectionEyebrow}>{translate('dashboard.paidBy')}</Text>
          {report.byMember.map((member) => (
            <MemberReportRow key={member.userId} member={member} locale={locale} translate={translate} />
          ))}
        </AppCard>
      ) : (
        <EmptyState title={translate('reports.noMembers')} />
      )}
    </>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <AppCard style={styles.statCard}>
      <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={2} adjustsFontSizeToFit>{value}</Text>
    </AppCard>
  );
}

function CategoryReportRow({
  category,
  locale,
  translate,
}: {
  category: ReportCategoryTotal;
  locale: string;
  translate: TFunction;
}) {
  return (
    <View style={styles.categoryRow}>
      <View style={[styles.categoryIcon, { backgroundColor: appColors[category.color] }]}>
        <MaterialCommunityIcons name={category.icon} size={iconSizes.small} color={appColors.primary} />
      </View>
      <View style={styles.categoryCopy}>
        <Text style={styles.categoryName} numberOfLines={2}>
          {categoryLabel(category, translate)}
        </Text>
        <Text style={styles.mutedText}>
          {formatPaise(category.totalPaise, locale)} · {category.percent ?? 0}%
        </Text>
      </View>
    </View>
  );
}

function MemberReportRow({
  member,
  locale,
  translate,
}: {
  member: ReportMemberTotal;
  locale: string;
  translate: TFunction;
}) {
  return (
    <View style={styles.memberRow}>
      <Avatar name={member.name} imageUri={member.avatar} size="sm" tint="mint" />
      <View style={styles.memberCopy}>
        <Text style={styles.memberName} numberOfLines={2}>{member.name}</Text>
        <Text style={styles.mutedText} numberOfLines={2}>
          {formatPaise(member.totalPaise, locale)} · {translate('reports.transactionCount', { count: member.count })}
        </Text>
      </View>
    </View>
  );
}

function categoryLabel(
  category: ReportCategoryTotal,
  translate: TFunction,
): string {
  return category.translationKey
    ? translate(`expenseCategories.${category.translationKey}`)
    : category.name;
}

function getStatusColor(status: BudgetStatus): string {
  if (status === 'exceeded') return appColors.danger;
  if (status === 'warning') return appColors.warning;
  return appColors.primary;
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

function formatShortMonth(month: number, locale: string, year: number): string {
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

function getBarWidth(count: number): number {
  const availableWidth = Dimensions.get('window').width - spacing.xxl * 2;
  return Math.max(
    dashboardLayout.dailyBarWidth,
    Math.min(
      dashboardLayout.monthlyBarWidth,
      Math.floor(availableWidth / Math.max(count, 1) - dashboardLayout.dailyBarSpacing),
    ),
  );
}

const styles = StyleSheet.create({
  heroMeta: { gap: spacing.sm },
  heroEyebrow: { color: appColors.heroText, fontSize: dashboardTypeScale.body, fontWeight: '600' },
  heroAmount: {
    color: appColors.surface,
    fontSize: dashboardTypeScale.display,
    lineHeight: dashboardTypeScale.display + spacing.sm,
    fontWeight: '800',
  },
  heroChange: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    fontSize: dashboardTypeScale.caption,
    fontWeight: '700',
  },
  changeDown: { color: appColors.success, backgroundColor: appColors.mint },
  changeUp: { color: appColors.danger, backgroundColor: appColors.rose },
  periodSwitcher: { minHeight: componentSizes.touchTarget, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs },
  periodButton: { margin: 0 },
  periodLabel: { maxWidth: componentSizes.monthLabelWidth, color: appColors.surface, fontSize: dashboardTypeScale.body, fontWeight: '700', textAlign: 'center' },
  scroll: { flex: 1 },
  content: { gap: spacing.md, paddingBottom: spacing.xxl },
  segmented: { minHeight: componentSizes.touchTarget },
  errorCard: { gap: spacing.md },
  errorText: { color: appColors.danger, fontSize: typography.body },
  budgetCard: { gap: spacing.sm },
  budgetEmptyCard: { gap: spacing.md },
  rowSpread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { flex: 1, color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  percentText: { color: appColors.primary, fontSize: typography.caption, fontWeight: '700' },
  progress: { height: dashboardLayout.progressHeight, borderRadius: radii.pill },
  mutedText: { color: appColors.secondaryText, fontSize: typography.caption },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statCard: { width: '47%', minHeight: componentSizes.dashboardStatHeight, justifyContent: 'space-between', gap: spacing.sm },
  statLabel: { color: appColors.secondaryText, fontSize: dashboardTypeScale.caption },
  statValue: { color: appColors.text, fontSize: dashboardTypeScale.body, fontWeight: '700' },
  rowsCard: { gap: spacing.md },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: componentSizes.touchTarget },
  categoryIcon: { width: componentSizes.dashboardCategoryIcon, height: componentSizes.dashboardCategoryIcon, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  categoryCopy: { flex: 1, gap: spacing.xs },
  categoryName: { flex: 1, color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  memberRow: { minHeight: componentSizes.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  memberCopy: { flex: 1, gap: spacing.xs },
  memberName: { color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  sectionEyebrow: { color: appColors.primary, fontSize: typography.caption, fontWeight: '700' },
  chartCard: { paddingHorizontal: spacing.sm, overflow: 'hidden' },
  chartLabel: { color: appColors.secondaryText, fontSize: typography.caption },
  comparisonCard: { gap: spacing.md },
  comparisonValue: { color: appColors.primary, fontSize: typography.title, fontWeight: '700' },
  insightCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  insightText: { flex: 1, color: appColors.text, fontSize: typography.body },
  exportButtons: { gap: spacing.sm },
  extremeRow: { flexDirection: 'row', gap: spacing.sm },
  extremeCard: { flex: 1, gap: spacing.sm, minWidth: 0 },
});
