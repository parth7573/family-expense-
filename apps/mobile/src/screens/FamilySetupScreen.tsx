import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native-paper';
import {
  AppCard,
  HeaderHero,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  TextButton,
} from '../components/ui';
import type { FamilyStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, spacing } from '../theme/theme';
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
    <ScreenContainer hero>
      <HeaderHero title={t('family.setupTitle')} subtitle={t('family.setupDescription')}>
        <AppCard>
          <MaterialCommunityIcons name="home-group" size={32} color={appColors.primary} />
          <Text variant="titleLarge" style={{ color: appColors.text, fontWeight: '700' }}>
            {t('family.createOption')}
          </Text>
          <Text variant="bodyLarge" style={{ color: appColors.secondaryText }}>
            {t('family.createOptionDescription')}
          </Text>
          <PrimaryButton
            label={t('family.createOption')}
            onPress={() => navigation.navigate('CreateFamily')}
          />
        </AppCard>
        <AppCard>
          <MaterialCommunityIcons
            name="account-multiple-plus-outline"
            size={32}
            color={appColors.primary}
          />
          <Text variant="titleLarge" style={{ color: appColors.text, fontWeight: '700' }}>
            {t('family.joinOption')}
          </Text>
          <Text variant="bodyLarge" style={{ color: appColors.secondaryText }}>
            {t('family.joinOptionDescription')}
          </Text>
          <SecondaryButton
            label={t('family.joinOption')}
            onPress={() => navigation.navigate('JoinFamily')}
          />
        </AppCard>
        {error ? <Text style={{ color: appColors.danger }}>{error}</Text> : null}
        <TextButton
          label={t('profile.logout')}
          onPress={handleLogout}
          loading={loggingOut}
          disabled={loggingOut}
          style={{ alignSelf: 'center', marginTop: spacing.sm }}
        />
      </HeaderHero>
    </ScreenContainer>
  );
}
