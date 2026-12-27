import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  CompactHero,
  PrimaryButton,
  ScrollScreen,
} from '../components/ui';
import type { AuthStackParamList } from '../navigation/types';
import { sendPasswordReset } from '../services/api/auth';
import { appColors, spacing } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    setSent(false);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError(t('errors.invalidEmail'));
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (submitError) {
      setError(friendlyError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollScreen
      hero={
        <CompactHero
          title={t('auth.forgotTitle')}
          subtitle={t('auth.forgotSubtitle')}
          onBack={() => navigation.goBack()}
          backAccessibilityLabel={t('common.back')}
        />
      }
      bodyStyle={styles.authBody}
    >
      <AppCard>
          <AppTextInput
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            disabled={submitting}
          />
          {error ? <Text style={{ color: appColors.danger }}>{error}</Text> : null}
          {sent ? <Text style={{ color: appColors.success }}>{t('auth.resetEmailSent')}</Text> : null}
          <PrimaryButton
            label={t('auth.sendResetLink')}
            onPress={submit}
            loading={submitting}
            disabled={submitting}
          />
      </AppCard>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  authBody: { marginTop: spacing.xl * 2, paddingBottom: spacing.xxl },
});
