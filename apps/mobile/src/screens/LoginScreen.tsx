import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Snackbar, Text, TextInput } from 'react-native-paper';
import { FormScreen } from '../components/FormScreen';
import type { AuthStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { login, authError, clearAuthError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    clearAuthError();
    if (!email.trim()) return setError(t('errors.required'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError(t('errors.invalidEmail'));
    }
    if (!password) return setError(t('errors.required'));

    setSubmitting(true);
    try {
      await login(email, password);
    } catch (submitError) {
      setError(friendlyError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormScreen>
      <Text variant="headlineLarge">{t('auth.welcomeBack')}</Text>
      <TextInput
        mode="outlined"
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        disabled={submitting}
      />
      <TextInput
        mode="outlined"
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        disabled={submitting}
      />
      <Button
        mode="text"
        onPress={() => navigation.navigate('ForgotPassword')}
        disabled={submitting}
      >
        {t('auth.forgotPassword')}
      </Button>
      <Button mode="contained" onPress={submit} loading={submitting} disabled={submitting}>
        {submitting ? t('auth.signingIn') : t('app.login')}
      </Button>
      <Button mode="text" onPress={() => navigation.navigate('Register')} disabled={submitting}>
        {t('auth.noAccount')} {t('app.register')}
      </Button>
      <Snackbar
        visible={Boolean(error || authError)}
        onDismiss={() => {
          setError('');
          clearAuthError();
        }}
      >
        {error || authError}
      </Snackbar>
    </FormScreen>
  );
}
