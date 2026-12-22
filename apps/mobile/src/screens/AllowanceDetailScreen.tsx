import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  AppCard,
  Chip,
  CompactHero,
  CompactHeroBody,
  EmptyState,
  IconCircle,
  ListRow,
  PrimaryButton,
  ProgressBar,
  QuickStatsCard,
  ScreenContainer,
  SecondaryButton,
  SkeletonPlaceholder,
  TextButton,
} from '../components/ui';
import { useAllowanceDetail } from '../hooks/useAllowances';
import type { ProfileStackParamList } from '../navigation/types';
import type { Allowance, Expense } from '../services/api/types';
import { updateAllowance } from '../services/api/allowances';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  componentSizes,
  radii,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise } from '../utils/currency';
import { formatExpenseDate } from '../utils/expensePresentation';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<ProfileStackParamList, 'AllowanceDetail'>;

export function AllowanceDetailScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const { family } = useAuth();
  const { data, loading, error, refresh, loadMore, loadingMore } = useAllowanceDetail(
    route.params.allowanceId,
  );
  const [actionError, setActionError] = useState('');
  const allowance = data?.allowance;
  const locale = getLocale(i18n.language);
  const isAdmin = family?.role === 'admin';
  const statusColor =
    allowance?.status === 'over'
      ? appColors.danger
      : allowance?.status === 'low'
        ? appColors.warning
        : appColors.success;

  const closeAllowance = () => {
    Alert.alert(t('allowances.closeTitle'), t('allowances.closeMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('allowances.close'),
        style: 'destructive',
        onPress: () => {
          void updateAllowance(route.params.allowanceId, { isActive: false })
            .then(() => navigation.goBack())
            .catch((closeError: unknown) => setActionError(friendlyError(closeError, t)));
        },
      },
    ]);
  };

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <View style={styles.screen}>
        <CompactHero
          title={allowance?.name ?? t('allowances.title')}
          subtitle={
            allowance
              ? allowance.status === 'over'
                ? t('allowances.overBanner', {
                    amount: formatPaise(allowance.overPaise, locale),
                  })
                : `${t('allowances.remaining')}: ${formatPaise(allowance.remainingPaise, locale)}`
              : undefined
          }
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.back')}
        />
        <CompactHeroBody>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={loading && Boolean(data)} onRefresh={refresh} />}
          >
            {error ? (
              <AppCard>
                <Text style={styles.error}>{error}</Text>
                <PrimaryButton label={t('common.retry')} onPress={refresh} />
              </AppCard>
            ) : null}
            {actionError ? <Text style={styles.error}>{actionError}</Text> : null}
            {loading && !data ? (
              <AppCard><SkeletonPlaceholder lines={5} /></AppCard>
            ) : allowance && data ? (
              <>
                <AppCard>
                  {allowance.status === 'over' ? (
                    <View style={[styles.alert, styles.overAlert]}>
                      <MaterialCommunityIcons name="alert-circle-outline" size={24} color={appColors.danger} />
                      <Text style={[styles.alertText, styles.overText]} numberOfLines={2}>
                        {t('allowances.overBanner', { amount: formatPaise(allowance.overPaise, locale) })}
                      </Text>
                    </View>
                  ) : allowance.isLow ? (
                    <View style={[styles.alert, styles.lowAlert]}>
                      <MaterialCommunityIcons name="alert-outline" size={24} color={appColors.warning} />
                      <Text style={[styles.alertText, styles.lowText]} numberOfLines={2}>
                        {t('allowances.lowBanner')}
                      </Text>
                    </View>
                  ) : null}
                  <ProgressBar
                    progress={allowance.percentUsed / 100}
                    color={statusColor}
                    height={spacing.sm}
                  />
                  <View style={styles.progressMeta}>
                    <Text style={styles.muted} numberOfLines={1}>
                      {t('allowances.percentUsed', { percent: Math.round(allowance.percentUsed) })}
                    </Text>
                    <Chip
                      label={statusLabel(allowance, t)}
                      compact
                      labelColor={statusColor}
                      style={{
                        height: componentSizes.historySearchHeight - spacing.md,
                        minHeight: componentSizes.historySearchHeight - spacing.md,
                        backgroundColor: appColors.surface,
                        borderColor: statusColor,
                      }}
                    />
                  </View>
                  <Text style={styles.member} numberOfLines={1}>
                    {allowance.member.name} · {allowance.name}
                  </Text>
                </AppCard>

                <QuickStatsCard
                  title={t('allowances.title')}
                  items={[
                    { label: t('allowances.given'), value: formatPaise(allowance.totalGivenPaise, locale) },
                    { label: t('allowances.spent'), value: formatPaise(allowance.spentPaise, locale) },
                    {
                      label: t('allowances.left'),
                      value: formatPaise(allowance.remainingPaise, locale),
                      detail: allowance.overPaise > 0
                        ? t('allowances.overBanner', { amount: formatPaise(allowance.overPaise, locale) })
                        : undefined,
                    },
                  ]}
                />

                {isAdmin ? (
                  <AppCard>
                    <PrimaryButton
                      label={t('allowances.topUp')}
                      icon="cash-plus"
                      onPress={() =>
                        navigation.navigate('TopUpAllowance', { allowanceId: allowance.id })
                      }
                    />
                    <SecondaryButton
                      label={t('allowances.editTitle')}
                      icon="pencil-outline"
                      onPress={() =>
                        navigation.navigate('CreateAllowance', { allowanceId: allowance.id })
                      }
                    />
                    <TextButton
                      label={t('allowances.close')}
                      textColor={appColors.danger}
                      onPress={closeAllowance}
                    />
                  </AppCard>
                ) : null}

                <AppCard title={t('allowances.categorySpending')}>
                  {data.byCategory.length ? (
                    data.byCategory.map((category) => (
                      <View key={category.categoryId} style={styles.categoryRow}>
                        <IconCircle
                          icon={category.icon}
                          backgroundColor={appColors[category.color]}
                        />
                        <View style={styles.categoryCopy}>
                          <View style={styles.categoryTop}>
                            <Text style={styles.categoryName} numberOfLines={2}>
                              {category.translationKey
                                ? t(`expenseCategories.${category.translationKey}`)
                                : category.name}
                            </Text>
                            <Text style={styles.categoryAmount} numberOfLines={1}>
                              {formatPaise(category.totalPaise, locale)}
                            </Text>
                          </View>
                          <ProgressBar
                            progress={category.percent / 100}
                            color={appColors[category.color]}
                            height={spacing.xs + 2}
                          />
                        </View>
                      </View>
                    ))
                  ) : (
                    <EmptyState title={t('allowances.noExpenses')} />
                  )}
                </AppCard>

                <AppCard title={t('allowances.expenses')}>
                  {data.expenses.length ? (
                    <>
                    {groupExpenses(data.expenses, i18n.language).map((group) => (
                        <View key={group.date} style={styles.expenseGroup}>
                          <Text style={styles.dateLabel}>{group.date}</Text>
                          {group.expenses.map((expense, index) => (
                            <View key={expense.id}>
                              {index > 0 ? <View style={styles.divider} /> : null}
                              <ListRow
                                minHeight={componentSizes.buttonHeight}
                                title={expense.title || expense.category?.name || t('allowances.expenses')}
                                subtitle={expense.paidBy.name}
                                icon={expense.category?.iconKey ?? 'receipt-text-outline'}
                                iconBackgroundColor={
                                  expense.category
                                    ? appColors[expense.category.colorKey]
                                    : appColors.surfaceVariant
                                }
                                right={
                                  <Text style={styles.expenseAmount}>
                                    {formatPaise(expense.amountPaise, locale)}
                                  </Text>
                                }
                              />
                            </View>
                          ))}
                        </View>
                      ))}
                      {data.pagination.hasNextPage ? (
                        <SecondaryButton
                          label={loadingMore ? t('common.loading') : t('allowances.loadMore')}
                          loading={loadingMore}
                          disabled={loadingMore}
                          onPress={() => void loadMore()}
                        />
                      ) : null}
                    </>
                  ) : (
                    <EmptyState title={t('allowances.noExpenses')} />
                  )}
                </AppCard>

                <AppCard title={t('allowances.topUpHistory')}>
                  {data.topUps.length ? (
                    data.topUps.map((topUp, index) => (
                      <View key={topUp.id}>
                        {index > 0 ? <View style={styles.divider} /> : null}
                        <ListRow
                          minHeight={componentSizes.buttonHeight}
                          title={formatExpenseDate(topUp.createdAt, i18n.language)}
                          subtitle={topUp.note || topUp.createdBy.name}
                          icon="cash-plus"
                          iconBackgroundColor={appColors.mint}
                          right={
                            <Text style={styles.expenseAmount}>
                              +{formatPaise(topUp.amountPaise, locale)}
                            </Text>
                          }
                        />
                      </View>
                    ))
                  ) : (
                    <EmptyState title={t('allowances.noTopUps')} />
                  )}
                </AppCard>
              </>
            ) : null}
          </ScrollView>
        </CompactHeroBody>
      </View>
    </ScreenContainer>
  );
}

function statusLabel(allowance: Allowance, translate: (key: string) => string): string {
  return translate(
    allowance.status === 'over'
      ? 'allowances.statusOver'
      : allowance.status === 'low'
        ? 'allowances.statusLow'
        : 'allowances.statusOk',
  );
}

function groupExpenses(expenses: Expense[], language: string) {
  const groups = new Map<string, Expense[]>();
  for (const expense of expenses) {
    const date = formatExpenseDate(expense.expenseDate, language);
    groups.set(date, [...(groups.get(date) ?? []), expense]);
  }
  return Array.from(groups, ([date, rows]) => ({ date, expenses: rows }));
}

function getLocale(language: string): string {
  return language === 'hi' ? 'hi-IN' : language === 'gu' ? 'gu-IN' : 'en-IN';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  scroll: { flex: 1 },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: componentSizes.tabBarHeight + spacing.xxl,
  },
  alert: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.small },
  overAlert: { backgroundColor: appColors.dangerSurface },
  lowAlert: { backgroundColor: appColors.butter },
  alertText: { flex: 1, fontSize: typography.body, fontWeight: '700' },
  overText: { color: appColors.danger },
  lowText: { color: appColors.text },
  progressMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  muted: { color: appColors.secondaryText, fontSize: typography.caption },
  member: { color: appColors.secondaryText, fontSize: typography.caption },
  categoryRow: { minHeight: componentSizes.buttonHeight, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  categoryCopy: { flex: 1, minWidth: 0, gap: spacing.sm },
  categoryTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  categoryName: { flex: 1, color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  categoryAmount: { color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  expenseGroup: { gap: spacing.xs },
  dateLabel: { color: appColors.secondaryText, fontSize: typography.caption, fontWeight: '700', marginTop: spacing.sm },
  divider: { height: componentSizes.divider, backgroundColor: appColors.border },
  expenseAmount: { color: appColors.text, fontSize: typography.body, fontWeight: '800' },
  error: { color: appColors.danger, fontSize: typography.body },
});
