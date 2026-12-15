import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Text, TextInput } from 'react-native-paper';
import { FormScreen } from '../components/FormScreen';
import { useAuth } from '../store/AuthContext';
import { friendlyError } from '../utils/friendlyError';

export function RegisterScreen() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      return setError(t('errors.required'));
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError(t('errors.invalidEmail'));
    }
    if (password.length < 6) return setError(t('errors.passwordShort'));
    if (password !== confirmPassword) return setError(t('errors.passwordMismatch'));

    setSubmitting(true);
    try {
      await register(name, email, password);
    } catch (submitError) {
      setError(friendlyError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormScreen>
      <Text variant="headlineLarge">{t('auth.createAccount')}</Text>
      <TextInput
        mode="outlined"
        label={t('auth.name')}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        disabled={submitting}
      />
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
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
      />
      <Text variant="bodySmall">{t('auth.passwordHint')}</Text>
      <TextInput
        mode="outlined"
        label={t('auth.confirmPassword')}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
      />
      {error ? <Text style={{ color: '#B3261E' }}>{error}</Text> : null}
      <Button mode="contained" onPress={submit} loading={submitting} disabled={submitting}>
        {submitting ? t('auth.creatingAccount') : t('auth.createAccount')}
      </Button>
    </FormScreen>
  );
}
