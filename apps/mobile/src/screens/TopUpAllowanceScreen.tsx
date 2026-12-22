import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppCard,
  AppTextInput,
  CompactHero,
  CompactHeroBody,
  PrimaryButton,
  ScreenContainer,
  SkeletonPlaceholder,
} from '../components/ui';
import { useAllowanceDetail } from '../hooks/useAllowances';
import type { ProfileStackParamList } from '../navigation/types';
import { topUpAllowance } from '../services/api/allowances';
import {
  appColors,
  componentSizes,
  shadows,
  spacing,
  typography,
} from '../theme/theme';
import { formatRupeeInput, parseRupeesToPaise } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';
import { useState } from 'react';

type Props = NativeStackScreenProps<ProfileStackParamList, 'TopUpAllowance'>;

export function TopUpAllowanceScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data, loading, error: loadError, refresh } = useAllowanceDetail(route.params.allowanceId);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const amountPaise = parseRupeesToPaise(amount);

  const save = async () => {
    if (amountPaise === null || amountPaise < 1) {
      setError(t('errors.invalidAmount'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await topUpAllowance(route.params.allowanceId, {
        amountPaise,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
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
          title={t('allowances.topUpTitle')}
          subtitle={data?.allowance.name}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.back')}
        />
        <CompactHeroBody>
          {loading && !data ? (
            <View style={styles.loadingContent}>
              <AppCard><SkeletonPlaceholder lines={3} /></AppCard>
            </View>
          ) : (
            <>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.content}
                refreshControl={
                  <RefreshControl refreshing={loading && Boolean(data)} onRefresh={refresh} />
                }
                keyboardShouldPersistTaps="handled"
              >
                {loadError ? <Text style={styles.error}>{loadError}</Text> : null}
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <AppCard>
                  <AppTextInput
                    label={t('allowances.amount')}
                    value={amount}
                    onChangeText={(value) => setAmount(formatRupeeInput(value))}
                    keyboardType="decimal-pad"
                    editable={!saving}
                  />
                  <AppTextInput
                    label={t('allowances.topUpNote')}
                    value={note}
                    onChangeText={setNote}
                    maxLength={240}
                    editable={!saving}
                  />
                </AppCard>
              </ScrollView>
              <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
                <PrimaryButton
                  label={t('allowances.topUpSave')}
                  onPress={() => void save()}
                  loading={saving}
                  disabled={saving || !data}
                />
              </View>
            </>
          )}
        </CompactHeroBody>
      </View>
    </ScreenContainer>
  );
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
  footer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: appColors.surface,
    borderTopWidth: componentSizes.divider,
    borderTopColor: appColors.border,
    ...shadows.footer,
  },
  error: { color: appColors.danger, fontSize: typography.body },
});
