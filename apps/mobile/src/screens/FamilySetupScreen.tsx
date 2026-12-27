import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  AppCard,
  CompactHero,
  PrimaryButton,
  ScreenContainer,
  TextButton,
} from '../components/ui';
import type { FamilyStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, iconSizes, spacing, typography } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<FamilyStackParamList, 'FamilySetup'>;

export function FamilySetupScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setError('');
    setLoggingOut(true);
    try {
      await logout();
    } catch (logoutError) {
      setError(friendlyError(logoutError, t));
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <CompactHero
          title={t('family.setupTitle')}
          subtitle={t('family.setupSubtitle')}
        />
        <View style={styles.cards}>
        <AppCard style={styles.optionCard}>
          <MaterialCommunityIcons name="home-group" size={iconSizes.large} color={appColors.primary} />
          <View style={styles.copy}>
            <Text style={styles.title}>{t('family.createOption')}</Text>
            <Text style={styles.optionDescription}>{t('family.createOptionDescription')}</Text>
          </View>
          <PrimaryButton
            label={t('family.createOption')}
            onPress={() => navigation.navigate('CreateFamily')}
          />
        </AppCard>
        <AppCard style={styles.optionCard}>
          <MaterialCommunityIcons
            name="account-multiple-plus-outline"
            size={iconSizes.large}
            color={appColors.primary}
          />
          <View style={styles.copy}>
            <Text style={styles.title}>{t('family.joinOption')}</Text>
            <Text style={styles.optionDescription}>{t('family.joinOptionDescription')}</Text>
          </View>
          <PrimaryButton
            label={t('family.joinOption')}
            onPress={() => navigation.navigate('JoinFamily')}
          />
        </AppCard>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TextButton
          label={t('profile.logout')}
          onPress={handleLogout}
          loading={loggingOut}
          disabled={loggingOut}
          style={styles.logout}
        />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  cards: { flexGrow: 1, gap: spacing.md, paddingHorizontal: spacing.screen, paddingTop: spacing.xxl, paddingBottom: spacing.xl },
  optionCard: { flex: 1, justifyContent: 'center' },
  copy: { gap: spacing.sm },
  title: { color: appColors.text, fontSize: typography.title, fontWeight: '700' },
  optionDescription: { color: appColors.secondaryText, fontSize: typography.body, lineHeight: typography.body + spacing.sm },
  error: { color: appColors.danger },
  logout: { alignSelf: 'center', marginTop: spacing.sm },
});
