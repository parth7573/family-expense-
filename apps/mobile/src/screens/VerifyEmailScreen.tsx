import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import {
  AppCard,
  CompactHero,
  PrimaryButton,
  ScrollScreen,
  SecondaryButton,
  TextButton,
} from '../components/ui';
import type { AuthStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, spacing, typography } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<AuthStackParamList, 'VerifyEmail'>;

export function VerifyEmailScreen({ route }: Props) {
  const { t } = useTranslation();
  const { verifyEmail, resendVerification, logout } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const checkVerified = async () => {
    setBusy(true);
    setError('');
    try {
      await verifyEmail();
    } catch (verifyError) {
      setError(friendlyError(verifyError, t));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cooldown) return;
    setBusy(true);
    setError('');
    try {
      await resendVerification();
      setCooldown(60);
    } catch (resendError) {
      setError(friendlyError(resendError, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollScreen
      hero={
        <CompactHero
          title={t('auth.verifyTitle')}
          subtitle={t('auth.verifySubtitle')}
        />
      }
      bodyStyle={styles.body}
    >
      <AppCard>
        <Text style={styles.message}>
          {t('auth.verifyMessage', { email: route.params.email })}
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label={t('auth.iHaveVerified')} onPress={() => void checkVerified()} loading={busy} disabled={busy} />
        <SecondaryButton label={cooldown ? t('auth.resendCooldown', { seconds: cooldown }) : t('auth.resendEmail')} onPress={() => void resend()} disabled={busy || cooldown > 0} />
        <TextButton label={t('auth.useDifferentEmail')} onPress={() => void logout()} disabled={busy} style={styles.link} />
      </AppCard>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.xxl },
  message: { color: appColors.text, fontSize: typography.body, lineHeight: 24 },
  error: { color: appColors.danger, fontSize: typography.body },
  link: { alignSelf: 'center' },
});
