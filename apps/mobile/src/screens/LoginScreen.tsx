import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Constants from 'expo-constants';
import { StyleSheet, View } from 'react-native';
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

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { login, googleLogin, authError, clearAuthError } = useAuth();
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
      if (hasCode(submitError, 'EMAIL_NOT_VERIFIED')) {
        navigation.navigate('VerifyEmail', { email: email.trim() });
        return;
      }
      setError(friendlyError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  const visibleError = error || authError;

  return (
    <ScrollScreen
      hero={
        <CompactHero
          title={t('auth.welcomeBack')}
          subtitle={t('auth.loginSubtitle')}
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
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.dividerText}>{t('auth.or')}</Text>
        <View style={styles.line} />
      </View>
      {Constants.executionEnvironment === 'storeClient' ? (
        <Text style={styles.notice}>{t('auth.googleExpoGoNotice')}</Text>
      ) : null}
      <SecondaryButton
        label={t('auth.continueWithGoogle')}
        icon="google"
        onPress={() => void googleLogin().catch((googleError) => setError(friendlyError(googleError, t)))}
        disabled={submitting}
      />
      <TextButton
        label={`${t('auth.noAccount')} ${t('app.register')}`}
        onPress={() => navigation.navigate('Register')}
        disabled={submitting}
        style={styles.centeredLink}
      />
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  authBody: { marginTop: spacing.xl * 2, paddingBottom: spacing.xxl },
  forgotLink: { alignSelf: 'flex-end' },
  centeredLink: { alignSelf: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  line: { flex: 1, height: 1, backgroundColor: appColors.border },
  dividerText: { color: appColors.secondaryText },
  notice: { color: appColors.secondaryText, textAlign: 'center' },
});

function hasCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}
