import * as Clipboard from 'expo-clipboard';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Share } from 'react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Snackbar, Text } from 'react-native-paper';
import { FormScreen } from '../components/FormScreen';
import type { FamilyStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<FamilyStackParamList, 'InviteCode'>;

export function InviteCodeScreen({ route }: Props) {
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
    <FormScreen>
      <Text variant="headlineLarge">{t('family.inviteTitle')}</Text>
      <Text variant="bodyLarge">{t('family.inviteDescription')}</Text>
      <Text
        variant="headlineLarge"
        accessibilityLabel={`${t('family.inviteCode')}: ${inviteCode}`}
        style={{ letterSpacing: 4, textAlign: 'center', paddingVertical: 18 }}
      >
        {inviteCode}
      </Text>
      <Button mode="outlined" onPress={copyCode}>
        {t('family.copyCode')}
      </Button>
      <Button mode="outlined" onPress={shareCode}>
        {t('family.shareCode')}
      </Button>
      {error ? <Text style={{ color: '#B3261E' }}>{error}</Text> : null}
      <Button
        mode="contained"
        onPress={continueToFamily}
        loading={continuing}
        disabled={continuing}
      >
        {t('common.continue')}
      </Button>
      <Snackbar visible={snackbarVisible} onDismiss={() => setSnackbarVisible(false)}>
        {t('family.copied')}
      </Snackbar>
    </FormScreen>
  );
}
