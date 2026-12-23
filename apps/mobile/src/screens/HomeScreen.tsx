import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { TFunction } from 'i18next';
import * as Sharing from 'expo-sharing';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Modal, Portal, Text } from 'react-native-paper';
import type { MainTabParamList } from '../navigation/types';
import {
  AmountText,
  AppCard,
  Avatar,
  Chip,
  CollapsibleHero,
  EmptyState,
  HeroHeader,
  IconCircle,
  ListRow,
  Logo,
  PrimaryButton,
  ProgressBar,
  QuickStatsCard,
  QuickActionsCard,
  RoleBadge,
  SectionHeader,
  SkeletonPlaceholder,
  TrendChip,
  TextButton,
  SecondaryButton,
} from '../components/ui';
import { useBudget } from '../hooks/useBudget';
import { useDashboard } from '../hooks/useDashboard';
import { useReports } from '../hooks/useReports';
import type {
  DashboardCategoryTotal,
  DashboardMemberTotal,
  DashboardRecentExpense,
} from '../services/api/types';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  avatarSizes,
  componentSizes,
  dashboardLayout,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise } from '../utils/currency';
import { downloadMonthlyExport } from '../services/api/reports';
import { friendlyError } from '../utils/friendlyError';

type Props = BottomTabScreenProps<MainTabParamList, 'Home'>;
type PastelTint = 'lavender' | 'peach' | 'mint' | 'sky' | 'butter' | 'rose';

const memberTints: PastelTint[] = ['mint', 'lavender', 'peach', 'sky', 'butter', 'rose'];

export function HomeScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<Props['navigation']>();
  const { user, family } = useAuth();
  const [membersVisible, setMembersVisible] = useState(false);
  const [exportVisible, setExportVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const currentMonth = useMemo(getCurrentIstMonth, []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const { summary, extras, loading, error, refresh } = useDashboard(
    selectedMonth.month,
    selectedMonth.year,
  );
  const {
    data: budget,
    loading: budgetLoading,
    error: budgetError,
    refresh: refreshBudget,
  } = useBudget(selectedMonth.month, selectedMonth.year);
  const {
    monthly,
    loading: reportLoading,
    error: reportError,
    refresh: refreshReport,
  } = useReports(selectedMonth.month, selectedMonth.year, 'monthly');
  const locale = getLocale(i18n.language);
  const currentMonthLabel = formatMonth(selectedMonth.month, selectedMonth.year, locale);
  const canGoForward =
    selectedMonth.year < currentMonth.year ||
    (selectedMonth.year === currentMonth.year && selectedMonth.month < currentMonth.month);

  const refreshAll = useCallback(() => {
    refresh();
    refreshBudget();
    refreshReport();
  }, [refresh, refreshBudget, refreshReport]);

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

  const actions = [
    {
      label: t('dashboard.documentsAction'),
      icon: 'folder-outline' as const,
      backgroundColor: appColors.sky,
      onPress: () =>
        navigation.navigate('ProfileStack', { screen: 'FamilyDocuments' }),
    },
    {
      label: t('dashboard.budgetAction'),
      icon: 'wallet-outline' as const,
      backgroundColor: appColors.butter,
      onPress: () =>
        navigation.navigate('ProfileStack', {
          screen: 'Budget',
          params: { month: selectedMonth.month, year: selectedMonth.year },
        }),
    },
    {
      label: t('dashboard.exportAction'),
      icon: 'export-variant' as const,
      backgroundColor: appColors.mint,
      onPress: () => {
        setExportError('');
        setExportVisible(true);
      },
    },
    {
      label: t('dashboard.membersAction'),
      icon: 'account-group-outline' as const,
      backgroundColor: appColors.lavender,
      onPress: () => setMembersVisible(true),
    },
  ];

  const reportInsight = monthly?.insights[0];
  const addedToday = new Set(extras?.addedTodayUserIds ?? []);
  const miniAmount =
    summary ? formatPaise(summary.monthTotalPaise, locale) : '—';

  const exportCurrentMonth = async (format: 'pdf' | 'csv') => {
    setExporting(true);
    setExportError('');
    try {
      const uri = await downloadMonthlyExport(format, currentMonth.month, currentMonth.year);
      if (!(await Sharing.isAvailableAsync())) throw new Error(t('reports.sharingUnavailable'));
      await Sharing.shareAsync(uri, {
        mimeType: format === 'pdf' ? 'application/pdf' : 'text/csv',
        dialogTitle: t(format === 'pdf' ? 'reports.downloadPdf' : 'reports.exportCsv'),
      });
      setExportVisible(false);
    } catch (exportErrorValue) {
      setExportError(friendlyError(exportErrorValue, t));
    } finally {
      setExporting(false);
    }
  };

  return (
    <CollapsibleHero
      miniTitle={t('dashboard.greeting', { name: user?.name ?? '' })}
      miniAmount={miniAmount}
      refreshing={loading && Boolean(summary)}
      onRefresh={refreshAll}
      hero={
        <HeroHeader
          title={t('dashboard.greeting', { name: user?.name ?? '' })}
          subtitle={family?.family.name}
          logo={<Logo />}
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
        <View style={styles.heroSummary}>
          <View style={styles.monthSwitcher}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.previousMonth')}
              onPress={() => changeMonth(-1)}
              style={styles.monthButton}
            >
              <MaterialCommunityIcons
                name="chevron-left"
                size={iconSizes.medium}
                color={appColors.surface}
              />
            </Pressable>
            <Text style={styles.monthLabel} numberOfLines={2}>
              {currentMonthLabel}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.nextMonth')}
              disabled={!canGoForward}
              onPress={() => changeMonth(1)}
              style={[styles.monthButton, !canGoForward && styles.disabledButton]}
            >
              <MaterialCommunityIcons
                name="chevron-right"
                size={iconSizes.medium}
                color={appColors.surface}
              />
            </Pressable>
          </View>
          <Text style={styles.heroEyebrow}>{t('dashboard.thisMonth')}</Text>
          {summary ? (
            <AmountText
              amountPaise={summary.monthTotalPaise}
              locale={locale}
              size="large"
              color={appColors.surface}
              numberOfLines={1}
              adjustsFontSizeToFit
            />
          ) : (
            <Text style={styles.heroAmount} numberOfLines={1}>
              —
            </Text>
          )}
          {summary?.percentChange !== null && summary?.percentChange !== undefined ? (
            <TrendChip
              percentChange={summary.percentChange}
              label={t('dashboard.changeVsLastMonth', {
                percent: Math.abs(summary.percentChange).toLocaleString(locale, {
                  maximumFractionDigits: 0,
                }),
              })}
            />
          ) : null}
        </View>
        </HeroHeader>
      }
    >
        <QuickActionsCard
          actions={actions}
          title={t('dashboard.quickActions')}
        />

        {error || budgetError ? (
          <AppCard>
            <Text style={styles.errorText}>{error || budgetError}</Text>
            <PrimaryButton label={t('common.retry')} onPress={refreshAll} />
          </AppCard>
        ) : null}

        {!budgetLoading && budget?.budget ? (
          <SafeToSpendCard
            amountPaise={extras?.safeToSpendPaise ?? 0}
            spentPaise={budget.spentPaise}
            budgetPaise={budget.budget.totalBudgetPaise}
            percentUsed={budget.percentUsed ?? 0}
            locale={locale}
            translate={t}
            onPress={() =>
              navigation.navigate('ProfileStack', {
                screen: 'Budget',
                params: { month: selectedMonth.month, year: selectedMonth.year },
              })
            }
          />
        ) : !budgetLoading && family?.role === 'admin' ? (
          <AppCard>
            <View style={styles.promptRow}>
              <IconCircle icon="wallet-plus-outline" backgroundColor={appColors.butter} />
              <View style={styles.promptCopy}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {t('budget.emptyAdminTitle')}
                </Text>
                <Text style={styles.mutedText} numberOfLines={2}>
                  {t('budget.emptyDescription')}
                </Text>
              </View>
            </View>
            <PrimaryButton
              label={t('budget.manage')}
              onPress={() =>
                navigation.navigate('ProfileStack', {
                  screen: 'Budget',
                  params: { month: selectedMonth.month, year: selectedMonth.year },
                })
              }
            />
          </AppCard>
        ) : null}

        {family ? (
          <AppCard title={t('dashboard.familyPulse')}>
            <View style={styles.pulseSummary}>
              <Text style={styles.mutedText} numberOfLines={2}>
                {t('dashboard.familyPulseCaption', {
                  active: family.members.filter((member) => addedToday.has(member.userId)).length,
                  total: family.members.length,
                })}
              </Text>
              {extras?.streakDays ? (
                <Chip
                  label={t('dashboard.streakDays', { count: extras.streakDays })}
                  selected
                />
              ) : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.memberAvatars}>
                {family.members.map((member, index) => {
                  const activeToday = addedToday.has(member.userId);
                  return (
                    <View key={member.memberId} style={styles.pulseMember}>
                      <View
                        style={[
                          styles.avatarRing,
                          {
                            borderColor: activeToday ? appColors.success : appColors.border,
                          },
                        ]}
                      >
                        <Avatar
                          name={member.name}
                          imageUri={member.profileImage}
                          size="sm"
                          tint={memberTints[index % memberTints.length]}
                        />
                      </View>
                      <Text style={styles.avatarName} numberOfLines={1}>
                        {member.name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </AppCard>
        ) : null}

        {extras?.upcomingDocuments.length ? (
          <AppCard title={t('dashboard.upcomingDocuments')}>
            {extras.upcomingDocuments.slice(0, 3).map((document) => (
              <ListRow
                key={document.id}
                icon="file-clock-outline"
                iconBackgroundColor={appColors.butter}
                title={document.title}
                subtitle={getDueLabel(document.daysLeft, t)}
                onPress={() =>
                  navigation.navigate('ProfileStack', {
                    screen: 'DocumentDetail',
                    params: { documentId: document.id },
                  })
                }
              />
            ))}
          </AppCard>
        ) : loading && !extras ? (
          <AppCard title={t('dashboard.upcomingDocuments')}>
            <SkeletonPlaceholder lines={2} />
          </AppCard>
        ) : null}

        {reportInsight ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Reports')}
          >
            <AppCard title={t('dashboard.reportInsight')}>
              <View style={styles.insightRow}>
                <IconCircle icon="lightbulb-on-outline" backgroundColor={appColors.butter} />
                <Text style={styles.insightText} numberOfLines={3}>
                  {t(`reports.insights.${reportInsight.key}`, reportInsight.params)}
                </Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={iconSizes.medium}
                  color={appColors.secondaryText}
                />
              </View>
            </AppCard>
          </Pressable>
        ) : reportLoading ? (
          <AppCard title={t('dashboard.reportInsight')}>
            <SkeletonPlaceholder lines={2} />
          </AppCard>
        ) : reportError ? (
          <AppCard>
            <Text style={styles.errorText}>{reportError}</Text>
            <PrimaryButton label={t('common.retry')} onPress={refreshReport} />
          </AppCard>
        ) : null}

        <SectionHeader title={t('dashboard.quickStats')} />
        {loading && !summary ? (
          <AppCard>
            <SkeletonPlaceholder lines={2} />
          </AppCard>
        ) : summary ? (
          <QuickStatsCard
            items={[
              { label: t('dashboard.today'), value: formatPaise(summary.todayTotalPaise, locale) },
              {
                label: t('dashboard.entries'),
                value: summary.monthTransactionCount.toLocaleString(locale),
              },
              {
                label: t('dashboard.allTimeTotal'),
                value: formatPaise(summary.totalAllTimePaise, locale),
              },
            ]}
          />
        ) : (
          <AppCard>
            <EmptyState title={t('dashboard.noExpensesMonth')} />
          </AppCard>
        )}

        <SectionHeader title={t('dashboard.categoryWise')} />
        {loading && !summary ? (
          <AppCard>
            <SkeletonPlaceholder lines={3} />
          </AppCard>
        ) : summary?.byCategory.length ? (
          <AppCard>
            {summary.byCategory.slice(0, 5).map((category) => (
              <CategorySpendRow
                key={category.categoryId}
                category={category}
                totalPaise={summary.monthTotalPaise}
                locale={locale}
                label={getCategoryLabel(category, t)}
                onPress={() => openHistory({ categoryId: category.categoryId })}
              />
            ))}
          </AppCard>
        ) : (
          <AppCard>
            <EmptyState
              title={t('dashboard.noExpensesMonth')}
              description={t('dashboard.noExpensesMonthHint')}
            />
          </AppCard>
        )}

        <SectionHeader title={t('dashboard.paidBy')} />
        {loading && !summary ? (
          <AppCard>
            <SkeletonPlaceholder lines={3} />
          </AppCard>
        ) : summary?.byMember.length ? (
          <AppCard>
            {summary.byMember.map((member, index) => (
              <MemberSpendRow
                key={member.userId}
                member={member}
                tint={memberTints[index % memberTints.length]}
                locale={locale}
                onPress={() => openHistory({ memberId: member.userId })}
              />
            ))}
          </AppCard>
        ) : (
          <AppCard>
            <EmptyState title={t('dashboard.noExpensesMonth')} />
          </AppCard>
        )}

        <SectionHeader
          title={t('dashboard.recentTransactions')}
          actionLabel={t('dashboard.seeAll')}
          onAction={() => openHistory()}
        />
        {loading && !summary ? (
          <AppCard>
            <SkeletonPlaceholder lines={4} />
          </AppCard>
        ) : summary?.recent.length ? (
          <AppCard>
            {summary.recent.slice(0, 5).map((expense, index) => (
              <View key={expense.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <ListRow
                  icon={expense.category?.icon ?? 'receipt-text-outline'}
                  iconBackgroundColor={
                    expense.category
                      ? appColors[expense.category.color]
                      : appColors.surfaceVariant
                  }
                  title={expense.title}
                  subtitle={getRecentSubtitle(expense, t)}
                  right={
                    <AmountText
                      amountPaise={expense.amountPaise}
                      locale={locale}
                      size="small"
                    />
                  }
                  onPress={() =>
                    navigation.navigate('TransactionsStack', {
                      screen: 'ExpenseDetail',
                      params: { expenseId: expense.id },
                    })
                  }
                />
              </View>
            ))}
          </AppCard>
        ) : (
          <AppCard>
            <EmptyState title={t('dashboard.noExpensesMonth')} />
          </AppCard>
        )}
        <Portal>
          <Modal
            visible={membersVisible}
            onDismiss={() => setMembersVisible(false)}
            contentContainerStyle={styles.sheet}
          >
            <Text style={styles.sheetTitle}>{t('family.familyMembers')}</Text>
            {family?.members.map((member) => (
              <View key={member.memberId} style={styles.sheetMemberRow}>
                <Avatar name={member.name} imageUri={member.profileImage} size="sm" />
                <Text style={styles.sheetMemberName} numberOfLines={1}>{member.name}</Text>
                <RoleBadge
                  role={member.role}
                  adminLabel={t('family.admin')}
                  memberLabel={t('family.member')}
                />
              </View>
            ))}
            <SecondaryButton label={t('common.close')} onPress={() => setMembersVisible(false)} />
          </Modal>
          <Modal
            visible={exportVisible}
            onDismiss={() => {
              if (!exporting) setExportVisible(false);
            }}
            contentContainerStyle={styles.sheet}
          >
            <Text style={styles.sheetTitle}>{t('reports.exportTitle')}</Text>
            {exportError ? <Text style={styles.errorText}>{exportError}</Text> : null}
            <PrimaryButton
              label={t('reports.downloadPdf')}
              icon="file-pdf-box"
              loading={exporting}
              disabled={exporting}
              onPress={() => void exportCurrentMonth('pdf')}
            />
            <SecondaryButton
              label={t('reports.exportCsv')}
              disabled={exporting}
              onPress={() => void exportCurrentMonth('csv')}
            />
            <TextButton
              label={t('common.cancel')}
              disabled={exporting}
              onPress={() => setExportVisible(false)}
            />
          </Modal>
        </Portal>
    </CollapsibleHero>
  );
}

function SafeToSpendCard({
  amountPaise,
  spentPaise,
  budgetPaise,
  percentUsed,
  locale,
  translate,
  onPress,
}: {
  amountPaise: number;
  spentPaise: number;
  budgetPaise: number;
  percentUsed: number;
  locale: string;
  translate: TFunction;
  onPress: () => void;
}) {
  const statusColor =
    percentUsed >= 100
      ? appColors.danger
      : percentUsed >= 80
        ? appColors.warning
        : appColors.success;
  const exceeded = percentUsed >= 100;
  const exceededByPaise = Math.max(0, spentPaise - budgetPaise);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <AppCard title={exceeded ? translate('dashboard.safeToSpend') : translate('dashboard.safeToSpend')}>
        <Text
          style={[
            styles.safeSpendText,
            exceeded ? styles.exceededText : null,
          ]}
          numberOfLines={2}
        >
          {exceeded
            ? translate('dashboard.budgetExceededBy', {
                amount: formatPaise(exceededByPaise, locale),
              })
            : translate('dashboard.safeToSpendToday', {
                amount: formatPaise(amountPaise, locale),
              })}
        </Text>
        <ProgressBar
          progress={budgetPaise > 0 ? spentPaise / budgetPaise : 1}
          color={statusColor}
        />
        <View style={styles.budgetMeta}>
          <Text style={styles.mutedText} numberOfLines={2}>
            {translate('budget.spent')}: {formatPaise(spentPaise, locale)}
          </Text>
          <Text style={[styles.budgetPercent, { color: statusColor }]} numberOfLines={1}>
            {translate('budget.percentUsed', { percent: Math.round(percentUsed) })}
          </Text>
        </View>
      </AppCard>
    </Pressable>
  );
}

function CategorySpendRow({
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
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.categoryRow}>
      <IconCircle
        icon={category.icon}
        size={componentSizes.dashboardCategoryIcon}
        iconSize={iconSizes.small}
        color={appColors.primary}
        backgroundColor={appColors[category.color]}
      />
      <View style={styles.rowCopy}>
        <View style={styles.rowTitleLine}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {label}
          </Text>
          <AmountText amountPaise={category.totalPaise} locale={locale} size="small" />
        </View>
        <ProgressBar
          progress={totalPaise > 0 ? category.totalPaise / totalPaise : 0}
          color={appColors[category.color]}
          height={spacing.xs}
        />
      </View>
    </Pressable>
  );
}

function MemberSpendRow({
  member,
  tint,
  locale,
  onPress,
}: {
  member: DashboardMemberTotal;
  tint: PastelTint;
  locale: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.memberRow}>
      <Avatar name={member.name} imageUri={member.avatar} size="sm" tint={tint} />
      <View style={styles.rowCopy}>
        <View style={styles.rowTitleLine}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {member.name}
          </Text>
          <AmountText amountPaise={member.totalPaise} locale={locale} size="small" />
        </View>
        <ProgressBar
          progress={member.percent / 100}
          color={appColors.primary}
          height={spacing.xs}
        />
      </View>
    </Pressable>
  );
}

function getCategoryLabel(category: DashboardCategoryTotal, translate: TFunction): string {
  return category.translationKey
    ? translate(`expenseCategories.${category.translationKey}`)
    : category.name;
}

function getRecentSubtitle(expense: DashboardRecentExpense, translate: TFunction): string {
  const category = expense.category?.translationKey
    ? translate(`expenseCategories.${expense.category.translationKey}`)
    : expense.category?.name;
  const sameTitle = [expense.category?.name, category].some(
    (name) => name?.trim().toLocaleLowerCase() === expense.title.trim().toLocaleLowerCase(),
  );
  return sameTitle || !category
    ? translate('expenses.paidByShort', { name: expense.paidBy.name })
    : translate('expenses.paidByWithCategory', {
        name: expense.paidBy.name,
        category,
      });
}

function getDueLabel(daysLeft: number, translate: TFunction): string {
  if (daysLeft === 0) return translate('dashboard.dueToday');
  if (daysLeft === 1) return translate('dashboard.dueTomorrow');
  return translate('dashboard.dueInDays', { count: daysLeft });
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

function getLocale(language: string): string {
  const baseLanguage = language.split('-')[0];
  if (baseLanguage === 'hi') return 'hi-IN';
  if (baseLanguage === 'gu') return 'gu-IN';
  return 'en-IN';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: appColors.background },
  scroll: { flex: 1 },
  content: { paddingBottom: spacing.xxl },
  body: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  quickActionsOverlap: { marginTop: -dashboardLayout.heroOverlap },
  miniHeader: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    zIndex: 20,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  miniTitle: { flex: 1, color: appColors.surface, fontSize: typography.body, fontWeight: '700' },
  miniAmount: { color: appColors.surface, fontSize: typography.subtitle, fontWeight: '800' },
  heroSummary: { gap: spacing.sm },
  heroEyebrow: { color: appColors.heroText, fontSize: typography.body, fontWeight: '600' },
  heroAmount: {
    color: appColors.surface,
    fontSize: typography.amount,
    fontWeight: '800',
  },
  monthSwitcher: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs },
  monthButton: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  disabledButton: { opacity: 0.45 },
  monthLabel: {
    maxWidth: componentSizes.monthLabelWidth,
    color: appColors.surface,
    fontSize: typography.body,
    fontWeight: '700',
    textAlign: 'center',
  },
  profileAction: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  errorText: { color: appColors.danger, fontSize: typography.body },
  sheet: {
    marginTop: 'auto',
    padding: spacing.lg,
    gap: spacing.md,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    backgroundColor: appColors.surface,
  },
  sheetTitle: { color: appColors.text, fontSize: typography.subtitle, fontWeight: '700' },
  sheetMemberRow: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sheetMemberName: { flex: 1, minWidth: 0, color: appColors.text, fontSize: typography.body },
  promptRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  promptCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  cardTitle: { color: appColors.text, fontSize: typography.subtitle, fontWeight: '700' },
  mutedText: { color: appColors.secondaryText, fontSize: typography.caption },
  safeSpendText: { color: appColors.text, fontSize: typography.subtitle, lineHeight: typography.subtitle + 6, fontWeight: '700' },
  exceededText: { color: appColors.danger },
  budgetMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  budgetPercent: { fontSize: typography.caption, fontWeight: '700' },
  pulseSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  memberAvatars: { flexDirection: 'row', gap: componentSizes.familyAvatarGap },
  pulseMember: { width: avatarSizes.sm + spacing.sm, alignItems: 'center', gap: spacing.xs },
  avatarRing: {
    width: avatarSizes.sm + spacing.sm,
    height: avatarSizes.sm + spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: componentSizes.avatarRingWidth,
    borderRadius: radii.pill,
  },
  avatarName: {
    maxWidth: avatarSizes.sm + spacing.sm,
    color: appColors.text,
    fontSize: typography.caption,
    textAlign: 'center',
  },
  insightRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  insightText: { flex: 1, color: appColors.text, fontSize: typography.body, lineHeight: typography.body + spacing.sm },
  categoryRow: { minHeight: componentSizes.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowCopy: { flex: 1, minWidth: 0, gap: spacing.sm },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  rowTitle: { flex: 1, minWidth: 0, color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  memberRow: { minHeight: componentSizes.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  divider: { height: componentSizes.divider, backgroundColor: appColors.border },
});
