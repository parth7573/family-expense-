import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScrollView, StyleSheet } from 'react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  CompactHero,
  CompactHeroBody,
  PrimaryButton,
  ScreenContainer,
} from '../components/ui';
import type { FamilyStackParamList } from '../navigation/types';
import { joinFamily } from '../services/api/families';
import { useAuth } from '../store/AuthContext';
import { appColors, spacing, typography } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<FamilyStackParamList, 'JoinFamily'>;

export function JoinFamilyScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    const code = inviteCode.trim().toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      return setError(t('errors.inviteCodeInvalid'));
    }

    setSubmitting(true);
    try {
      await joinFamily(code);
      await refreshProfile();
    } catch (submitError) {
      setError(friendlyError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <CompactHero
          title={t('family.joinTitle')}
          subtitle={t('family.joinSubtitle')}
          onBack={() => navigation.goBack()}
          backAccessibilityLabel={t('common.back')}
        />
        <CompactHeroBody style={styles.body}>
        <AppCard>
          <AppTextInput
            label={t('family.inviteCode')}
            value={inviteCode}
            onChangeText={(value) => setInviteCode(value.replace(/\s/g, '').toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={8}
            accessibilityLabel={t('family.inviteCode')}
            disabled={submitting}
            style={styles.codeInput}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton
            label={submitting ? t('family.joining') : t('family.joinOption')}
            onPress={submit}
            loading={submitting}
            disabled={submitting}
          />
        </AppCard>
        </CompactHeroBody>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  body: { gap: spacing.md, paddingHorizontal: spacing.screen, paddingBottom: spacing.xl },
  codeInput: { fontSize: typography.heading, fontWeight: '700', letterSpacing: spacing.md, textAlign: 'center' },
  error: { color: appColors.danger },
});
