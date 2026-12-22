import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppCard,
  AppTextInput,
  Avatar,
  CompactHero,
  CompactHeroBody,
  ListRow,
  PrimaryButton,
  ScreenContainer,
  SkeletonPlaceholder,
  TextButton,
} from '../components/ui';
import type { ProfileStackParamList } from '../navigation/types';
import { createAllowance, getAllowance, updateAllowance } from '../services/api/allowances';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  componentSizes,
  shadows,
  spacing,
  typography,
} from '../theme/theme';
import { formatRupeeInput, parseRupeesToPaise } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<ProfileStackParamList, 'CreateAllowance'>;
type DateField = 'start' | 'end';

export function CreateAllowanceScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { family } = useAuth();
  const allowanceId = route.params?.allowanceId;
  const isEditing = Boolean(allowanceId);
  const [name, setName] = useState('');
  const [memberUserId, setMemberUserId] = useState('');
  const [amount, setAmount] = useState('');
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [dateField, setDateField] = useState<DateField | null>(null);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const members = family?.members ?? [];

  useEffect(() => {
    if (!allowanceId) return;
    let active = true;
    void getAllowance(allowanceId)
      .then(({ allowance }) => {
        if (!active) return;
        setName(allowance.name);
        setMemberUserId(allowance.memberUserId);
        if (allowance.endDate) setEndDate(dateFromApi(allowance.endDate));
      })
      .catch((loadError: unknown) => {
        if (active) setError(friendlyError(loadError, t));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [allowanceId, t]);

  const handleDateChange = (event: DateTimePickerEvent, value?: Date) => {
    if (event.type === 'set' && value && dateField) {
      if (dateField === 'start') setStartDate(value);
      else setEndDate(value);
    }
    if (Platform.OS === 'android' || event.type === 'dismissed') setDateField(null);
  };

  const save = async () => {
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 80) {
      setError(t('errors.required'));
      return;
    }
    if (!isEditing && !memberUserId) {
      setError(t('allowances.selectMember'));
      return;
    }
    const amountPaise = parseRupeesToPaise(amount);
    if (!isEditing && (amountPaise === null || amountPaise < 1)) {
      setError(t('errors.invalidAmount'));
      return;
    }
    if (endDate && endDate < startDate) {
      setError(t('errors.dateRange'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (allowanceId) {
        await updateAllowance(allowanceId, {
          name: cleanName,
          endDate: endDate ? toApiDate(endDate) : null,
        });
      } else {
        await createAllowance({
          memberUserId,
          name: cleanName,
          amountPaise: amountPaise ?? 0,
          startDate: toApiDate(startDate),
          ...(endDate ? { endDate: toApiDate(endDate) } : {}),
        });
      }
      navigation.goBack();
    } catch (saveError) {
      setError(friendlyError(saveError, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <View style={styles.screen}>
        <CompactHero
          title={t(isEditing ? 'allowances.editTitle' : 'allowances.createTitle')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.back')}
        />
        <CompactHeroBody>
          {loading ? (
            <View style={styles.loadingContent}>
              <AppCard><SkeletonPlaceholder lines={4} /></AppCard>
            </View>
          ) : (
            <>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
              >
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <AppCard>
                  {!isEditing ? (
                    <>
                      <Text style={styles.label}>{t('allowances.member')}</Text>
                      {members.map((member, index) => (
                        <View key={member.memberId}>
                          {index > 0 ? <View style={styles.divider} /> : null}
                          <ListRow
                            minHeight={componentSizes.buttonHeight}
                            title={member.name}
                            subtitle={member.role === 'admin' ? t('family.admin') : t('family.member')}
                            leading={<Avatar name={member.name} imageUri={member.profileImage} size="sm" />}
                            right={
                              memberUserId === member.userId ? (
                                <MaterialCommunityIcons name="check-circle" size={24} color={appColors.primary} />
                              ) : undefined
                            }
                            onPress={() => setMemberUserId(member.userId)}
                          />
                        </View>
                      ))}
                    </>
                  ) : null}
                  <AppTextInput
                    label={t('allowances.name')}
                    value={name}
                    onChangeText={setName}
                    maxLength={80}
                    editable={!saving}
                  />
                  {!isEditing ? (
                    <AppTextInput
                      label={t('allowances.initialAmount')}
                      value={amount}
                      onChangeText={(value) => setAmount(formatRupeeInput(value))}
                      keyboardType="decimal-pad"
                      editable={!saving}
                    />
                  ) : null}
                  <DateRow
                    label={t('allowances.startDate')}
                    value={formatLocalDate(startDate, i18n.language)}
                    onPress={() => setDateField('start')}
                    clearLabel={t('common.remove')}
                  />
                  <DateRow
                    label={t('allowances.endDate')}
                    value={endDate ? formatLocalDate(endDate, i18n.language) : t('allowances.noEndDate')}
                    onPress={() => setDateField('end')}
                    onClear={endDate ? () => setEndDate(null) : undefined}
                    clearLabel={t('allowances.noEndDate')}
                  />
                </AppCard>
                {dateField && Platform.OS === 'ios' ? (
                  <AppCard style={styles.dateCard}>
                    <DateTimePicker
                      value={dateField === 'start' ? startDate : endDate ?? startDate}
                      mode="date"
                      display="spinner"
                      onChange={handleDateChange}
                    />
                    <PrimaryButton label={t('common.done')} onPress={() => setDateField(null)} />
                  </AppCard>
                ) : null}
                {dateField && Platform.OS === 'android' ? (
                  <DateTimePicker
                    value={dateField === 'start' ? startDate : endDate ?? startDate}
                    mode="date"
                    onChange={handleDateChange}
                  />
                ) : null}
              </ScrollView>
              <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
                <PrimaryButton
                  label={t('allowances.save')}
                  onPress={() => void save()}
                  loading={saving}
                  disabled={saving}
                />
              </View>
            </>
          )}
        </CompactHeroBody>
      </View>
    </ScreenContainer>
  );
}

function DateRow({
  label,
  value,
  onPress,
  onClear,
  clearLabel,
}: {
  label: string;
  value: string;
  onPress: () => void;
  onClear?: () => void;
  clearLabel?: string;
}) {
  return (
    <View style={styles.dateRow}>
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.datePressable}>
        <View style={styles.dateCopy}>
          <Text style={styles.label} numberOfLines={1}>{label}</Text>
          <Text style={styles.dateValue} numberOfLines={1}>{value}</Text>
        </View>
        <MaterialCommunityIcons name="calendar-month-outline" size={24} color={appColors.primary} />
      </Pressable>
      {onClear ? (
        <TextButton
          label={clearLabel ?? ''}
          onPress={onClear}
          textColor={appColors.secondaryText}
        />
      ) : null}
    </View>
  );
}

function toApiDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function dateFromApi(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function formatLocalDate(date: Date, language: string): string {
  const locale = language === 'hi' ? 'hi-IN' : language === 'gu' ? 'gu-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  scroll: { flex: 1 },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  loadingContent: { paddingHorizontal: spacing.screen, paddingTop: spacing.sm },
  label: { color: appColors.secondaryText, fontSize: typography.caption, fontWeight: '700' },
  divider: { height: componentSizes.divider, backgroundColor: appColors.border },
  dateRow: {
    minHeight: componentSizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  datePressable: { flex: 1, minHeight: componentSizes.buttonHeight, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dateCopy: { flex: 1, gap: spacing.xs },
  dateValue: { color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  dateCard: { padding: spacing.md },
  footer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: appColors.surface,
    borderTopWidth: componentSizes.divider,
    borderTopColor: appColors.border,
    ...shadows.footer,
  },
  error: { color: appColors.danger, fontSize: typography.body, paddingHorizontal: spacing.screen },
});
