import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BarChart, type barDataItem } from 'react-native-gifted-charts';
import { getReportWeekDateRange } from '@family-expense-manager/shared';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { TFunction } from 'i18next';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native-paper';
import {
  AmountText,
  AppCard,
  Avatar,
  CollapsibleHero,
  EmptyState,
  HeroHeader,
  IconCircle,
  PrimaryButton,
  ProgressBar,
  QuickStatsCard,
  SegmentedControl,
  SkeletonPlaceholder,
  TrendChip,
} from '../components/ui';
import type { MainTabParamList } from '../navigation/types';
import { useReports, type ReportMode } from '../hooks/useReports';
import { getMonthlyTrend } from '../services/api/dashboard';
import type {
  BudgetStatus,
  MonthlyReport,
  MonthlyTrendPoint,
  ReportCategoryTotal,
  ReportMemberTotal,
  YearlyReport,
} from '../services/api/types';
import { downloadMonthlyExport } from '../services/api/reports';
import {
  appColors,
  componentSizes,
  dashboardLayout,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise, formatShortRupees } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';

type Props = BottomTabScreenProps<MainTabParamList, 'Reports'>;
type ChartRange = '1W' | '1M' | '6M' | '1Y';

interface ChartPoint {
  id: string;
  amountPaise: number;
  label: string;
}

export function ReportsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const reportToday = useMemo(() => new Date(), []);
  const today = useMemo(() => getCurrentIstDate(reportToday), [reportToday]);
  const currentMonth = useMemo(() => ({ month: today.month, year: today.year }), [today]);
  const [selectedPeriod, setSelectedPeriod] = useState(currentMonth);
  const [mode, setMode] = useState<ReportMode>('monthly');
  const [range, setRange] = useState<ChartRange>('1M');
  const [monthlyTrend, setMonthlyTrend] = useState<MonthlyTrendPoint[]>([]);
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState('');
  const [trendRevision, setTrendRevision] = useState(0);
  const [selectedChartId, setSelectedChartId] = useState('');
  const [chartTooltip, setChartTooltip] = useState('');
  const [actionError, setActionError] = useState('');
  const [exporting, setExporting] = useState(false);
  const weekDateRange = useMemo(
    () => getReportWeekDateRange(selectedPeriod.year, selectedPeriod.month, reportToday),
    [reportToday, selectedPeriod.month, selectedPeriod.year],
  );
  const includePreviousMonthDailyTotals =
    range === '1W' &&
    weekDateRange.startDate.slice(0, 7) !==
      `${selectedPeriod.year}-${String(selectedPeriod.month).padStart(2, '0')}`;
  const { monthly, previousMonthDailyTotals, yearly, loading, error, refresh } = useReports(
    selectedPeriod.month,
    selectedPeriod.year,
    mode,
    includePreviousMonthDailyTotals,
  );
  const locale = getLocale(i18n.language);
  const periodLabel =
    mode === 'monthly'
      ? formatMonth(selectedPeriod.month, selectedPeriod.year, locale)
      : selectedPeriod.year.toLocaleString(locale);
  const canGoBack =
    selectedPeriod.year > 2000 ||
    (mode === 'monthly' && selectedPeriod.year === 2000 && selectedPeriod.month > 1);
  const canGoForward =
    selectedPeriod.year < currentMonth.year ||
    (selectedPeriod.year === currentMonth.year && selectedPeriod.month < currentMonth.month);

  useEffect(() => {
    if (mode !== 'monthly' || (range !== '6M' && range !== '1Y')) return;
    let active = true;
    setTrendLoading(true);
    setTrendError('');
    void getMonthlyTrend(
      range === '6M' ? 6 : 12,
      selectedPeriod.month,
      selectedPeriod.year,
    )
      .then((points) => {
        if (active) setMonthlyTrend(points);
      })
      .catch((loadError: unknown) => {
        if (active) setTrendError(friendlyError(loadError, translateRef.current));
      })
      .finally(() => {
        if (active) setTrendLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, range, selectedPeriod.month, selectedPeriod.year, trendRevision]);

  const refreshAll = useCallback(() => {
    refresh();
    if (mode === 'monthly' && (range === '6M' || range === '1Y')) {
      setTrendRevision((revision) => revision + 1);
    }
  }, [mode, range, refresh]);

  const changePeriod = (delta: -1 | 1) => {
    setSelectedChartId('');
    setChartTooltip('');
    setSelectedPeriod((current) => {
      if (mode === 'yearly') return { ...current, year: current.year + delta };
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

  const chartPoints = useMemo<ChartPoint[]>(() => {
    if (mode === 'yearly') {
      return (yearly?.months ?? []).map((item) => ({
        id: `${yearly?.year ?? selectedPeriod.year}-${item.month}`,
        amountPaise: item.totalPaise,
        label: formatShortMonth(item.month, locale, yearly?.year ?? selectedPeriod.year),
      }));
    }
    if (range === '6M' || range === '1Y') {
      return monthlyTrend.map((point) => ({
        id: `${point.year}-${point.month}`,
        amountPaise: point.totalPaise,
        label: formatShortMonth(point.month, locale, point.year),
      }));
    }
    const dailyTotals = [
      ...(includePreviousMonthDailyTotals ? previousMonthDailyTotals : []),
      ...(monthly?.dailyTotals ?? []),
    ];
    const visibleDays =
      range === '1W'
        ? dailyTotals.filter(
            (point) =>
              point.date >= weekDateRange.startDate && point.date <= weekDateRange.endDate,
          )
        : dailyTotals;
    return visibleDays.map((point) => ({
      id: point.date,
      amountPaise: point.totalPaise,
      label: Number(point.date.slice(-2)).toLocaleString(locale),
    }));
  }, [
    locale,
    mode,
    monthly?.dailyTotals,
    monthlyTrend,
    includePreviousMonthDailyTotals,
    previousMonthDailyTotals,
    range,
    selectedPeriod.year,
    weekDateRange.endDate,
    weekDateRange.startDate,
    yearly?.months,
    yearly?.year,
  ]);
  const highestPointIndex = chartPoints.reduce(
    (highest, point, index) =>
      point.amountPaise > (chartPoints[highest]?.amountPaise ?? -1) ? index : highest,
    -1,
  );
  const selectedPointIndex = chartPoints.findIndex((point) => point.id === selectedChartId);
  const emphasizedPointIndex = selectedPointIndex >= 0 ? selectedPointIndex : highestPointIndex;
  const barWidth =
    mode === 'yearly' || range === '6M' || range === '1Y'
      ? dashboardLayout.monthlyBarWidth
      : range === '1W'
        ? 18
        : 12;
  const chartData = useMemo<barDataItem[]>(
    () =>
      chartPoints.map((point, index) => ({
        value: point.amountPaise / 100,
        label: point.label,
        frontColor: index === emphasizedPointIndex ? appColors.accent : appColors.chartBar,
        onPress: () => {
          setSelectedChartId(point.id);
          setChartTooltip(formatPaise(point.amountPaise, locale));
        },
      })),
    [chartPoints, emphasizedPointIndex, locale],
  );
  const monthlyTotal = monthly?.totalPaise ?? 0;
  const yearlyTotal =
    yearly?.months.reduce((total, item) => total + item.totalPaise, 0) ?? 0;
  const visibleTotal = mode === 'monthly' ? monthlyTotal : yearlyTotal;
  const chartIsLoading =
    loading ||
    (mode === 'monthly' && (range === '6M' || range === '1Y') && trendLoading);

  return (
    <CollapsibleHero
      miniTitle={t('reports.title')}
      miniAmount={periodLabel}
      refreshing={loading && Boolean(mode === 'monthly' ? monthly : yearly)}
      onRefresh={refreshAll}
      hero={
        <HeroHeader
        compact
        title={t('reports.title')}
        subtitle={periodLabel}
        rightAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('app.profile')}
            onPress={() =>
              navigation.navigate('ProfileStack', { screen: 'ProfileHome' })
            }
            style={styles.profileAction}
          >
            <MaterialCommunityIcons
              name="account-circle-outline"
              size={iconSizes.medium}
              color={appColors.surface}
            />
          </Pressable>
        }
      >
        <View style={styles.periodSwitcher}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(mode === 'yearly' ? 'reports.previousYear' : 'common.previousMonth')}
            disabled={!canGoBack}
            onPress={() => changePeriod(-1)}
            style={[styles.periodButton, !canGoBack && styles.disabledButton]}
          >
            <MaterialCommunityIcons
              name="chevron-left"
              size={iconSizes.medium}
              color={appColors.surface}
            />
          </Pressable>
          <Text style={styles.periodLabel} numberOfLines={2}>
            {periodLabel}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(mode === 'yearly' ? 'reports.nextYear' : 'common.nextMonth')}
            disabled={!canGoForward}
            onPress={() => changePeriod(1)}
            style={[styles.periodButton, !canGoForward && styles.disabledButton]}
          >
            <MaterialCommunityIcons
              name="chevron-right"
              size={iconSizes.medium}
              color={appColors.surface}
            />
          </Pressable>
        </View>
        <View style={styles.heroSegmented}>
          <SegmentedControl<ReportMode>
            value={mode}
            onChange={(value) => {
              setMode(value);
              setSelectedChartId('');
              setChartTooltip('');
            }}
            options={[
              { value: 'monthly', label: t('reports.monthly') },
              { value: 'yearly', label: t('reports.yearly') },
            ]}
          />
        </View>
      </HeroHeader>
      }
    >

        {error ? (
          <AppCard>
            <Text style={styles.errorText}>{error}</Text>
            <PrimaryButton label={t('common.retry')} onPress={refreshAll} />
          </AppCard>
        ) : null}
        {trendError ? (
          <AppCard>
            <Text style={styles.errorText}>{trendError}</Text>
            <PrimaryButton label={t('common.retry')} onPress={refreshAll} />
          </AppCard>
        ) : null}

        {mode === 'monthly' ? (
          monthly ? (
            <MonthlyReportSections
              report={monthly}
              totalPaise={visibleTotal}
              chartData={chartData}
              chartPoints={chartPoints}
              chartIsLoading={chartIsLoading}
              chartTooltip={chartTooltip}
              range={range}
              onChangeRange={(value) => {
                setRange(value);
                setSelectedChartId('');
                setChartTooltip('');
              }}
              barWidth={barWidth}
              locale={locale}
              translate={t}
              onOpenBudget={openBudget}
              onExport={exportReport}
              exporting={exporting}
              actionError={actionError}
              onClearActionError={() => setActionError('')}
            />
          ) : loading ? (
            <LoadingCards />
          ) : (
            <AppCard>
              <EmptyState
                title={t('reports.emptyTitle')}
                description={t('reports.emptyDescription')}
              />
            </AppCard>
          )
        ) : yearly ? (
          <YearlyReportSections
            report={yearly}
            totalPaise={visibleTotal}
            chartData={chartData}
            chartPoints={chartPoints}
            chartIsLoading={chartIsLoading}
            chartTooltip={chartTooltip}
            barWidth={barWidth}
            locale={locale}
            translate={t}
          />
        ) : loading ? (
          <LoadingCards />
        ) : (
          <AppCard>
            <EmptyState
              title={t('reports.yearEmptyTitle')}
              description={t('reports.yearEmptyDescription')}
            />
          </AppCard>
        )}
    </CollapsibleHero>
  );
}

function MonthlyReportSections({
  report,
  totalPaise,
  chartData,
  chartPoints,
  chartIsLoading,
  chartTooltip,
  range,
  onChangeRange,
  barWidth,
  locale,
  translate,
  onOpenBudget,
  onExport,
  exporting,
  actionError,
  onClearActionError,
}: {
  report: MonthlyReport;
  totalPaise: number;
  chartData: barDataItem[];
  chartPoints: ChartPoint[];
  chartIsLoading: boolean;
  chartTooltip: string;
  range: ChartRange;
  onChangeRange: (range: ChartRange) => void;
  barWidth: number;
  locale: string;
  translate: TFunction;
  onOpenBudget: () => void;
  onExport: (format: 'pdf' | 'csv') => Promise<void>;
  exporting: boolean;
  actionError: string;
  onClearActionError: () => void;
}) {
  const rangeOptions = [
    { value: '1W' as const, label: translate('reports.rangeWeek') },
    { value: '1M' as const, label: translate('reports.rangeMonth') },
    { value: '6M' as const, label: translate('reports.rangeSixMonths') },
    { value: '1Y' as const, label: translate('reports.rangeYear') },
  ];
  const budget = report.budgetUtilization;
  const budgetColor = getStatusColor(budget?.status ?? 'ok');
  const highestExpense = report.highestExpense;
  const topCategory = report.highestCategory;

  return (
    <>
      <AppCard title={translate('reports.overview')}>
        <View style={styles.overviewTop}>
          <View style={styles.overviewTotal}>
            <Text style={styles.mutedText}>{translate('reports.totalSpent')}</Text>
            <AmountText amountPaise={totalPaise} locale={locale} size="large" />
          </View>
          {report.comparison.percentChange !== null ? (
            <TrendChip
              percentChange={report.comparison.percentChange}
              label={translate('reports.changeVsPrevious', {
                percent: Math.abs(report.comparison.percentChange).toLocaleString(locale),
              })}
            />
          ) : null}
        </View>
        <SegmentedControl<ChartRange>
          value={range}
          options={rangeOptions}
          onChange={onChangeRange}
        />
        {chartTooltip ? (
          <View style={styles.tooltip}>
            <Text style={styles.tooltipLabel}>{translate('reports.selectedChartValue')}</Text>
            <Text style={styles.tooltipValue} numberOfLines={1}>
              {chartTooltip}
            </Text>
          </View>
        ) : null}
        {chartIsLoading ? (
          <SkeletonPlaceholder lines={3} />
        ) : chartPoints.some((point) => point.amountPaise > 0) ? (
          <ChartView
            data={chartData}
            pointCount={chartPoints.length}
            barWidth={barWidth}
            locale={locale}
          />
        ) : (
          <EmptyState title={translate('reports.noExpensesInPeriod')} />
        )}
      </AppCard>

      {budget ? (
        <Pressable accessibilityRole="button" onPress={onOpenBudget}>
          <AppCard title={translate('budget.title')}>
            <View style={styles.rowSpread}>
              <Text style={styles.mutedText} numberOfLines={2}>
                {translate('budget.spent')}: {formatPaise(budget.spentPaise, locale)}
              </Text>
              <Text style={[styles.budgetPercent, { color: budgetColor }]}>
                {translate('budget.percentUsed', { percent: budget.percentUsed })}
              </Text>
            </View>
            <ProgressBar
              progress={budget.totalBudgetPaise > 0 ? budget.spentPaise / budget.totalBudgetPaise : 1}
              color={budgetColor}
            />
            <Text style={styles.mutedText}>
              {translate('budget.remaining')}: {formatPaise(budget.remainingPaise, locale)}
            </Text>
            {budget.memberUsage.length ? (
              <View style={styles.memberBudgetList}>
                <Text style={styles.memberBudgetHeading}>{translate('budget.memberLimits')}</Text>
                {budget.memberUsage.map((member) => (
                  <View key={member.userId} style={styles.memberBudgetRow}>
                    <Avatar name={member.name} imageUri={member.avatar} size="sm" />
                    <View style={styles.memberBudgetCopy}>
                      <View style={styles.rowSpread}>
                        <Text style={styles.memberBudgetName} numberOfLines={1}>{member.name}</Text>
                        <Text style={styles.mutedText} numberOfLines={1}>
                          {formatPaise(member.spentPaise, locale)}
                          {member.limitPaise !== null
                            ? ` / ${formatPaise(member.limitPaise, locale)}`
                            : ` · ${translate('budget.noLimit')}`}
                        </Text>
                      </View>
                      {member.limitPaise !== null && member.limitPaise > 0 ? (
                        <ProgressBar
                          progress={Math.min(member.percentUsed / 100, 1)}
                          color={getStatusColor(member.status)}
                        />
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </AppCard>
        </Pressable>
      ) : (
        <AppCard title={translate('budget.title')}>
          <Text style={styles.mutedText}>{translate('budget.noBudgetInReport')}</Text>
          <PrimaryButton label={translate('budget.manage')} onPress={onOpenBudget} />
        </AppCard>
      )}

      <QuickStatsCard
        title={translate('reports.highlights')}
        items={[
          {
            label: translate('reports.topCategoryShort'),
            value: topCategory ? categoryLabel(topCategory, translate) : translate('reports.none'),
            detail: topCategory ? formatPaise(topCategory.totalPaise, locale) : undefined,
          },
          {
            label: translate('reports.highestExpenseShort'),
            value: highestExpense
              ? formatPaise(highestExpense.amountPaise, locale)
              : translate('reports.none'),
            detail: highestExpense
              ? `${highestExpense.title} · ${formatHighlightDate(highestExpense.date, locale)}`
              : translate('reports.noHighestExpense'),
          },
          {
            label: translate('reports.averagePerDayShort'),
            value: formatPaise(report.averageDailyPaise, locale),
          },
        ]}
      />

      <CategoryBreakdown categories={report.byCategory} totalPaise={totalPaise} locale={locale} translate={translate} />
      <MemberBreakdown members={report.byMember} totalPaise={totalPaise} locale={locale} translate={translate} />

      <AppCard title={translate('reports.previousComparison')}>
        <View style={styles.rowSpread}>
          <Text style={styles.mutedText}>{translate('reports.previousTotal')}</Text>
          <AmountText
            amountPaise={report.comparison.previousTotalPaise}
            locale={locale}
            size="small"
          />
        </View>
        {report.comparison.percentChange !== null ? (
          <TrendChip
            percentChange={report.comparison.percentChange}
            label={translate('reports.changeVsPrevious', {
              percent: Math.abs(report.comparison.percentChange).toLocaleString(locale),
            })}
          />
        ) : (
          <Text style={styles.mutedText}>{translate('reports.noPreviousData')}</Text>
        )}
        {report.comparison.categories.slice(0, 5).map((change) => (
          <View key={change.categoryId} style={styles.rowSpread}>
            <Text style={styles.mutedText} numberOfLines={2}>
              {change.category}
            </Text>
            <Text style={styles.mutedText}>
              {change.percentChange === null
                ? '—'
                : `${change.percentChange > 0 ? '+' : ''}${change.percentChange}%`}
            </Text>
          </View>
        ))}
      </AppCard>

      <AppCard title={translate('reports.insightsTitle')}>
        {report.insights.length ? (
          report.insights.slice(0, 3).map((insight, index) => (
            <View key={`${insight.key}-${index}`} style={styles.insightRow}>
              <IconCircle icon="lightbulb-on-outline" backgroundColor={appColors.butter} />
              <Text style={styles.insightText} numberOfLines={3}>
                {translate(`reports.insights.${insight.key}`, insight.params)}
              </Text>
            </View>
          ))
        ) : (
          <EmptyState title={translate('reports.noInsights')} />
        )}
      </AppCard>

      <AppCard title={translate('reports.exportTitle')}>
        {actionError ? (
          <Pressable accessibilityRole="button" onPress={onClearActionError}>
            <Text style={styles.errorText}>{actionError}</Text>
          </Pressable>
        ) : null}
        <View style={styles.exportRow}>
          <ExportAction
            icon="file-pdf-box"
            label={translate('reports.downloadPdf')}
            disabled={exporting}
            onPress={() => void onExport('pdf')}
          />
          <ExportAction
            icon="file-delimited-outline"
            label={translate('reports.exportCsv')}
            disabled={exporting}
            onPress={() => void onExport('csv')}
          />
        </View>
      </AppCard>
    </>
  );
}

function YearlyReportSections({
  report,
  totalPaise,
  chartData,
  chartPoints,
  chartIsLoading,
  chartTooltip,
  barWidth,
  locale,
  translate,
}: {
  report: YearlyReport;
  totalPaise: number;
  chartData: barDataItem[];
  chartPoints: ChartPoint[];
  chartIsLoading: boolean;
  chartTooltip: string;
  barWidth: number;
  locale: string;
  translate: TFunction;
}) {
  return (
    <>
      <AppCard title={translate('reports.overview')}>
        <Text style={styles.mutedText}>{translate('reports.totalSpent')}</Text>
        <AmountText amountPaise={totalPaise} locale={locale} size="large" />
        {chartTooltip ? (
          <View style={styles.tooltip}>
            <Text style={styles.tooltipLabel}>{translate('reports.selectedChartValue')}</Text>
            <Text style={styles.tooltipValue} numberOfLines={1}>
              {chartTooltip}
            </Text>
          </View>
        ) : null}
        {chartIsLoading ? (
          <SkeletonPlaceholder lines={3} />
        ) : chartPoints.some((point) => point.amountPaise > 0) ? (
          <ChartView
            data={chartData}
            pointCount={chartPoints.length}
            barWidth={barWidth}
            locale={locale}
          />
        ) : (
          <EmptyState title={translate('reports.noExpensesInPeriod')} />
        )}
      </AppCard>

      <QuickStatsCard
        title={translate('reports.highlights')}
        items={[
          {
            label: translate('reports.bestMonth'),
            value: report.bestMonth
              ? formatMonth(report.bestMonth.month, report.year, locale)
              : translate('reports.none'),
            detail: report.bestMonth
              ? formatPaise(report.bestMonth.totalPaise, locale)
              : undefined,
          },
          {
            label: translate('reports.lowestMonth'),
            value: report.worstMonth
              ? formatMonth(report.worstMonth.month, report.year, locale)
              : translate('reports.none'),
            detail: report.worstMonth
              ? formatPaise(report.worstMonth.totalPaise, locale)
              : undefined,
          },
        ]}
      />

      <CategoryBreakdown categories={report.byCategory} totalPaise={totalPaise} locale={locale} translate={translate} />
      <MemberBreakdown members={report.byMember} totalPaise={totalPaise} locale={locale} translate={translate} />
    </>
  );
}

function ChartView({
  data,
  pointCount,
  barWidth,
  locale,
}: {
  data: barDataItem[];
  pointCount: number;
  barWidth: number;
  locale: string;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const chartWidth =
    Math.max(
      windowWidth -
        spacing.screen * 2 -
        spacing.lg * 2 -
        componentSizes.chartAxisLabelWidth,
      pointCount * (barWidth + spacing.sm),
    ) + spacing.md;
  useEffect(() => {
    scrollRef.current?.scrollTo({ x: 0, y: 0, animated: false });
  }, [data]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentOffset={{ x: 0, y: 0 }}
    >
      <BarChart
        data={data}
        width={chartWidth}
        height={dashboardLayout.chartHeight}
        barWidth={barWidth}
        spacing={spacing.sm}
        initialSpacing={0}
        endSpacing={spacing.md}
        noOfSections={3}
        barBorderRadius={radii.small}
        rulesType="dashed"
        rulesColor={appColors.border}
        dashWidth={componentSizes.chartDashWidth}
        dashGap={spacing.sm}
        xAxisThickness={0}
        yAxisThickness={0}
        formatYLabel={(value) => formatShortRupees(Number(value), locale)}
        xAxisLabelTextStyle={styles.chartLabel}
        yAxisTextStyle={styles.chartLabel}
        yAxisLabelWidth={componentSizes.chartAxisLabelWidth}
      />
    </ScrollView>
  );
}

function CategoryBreakdown({
  categories,
  totalPaise,
  locale,
  translate,
}: {
  categories: ReportCategoryTotal[];
  totalPaise: number;
  locale: string;
  translate: TFunction;
}) {
  return (
    <AppCard title={translate('reports.categoryBreakdown')}>
      {categories.length ? (
        categories.map((category) => (
          <CategoryReportRow
            key={category.categoryId}
            category={category}
            totalPaise={totalPaise}
            locale={locale}
            translate={translate}
          />
        ))
      ) : (
        <EmptyState title={translate('reports.noCategories')} />
      )}
    </AppCard>
  );
}

function CategoryReportRow({
  category,
  totalPaise,
  locale,
  translate,
}: {
  category: ReportCategoryTotal;
  totalPaise: number;
  locale: string;
  translate: TFunction;
}) {
  const percent =
    category.percent ??
    (totalPaise > 0 ? Math.round((category.totalPaise / totalPaise) * 100) : 0);
  return (
    <View style={styles.categoryRow}>
      <IconCircle
        icon={category.icon}
        size={componentSizes.dashboardCategoryIcon}
        iconSize={iconSizes.small}
        backgroundColor={appColors[category.color]}
      />
      <View style={styles.rowCopy}>
        <View style={styles.rowSpread}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {categoryLabel(category, translate)}
          </Text>
          <AmountText amountPaise={category.totalPaise} locale={locale} size="small" />
        </View>
        <ProgressBar
          progress={percent / 100}
          color={appColors[category.color]}
          height={spacing.xs}
        />
      </View>
    </View>
  );
}

function MemberBreakdown({
  members,
  totalPaise,
  locale,
  translate,
}: {
  members: ReportMemberTotal[];
  totalPaise: number;
  locale: string;
  translate: TFunction;
}) {
  return (
    <AppCard title={translate('dashboard.paidBy')}>
      {members.length ? (
        members.map((member) => (
          <MemberReportRow
            key={member.userId}
            member={member}
            totalPaise={totalPaise}
            locale={locale}
            translate={translate}
          />
        ))
      ) : (
        <EmptyState title={translate('reports.noMembers')} />
      )}
    </AppCard>
  );
}

function MemberReportRow({
  member,
  totalPaise,
  locale,
  translate,
}: {
  member: ReportMemberTotal;
  totalPaise: number;
  locale: string;
  translate: TFunction;
}) {
  const percent =
    member.percent ?? (totalPaise > 0 ? Math.round((member.totalPaise / totalPaise) * 100) : 0);
  return (
    <View style={styles.memberRow}>
      <Avatar name={member.name} imageUri={member.avatar} size="sm" tint="mint" />
      <View style={styles.rowCopy}>
        <View style={styles.rowSpread}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {member.name}
          </Text>
          <AmountText amountPaise={member.totalPaise} locale={locale} size="small" />
        </View>
        <View style={styles.memberMeta}>
          <Text style={styles.mutedText} numberOfLines={1}>
            {translate('reports.transactionCount', { count: member.count })}
          </Text>
          <ProgressBar progress={percent / 100} height={spacing.xs} />
        </View>
      </View>
    </View>
  );
}

function ExportAction({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.exportAction, disabled && styles.disabledButton]}
    >
      <IconCircle icon={icon} size={componentSizes.touchTarget} />
      <Text style={styles.exportLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function LoadingCards() {
  return (
    <>
      <AppCard>
        <SkeletonPlaceholder lines={4} />
      </AppCard>
      <AppCard>
        <SkeletonPlaceholder lines={3} />
      </AppCard>
    </>
  );
}

function categoryLabel(category: ReportCategoryTotal, translate: TFunction): string {
  return category.translationKey
    ? translate(`expenseCategories.${category.translationKey}`)
    : category.name;
}

function getStatusColor(status: BudgetStatus): string {
  if (status === 'exceeded') return appColors.danger;
  if (status === 'warning') return appColors.warning;
  return appColors.success;
}

function getCurrentIstDate(date: Date): { day: number; month: number; year: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).formatToParts(date);
  return {
    day: Number(parts.find((part) => part.type === 'day')?.value),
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

function formatHighlightDate(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function getLocale(language: string): string {
  const baseLanguage = language.split('-')[0];
  if (baseLanguage === 'hi') return 'hi-IN';
  if (baseLanguage === 'gu') return 'gu-IN';
  return 'en-IN';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: appColors.background },
  scroll: { flex: 1, marginTop: -dashboardLayout.heroOverlap },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  profileAction: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  periodSwitcher: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  periodButton: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  disabledButton: { opacity: 0.45 },
  periodLabel: {
    maxWidth: componentSizes.monthLabelWidth,
    minWidth: 0,
    flexShrink: 1,
    color: appColors.surface,
    fontSize: typography.body,
    fontWeight: '700',
    textAlign: 'center',
  },
  heroSegmented: { width: '100%' },
  overviewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  overviewTotal: { flex: 1, minWidth: 0, gap: spacing.xs },
  mutedText: { color: appColors.secondaryText, fontSize: typography.caption },
  tooltip: {
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.small,
    backgroundColor: appColors.text,
  },
  tooltipLabel: { color: appColors.heroText, fontSize: typography.caption },
  tooltipValue: { color: appColors.surface, fontSize: typography.body, fontWeight: '700' },
  chartLabel: { color: appColors.secondaryText, fontSize: typography.caption },
  rowSpread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  memberBudgetList: { gap: spacing.sm, paddingTop: spacing.sm },
  memberBudgetHeading: { color: appColors.text, fontSize: typography.caption, fontWeight: '700' },
  memberBudgetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  memberBudgetCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  memberBudgetName: { flex: 1, minWidth: 0, color: appColors.text, fontSize: typography.caption, fontWeight: '600' },
  budgetPercent: { fontSize: typography.caption, fontWeight: '700' },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowCopy: { flex: 1, minWidth: 0, gap: spacing.sm },
  rowTitle: { flex: 1, minWidth: 0, color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  memberRow: { minHeight: componentSizes.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  memberMeta: { gap: spacing.xs },
  insightRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  insightText: { flex: 1, color: appColors.text, fontSize: typography.body, lineHeight: typography.body + spacing.sm },
  exportRow: { flexDirection: 'row', gap: spacing.sm },
  exportAction: { flex: 1, minWidth: 0, minHeight: componentSizes.touchTarget, alignItems: 'center', gap: spacing.sm },
  exportLabel: { color: appColors.text, fontSize: typography.caption, fontWeight: '600', textAlign: 'center' },
  errorText: { color: appColors.danger, fontSize: typography.body },
});
