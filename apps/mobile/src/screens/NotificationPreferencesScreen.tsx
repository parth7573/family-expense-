import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Switch, Text } from 'react-native-paper';
import {
  AppCard,
  CompactHero,
  HeroBody,
  PrimaryButton,
  ScreenContainer,
  SkeletonPlaceholder,
} from '../components/ui';
import type { ProfileStackParamList } from '../navigation/types';
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from '../services/api/notifications';
import type { NotificationPreferences } from '../services/api/types';
import { appColors, iconSizes, spacing, typography } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<ProfileStackParamList, 'NotificationPreferences'>;
type PreferenceGroup = keyof NotificationPreferences;

const groups: { key: PreferenceGroup; icon: keyof typeof MaterialCommunityIcons.glyphMap; tint: string }[] = [
  { key: 'expenses', icon: 'receipt-text-outline', tint: appColors.mint },
  { key: 'members', icon: 'account-group-outline', tint: appColors.lavender },
  { key: 'budget', icon: 'wallet-outline', tint: appColors.butter },
  { key: 'documents', icon: 'file-document-outline', tint: appColors.sky },
  { key: 'reports', icon: 'chart-box-outline', tint: appColors.peach },
];

export function NotificationPreferencesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingGroup, setSavingGroup] = useState<PreferenceGroup | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPreferences(await getNotificationPreferences());
    } catch (loadError) {
      setError(friendlyError(loadError, t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setGroup = async (group: PreferenceGroup, enabled: boolean) => {
    if (!preferences || savingGroup) return;
    const previous = preferences;
    const next = { ...preferences, [group]: enabled };
    setPreferences(next);
    setSavingGroup(group);
    setError('');
    try {
      setPreferences(await saveNotificationPreferences(next));
    } catch (saveError) {
      setPreferences(previous);
      setError(friendlyError(saveError, t));
    } finally {
      setSavingGroup(null);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <CompactHero
        title={t('notifications.preferencesTitle')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.back')}
      />
      <HeroBody>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={loading && Boolean(preferences)} onRefresh={() => void refresh()} />}
        >
          <AppCard>
            <Text style={styles.description}>{t('notifications.preferencesDescription')}</Text>
          </AppCard>
          {error ? (
            <AppCard>
              <Text style={styles.error}>{error}</Text>
              {!preferences ? <PrimaryButton label={t('common.retry')} onPress={() => void refresh()} /> : null}
            </AppCard>
          ) : null}
          {loading && !preferences ? (
            <AppCard>
              <SkeletonPlaceholder lines={5} />
            </AppCard>
          ) : preferences ? (
            <AppCard>
              {groups.map((group, index) => (
                <View key={group.key}>
                  {index ? <View style={styles.divider} /> : null}
                  <View style={styles.row}>
                    <View style={[styles.icon, { backgroundColor: group.tint }]}>
                      <MaterialCommunityIcons
                        name={group.icon}
                        size={iconSizes.medium}
                        color={appColors.text}
                      />
                    </View>
                    <Text style={styles.label}>{t(`notifications.groups.${group.key}`)}</Text>
                    <Switch
                      value={preferences[group.key]}
                      onValueChange={(value) => void setGroup(group.key, value)}
                      disabled={Boolean(savingGroup)}
                      color={appColors.primary}
                      accessibilityLabel={t(`notifications.groups.${group.key}`)}
                    />
                  </View>
                </View>
              ))}
            </AppCard>
          ) : null}
        </ScrollView>
      </HeroBody>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  description: { color: appColors.secondaryText, fontSize: typography.body, lineHeight: 24 },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  divider: { height: 1, backgroundColor: appColors.border },
  error: { color: appColors.danger, fontSize: typography.body },
});
