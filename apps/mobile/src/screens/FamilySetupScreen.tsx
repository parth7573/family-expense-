import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Card, Text } from 'react-native-paper';
import type { FamilyStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { FormScreen } from '../components/FormScreen';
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
    <FormScreen>
      <Text variant="headlineLarge">{t('family.setupTitle')}</Text>
      <Text variant="bodyLarge">{t('family.setupDescription')}</Text>
      <View style={styles.options}>
        <Card mode="contained" onPress={() => navigation.navigate('CreateFamily')}>
          <Card.Content style={styles.card}>
            <Text variant="titleLarge">{t('family.createOption')}</Text>
            <Text variant="bodyMedium">{t('family.createOptionDescription')}</Text>
            <Button mode="contained" onPress={() => navigation.navigate('CreateFamily')}>
              {t('family.createOption')}
            </Button>
          </Card.Content>
        </Card>
        <Card mode="contained" onPress={() => navigation.navigate('JoinFamily')}>
          <Card.Content style={styles.card}>
            <Text variant="titleLarge">{t('family.joinOption')}</Text>
            <Text variant="bodyMedium">{t('family.joinOptionDescription')}</Text>
            <Button mode="outlined" onPress={() => navigation.navigate('JoinFamily')}>
              {t('family.joinOption')}
            </Button>
          </Card.Content>
        </Card>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button mode="text" onPress={handleLogout} loading={loggingOut} disabled={loggingOut}>
        {t('profile.logout')}
      </Button>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  options: { gap: 14, marginVertical: 8 },
  card: { gap: 12, paddingVertical: 8 },
  error: { color: '#B3261E' },
});
