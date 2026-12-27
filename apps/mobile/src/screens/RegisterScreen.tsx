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

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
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
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <CompactHero
          title={t('auth.createAccount')}
          subtitle={t('auth.registerSubtitle')}
          onBack={() => navigation.goBack()}
          backAccessibilityLabel={t('common.back')}
        />
        <CompactHeroBody style={styles.authBody}>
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
          </AppCard>
          <TextButton
            label={`${t('auth.alreadyAccount')} ${t('app.login')}`}
            onPress={() => navigation.navigate('Login')}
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
  centeredLink: { alignSelf: 'center' },
});
