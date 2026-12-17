import * as Clipboard from 'expo-clipboard';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Share, View } from 'react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Snackbar, Text } from 'react-native-paper';
import {
  AppCard,
  HeaderHero,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../components/ui';
import type { FamilyStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, spacing, typography } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<FamilyStackParamList, 'InviteCode'>;

export function InviteCodeScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [error, setError] = useState('');
  const [continuing, setContinuing] = useState(false);
  const { inviteCode } = route.params;

  const copyCode = async () => {
    await Clipboard.setStringAsync(inviteCode);
    setSnackbarVisible(true);
  };

  const shareCode = async () => {
    await Share.share({ message: `${t('family.inviteDescription')} ${inviteCode}` });
  };

  const continueToFamily = async () => {
    setError('');
    setContinuing(true);
    try {
      await refreshProfile();
    } catch (refreshError) {
      setError(friendlyError(refreshError, t));
    } finally {
      setContinuing(false);
    }
  };

  return (
    <ScreenContainer hero>
      <HeaderHero
        title={t('family.inviteTitle')}
        subtitle={t('family.inviteDescription')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
      >
        <AppCard style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
          <MaterialCommunityIcons
            name="account-group-outline"
            size={40}
            color={appColors.primary}
          />
          <Text accessibilityLabel={`${t('family.inviteCode')}: ${inviteCode}`} style={styles.code}>
            {inviteCode}
          </Text>
          <View style={styles.actions}>
            <SecondaryButton label={t('family.copyCode')} icon="content-copy" onPress={copyCode} />
            <SecondaryButton
              label={t('family.shareCode')}
              icon="share-variant"
              onPress={shareCode}
            />
          </View>
        </AppCard>
        {error ? <Text style={{ color: appColors.danger }}>{error}</Text> : null}
        <PrimaryButton
          label={t('common.continue')}
          onPress={continueToFamily}
          loading={continuing}
          disabled={continuing}
        />
        <Snackbar visible={snackbarVisible} onDismiss={() => setSnackbarVisible(false)}>
          {t('family.copied')}
        </Snackbar>
      </HeaderHero>
    </ScreenContainer>
  );
}

const styles = {
  code: {
    color: appColors.text,
    fontSize: typography.heading,
    fontWeight: '800' as const,
    letterSpacing: spacing.sm,
    paddingVertical: spacing.md,
  },
  actions: { width: '100%', gap: spacing.sm },
};
