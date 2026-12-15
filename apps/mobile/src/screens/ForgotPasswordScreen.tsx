import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Text, TextInput } from 'react-native-paper';
import { FormScreen } from '../components/FormScreen';
import { sendPasswordReset } from '../services/api/auth';
import { friendlyError } from '../utils/friendlyError';

export function ForgotPasswordScreen() {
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
    <FormScreen>
      <Text variant="headlineLarge">{t('auth.forgotTitle')}</Text>
      <Text variant="bodyLarge">{t('auth.forgotDescription')}</Text>
      <TextInput
        mode="outlined"
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        disabled={submitting}
      />
      {error ? <Text style={{ color: '#B3261E' }}>{error}</Text> : null}
      {sent ? <Text>{t('auth.resetEmailSent')}</Text> : null}
      <Button mode="contained" onPress={submit} loading={submitting} disabled={submitting}>
        {t('auth.sendResetLink')}
      </Button>
    </FormScreen>
  );
}
