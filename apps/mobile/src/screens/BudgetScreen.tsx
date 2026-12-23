import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ProgressBar, Text, TextInput as PaperTextInput } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppCard,
  AppTextInput,
  Avatar,
  CompactHero,
  EmptyState,
  HeroBody,
  PrimaryButton,
  ScreenContainer,
  SectionTitle,
  SkeletonPlaceholder,
} from '../components/ui';
import { useBudget } from '../hooks/useBudget';
import { copyPreviousBudget, saveBudget } from '../services/api/budgets';
import type { BudgetStatus } from '../services/api/types';
import type { ProfileStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  componentSizes,
  dashboardLayout,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise, formatRupeeInput } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<ProfileStackParamList, 'Budget'>;

export function BudgetScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { family } = useAuth();
  const current = getCurrentIstMonth();
  const month = route.params?.month ?? current.month;
  const year = route.params?.year ?? current.year;
  const { data, loading, error, refresh } = useBudget(month, year);
  const [totalInput, setTotalInput] = useState('');
  const [memberInputs, setMemberInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const isAdmin = family?.role === 'admin';
  const locale = getLocale(i18n.language);
  useEffect(() => {
    if (!data?.budget) return;
    setTotalInput(formatRupeeInput(paiseToRupees(data.budget.totalBudgetPaise)));
    setMemberInputs(
      Object.fromEntries(
        data.budget.memberLimits
          .filter((limit) => limit.limitPaise > 0)
          .map((limit) => [
            limit.userId,
            formatRupeeInput(paiseToRupees(limit.limitPaise)),
          ]),
      ),
    );
  }, [data?.budget?.id, data?.budget?.updatedAt]);

  const limitsSetCount = useMemo(() => {
    if (!isAdmin) {
      return data?.memberUsage.filter((member) => (member.limitPaise ?? 0) > 0).length ?? 0;
    }
    return Object.values(memberInputs).filter(
      (value) => (parseBudgetAmount(value) ?? 0) > 0,
    ).length;
  }, [memberInputs, data?.memberUsage, isAdmin]);
  const members = data?.memberUsage ?? [];

  const save = async () => {
    const totalBudgetPaise = parseBudgetAmount(totalInput);
    if (totalBudgetPaise === null || totalBudgetPaise < 1) {
      setActionError(t('errors.budgetAmountInvalid'));
      return;
    }
    const memberLimits: { userId: string; limitPaise: number }[] = [];
    for (const [userId, value] of Object.entries(memberInputs)) {
      if (!value.trim()) continue;
      const limitPaise = parseBudgetAmount(value);
      if (limitPaise === null) {
        setActionError(t('errors.budgetAmountInvalid'));
        return;
      }
      if (limitPaise === 0) continue;
      memberLimits.push({ userId, limitPaise });
    }

    setSaving(true);
    setActionError('');
    setStatusMessage('');
    try {
      await saveBudget({ month, year, totalBudgetPaise, memberLimits });
      refresh();
      setStatusMessage(t('budget.saved'));
    } catch (saveError) {
      setActionError(friendlyError(saveError, t));
    } finally {
      setSaving(false);
    }
  };

  const copyPrevious = async () => {
    setSaving(true);
    setActionError('');
    setStatusMessage('');
    try {
      await copyPreviousBudget(month, year);
      refresh();
      setStatusMessage(t('budget.copied'));
    } catch (copyError) {
      setActionError(friendlyError(copyError, t));
    } finally {
      setSaving(false);
    }
  };

  const usageStatus = data?.status ?? 'ok';
  const statusColor = getStatusColor(usageStatus);
  const previousMonth = month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
  const hasPreviousMonthBudget =
    data?.suggestedFrom?.month === previousMonth.month &&
    data?.suggestedFrom?.year === previousMonth.year;

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <CompactHero
        title={t('budget.title')}
        subtitle={formatMonth(month, year, locale)}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.back')}
      />
      <HeroBody>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={loading && Boolean(data)} onRefresh={refresh} />
          }
          keyboardShouldPersistTaps="handled"
        >
          {error ? (
            <AppCard style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
              <PrimaryButton label={t('common.retry')} onPress={refresh} />
            </AppCard>
          ) : null}
          {loading && !data ? (
            <SkeletonPlaceholder lines={5} />
          ) : data?.budget ? (
            <AppCard style={styles.summaryCard}>
              <View style={styles.summaryHeading}>
                <View style={styles.summaryCopy}>
                  <Text style={styles.summaryLabel}>{t('budget.spent')}</Text>
                  <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
                    {formatPaise(data.spentPaise, locale)}
                  </Text>
                </View>
                <View style={styles.summaryCopy}>
                  <Text style={styles.summaryLabel}>{t('budget.total')}</Text>
                  <Text style={styles.summaryTotal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatPaise(data.budget.totalBudgetPaise, locale)}
                  </Text>
                </View>
              </View>
              <ProgressBar
                progress={Math.min((data.percentUsed ?? 0) / 100, 1)}
                color={statusColor}
                style={styles.progress}
              />
              <View style={styles.summaryFooter}>
                <Text style={styles.percentText}>
                  {t('budget.percentUsed', { percent: data.percentUsed ?? 0 })}
                </Text>
                <Text style={[styles.remainingText, { color: statusColor }]}>
                  {t('budget.remaining')}: {formatPaise(data.remainingPaise ?? 0, locale)}
                </Text>
              </View>
            </AppCard>
          ) : (
            <AppCard>
              <EmptyState
                title={t(isAdmin ? 'budget.emptyAdminTitle' : 'budget.emptyMemberTitle')}
                description={t('budget.emptyDescription')}
              />
              {data?.suggestedFrom && isAdmin ? (
                <View style={styles.suggestion}>
                  <Text style={styles.suggestionText}>
                    {t('budget.suggestedFrom', {
                      month: formatMonth(data.suggestedFrom.month, data.suggestedFrom.year, locale),
                    })}
                  </Text>
                  <Text style={styles.suggestionAmount}>
                    {formatPaise(data.suggestedFrom.totalBudgetPaise, locale)}
                  </Text>
                </View>
              ) : null}
            </AppCard>
          )}

          {isAdmin ? (
            <>
              <SectionTitle title={t('budget.manage')} />
              <AppCard style={styles.formCard}>
                <AppTextInput
                  label={t('budget.totalBudget')}
                  value={totalInput}
                  onChangeText={(value) => setTotalInput(formatRupeeInput(value))}
                  keyboardType="decimal-pad"
                  editable={!saving}
                />
                <SectionTitle title={t('budget.memberLimits')} titleStyle={styles.subsectionTitle} />
                <Text style={styles.limitsSummary}>
                  {t('budget.limitsSet', { count: limitsSetCount })}
                </Text>
                {members.length ? (
                  members.map((member) => {
                    const limitValue = memberInputs[member.userId] ?? '';
                    const limitPaise = parseBudgetAmount(limitValue) ?? 0;
                    const hasLimit = limitPaise > 0;

                    return (
                      <View
                        key={member.userId}
                        style={[
                          styles.memberInputRow,
                          hasLimit && styles.memberInputRowSet,
                        ]}
                      >
                        <Avatar
                          name={member.name}
                          imageUri={member.avatar}
                          size="sm"
                        />
                        <Text style={styles.memberName} numberOfLines={2}>
                          {member.name}
                        </Text>
                        <AppTextInput
                          accessibilityLabel={t('budget.memberLimitFor', {
                            member: member.name,
                          })}
                          value={limitValue}
                          onChangeText={(value) =>
                            setMemberInputs((previous) => ({
                              ...previous,
                              [member.userId]: formatRupeeInput(value),
                            }))
                          }
                          onEndEditing={() =>
                            setMemberInputs((previous) => {
                              const value = previous[member.userId] ?? '';
                              if (parseBudgetAmount(value) !== 0) return previous;
                              return { ...previous, [member.userId]: '' };
                            })
                          }
                          keyboardType="decimal-pad"
                          placeholder={t('budget.noLimit')}
                          placeholderTextColor={appColors.secondaryText}
                          left={<PaperTextInput.Affix text="₹" />}
                          contentStyle={styles.limitInputContent}
                          editable={!saving}
                          style={styles.limitInput}
                          outlineStyle={[
                            styles.limitInputOutline,
                            hasLimit && styles.limitInputOutlineSet,
                          ]}
                        />
                        {hasLimit ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('budget.clearMemberLimit', {
                              member: member.name,
                            })}
                            onPress={() =>
                              setMemberInputs((previous) => ({
                                ...previous,
                                [member.userId]: '',
                              }))
                            }
                            disabled={saving}
                            style={styles.clearLimitButton}
                          >
                            <MaterialCommunityIcons
                              name="close"
                              size={iconSizes.small}
                              color={appColors.secondaryText}
                            />
                          </Pressable>
                        ) : (
                          <View style={styles.clearLimitButton} />
                        )}
                      </View>
                    );
                  })
                ) : (
                  <Text style={styles.mutedText}>{t('budget.noMembers')}</Text>
                )}
                {hasPreviousMonthBudget ? (
                  <PrimaryButton
                    label={t('budget.copyPrevious')}
                    onPress={() => void copyPrevious()}
                    disabled={saving}
                    icon="content-copy"
                  />
                ) : null}
              </AppCard>
            </>
          ) : data?.budget ? (
            <AppCard>
              <SectionTitle title={t('budget.memberLimits')} />
              {data.memberUsage.length ? (
                <>
                  <Text style={styles.limitsSummary}>
                    {t('budget.limitsSet', { count: limitsSetCount })}
                  </Text>
                  {data.memberUsage.map((member) => (
                    <View key={member.userId} style={styles.memberUsage}>
                      <View style={styles.memberUsageTop}>
                        <Avatar name={member.name} imageUri={member.avatar} size="sm" />
                        <Text style={styles.memberName} numberOfLines={2}>
                          {member.name}
                        </Text>
                        <Text style={styles.limitReadOnly} numberOfLines={1}>
                          {member.limitPaise !== null && member.limitPaise > 0
                            ? formatPaise(member.limitPaise, locale)
                            : t('budget.noLimit')}
                        </Text>
                      </View>
                      <Text style={styles.memberUsageAmount}>
                        {t('budget.spent')}: {formatPaise(member.spentPaise, locale)}
                      </Text>
                      {member.limitPaise !== null && member.limitPaise > 0 ? (
                        <ProgressBar
                          progress={Math.min(member.percentUsed / 100, 1)}
                          color={getStatusColor(member.status)}
                          style={styles.progress}
                        />
                      ) : null}
                    </View>
                  ))}
                </>
              ) : (
                <Text style={styles.mutedText}>{t('budget.noMemberLimits')}</Text>
              )}
            </AppCard>
          ) : null}
        </ScrollView>
        {isAdmin ? (
          <View
            style={[
              styles.saveBar,
              { paddingBottom: Math.max(insets.bottom, spacing.md) },
            ]}
          >
            {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
            {statusMessage ? <Text style={styles.successText}>{statusMessage}</Text> : null}
            <PrimaryButton
              label={t('budget.save')}
              onPress={() => void save()}
              loading={saving}
              disabled={saving}
            />
          </View>
        ) : null}
      </HeroBody>
    </ScreenContainer>
  );
}

function parseBudgetAmount(input: string): number | null {
  const normalized = input.replace(/[₹,\s]/g, '');
  if (!/^\d+(?:\.\d{0,2})?$/.test(normalized)) return null;
  const [rupeesText, paiseText = ''] = normalized.split('.');
  const paise = Number(rupeesText) * 100 + Number(paiseText.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

function paiseToRupees(amountPaise: number): string {
  return `${Math.floor(amountPaise / 100)}.${(amountPaise % 100).toString().padStart(2, '0')}`;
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

function getLocale(language: string): string {
  const baseLanguage = language.split('-')[0];
  if (baseLanguage === 'hi') return 'hi-IN';
  if (baseLanguage === 'gu') return 'gu-IN';
  return 'en-IN';
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: componentSizes.buttonHeight + spacing.xxl,
  },
  summaryCard: { gap: spacing.md },
  summaryHeading: { flexDirection: 'row', gap: spacing.lg },
  summaryCopy: { flex: 1, gap: spacing.xs },
  summaryLabel: { color: appColors.secondaryText, fontSize: typography.caption },
  summaryAmount: { color: appColors.text, fontSize: typography.title, fontWeight: '800' },
  summaryTotal: { color: appColors.primary, fontSize: typography.title, fontWeight: '800' },
  progress: { height: dashboardLayout.progressHeight, borderRadius: radii.pill },
  summaryFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  percentText: { color: appColors.secondaryText, fontSize: typography.body },
  remainingText: { fontSize: typography.body, fontWeight: '700' },
  suggestion: { gap: spacing.xs, paddingHorizontal: spacing.md },
  suggestionText: { color: appColors.secondaryText, fontSize: typography.body },
  suggestionAmount: { color: appColors.text, fontSize: typography.title, fontWeight: '700' },
  formCard: { gap: spacing.md },
  subsectionTitle: { fontSize: typography.body },
  memberInputRow: {
    minHeight: componentSizes.touchTarget + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginHorizontal: -spacing.md,
    borderRadius: radii.field,
  },
  memberInputRowSet: { backgroundColor: appColors.accentTint },
  memberName: { flex: 1, minWidth: 0, color: appColors.text, fontSize: typography.body },
  limitInput: {
    width: 120,
    height: componentSizes.historySearchHeight,
    flexShrink: 0,
    paddingHorizontal: spacing.xs,
    fontSize: typography.caption,
    textAlign: 'right',
  },
  limitInputContent: { textAlign: 'right', paddingHorizontal: spacing.xs },
  limitInputOutline: { borderRadius: radii.field, borderColor: appColors.outline },
  limitInputOutlineSet: { borderColor: appColors.primary },
  clearLimitButton: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  limitsSummary: { color: appColors.secondaryText, fontSize: typography.caption },
  memberUsage: { gap: spacing.sm, paddingVertical: spacing.sm },
  memberUsageTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  memberUsageAmount: { color: appColors.secondaryText, fontSize: typography.caption },
  limitReadOnly: { width: 120, color: appColors.text, fontSize: typography.body, textAlign: 'right' },
  saveBar: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: appColors.outline,
    backgroundColor: appColors.surface,
  },
  mutedText: { color: appColors.secondaryText, fontSize: typography.body },
  errorCard: { gap: spacing.md },
  errorText: { color: appColors.danger, fontSize: typography.body },
  successText: { color: appColors.success, fontSize: typography.body },
});
