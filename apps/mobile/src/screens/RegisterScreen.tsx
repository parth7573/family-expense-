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
  SecondaryButton,
  TextButton,
} from '../components/ui';
import type { AuthStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, spacing } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { register, loginWithGoogle, clearAuthError } = useAuth();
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

  const handleGoogleSignIn = async () => {
    setError('');
    clearAuthError();
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (googleError) {
      setError(friendlyError(googleError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollScreen
      hero={
        <CompactHero
          title={t('auth.createAccount')}
          subtitle={t('auth.registerSubtitle')}
          onBack={() => navigation.goBack()}
          backAccessibilityLabel={t('common.back')}
        />
      }
      bodyStyle={styles.authBody}
    >
      <AppCard>
          <AppTextInput
            label={t('auth.name')}
            value={name}
            onChangeText={setName}
            autoComplete="name"
            textContentType="name"
            disabled={submitting}
          />
          <AppTextInput
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            disabled={submitting}
          />
          <AppTextInput
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            disabled={submitting}
          />
          <Text variant="bodyLarge" style={{ color: appColors.secondaryText }}>
            {t('auth.passwordHint')}
          </Text>
          <AppTextInput
            label={t('auth.confirmPassword')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            disabled={submitting}
          />
          {error ? <Text style={{ color: appColors.danger }}>{error}</Text> : null}
          <PrimaryButton
            label={submitting ? t('auth.creatingAccount') : t('auth.createAccount')}
            onPress={submit}
            loading={submitting}
            disabled={submitting}
          />
          <Text style={styles.orDivider}>{t('common.or')}</Text>
          <SecondaryButton
            label={t('auth.continueWithGoogle')}
            icon="google"
            onPress={() => void handleGoogleSignIn()}
            disabled={submitting}
          />
      </AppCard>
      <TextButton
        label={`${t('auth.alreadyAccount')} ${t('app.login')}`}
        onPress={() => navigation.navigate('Login')}
        disabled={submitting}
        style={styles.centeredLink}
      />
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  authBody: { marginTop: spacing.xl * 2, paddingBottom: spacing.xxl },
  orDivider: { textAlign: 'center', color: appColors.secondaryText },
  centeredLink: { alignSelf: 'center' },
});
