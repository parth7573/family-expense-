import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native-paper';
import { AppTextInput, HeaderHero, PrimaryButton, ScreenContainer } from '../components/ui';
import type { AuthStackParamList } from '../navigation/types';
import { sendPasswordReset } from '../services/api/auth';
import { appColors } from '../theme/theme';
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
    <ScreenContainer hero>
      <HeaderHero
        title={t('auth.forgotTitle')}
        subtitle={t('auth.forgotDescription')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
      >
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
      </HeaderHero>
    </ScreenContainer>
  );
}
