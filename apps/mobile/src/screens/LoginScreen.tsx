import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  CompactHero,
  CompactHeroBody,
  PrimaryButton,
  ScreenContainer,
  TextButton,
} from '../components/ui';
import type { AuthStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, spacing } from '../theme/theme';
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

  const visibleError = error || authError;

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <CompactHero
          title={t('auth.welcomeBack')}
          subtitle={t('auth.loginSubtitle')}
        />
        <CompactHeroBody style={styles.authBody}>
          <AppCard>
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
            autoComplete="password"
            textContentType="password"
            disabled={submitting}
          />
          <TextButton
            label={t('auth.forgotPassword')}
            onPress={() => navigation.navigate('ForgotPassword')}
            disabled={submitting}
            style={styles.forgotLink}
          />
          {visibleError ? <Text style={{ color: appColors.danger }}>{visibleError}</Text> : null}
          <PrimaryButton
            label={submitting ? t('auth.signingIn') : t('app.login')}
            onPress={submit}
            loading={submitting}
            disabled={submitting}
          />
          </AppCard>
          <TextButton
            label={`${t('auth.noAccount')} ${t('app.register')}`}
            onPress={() => navigation.navigate('Register')}
            disabled={submitting}
            style={styles.centeredLink}
          />
        </CompactHeroBody>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  authBody: {
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  forgotLink: { alignSelf: 'flex-end' },
  centeredLink: { alignSelf: 'center' },
});
