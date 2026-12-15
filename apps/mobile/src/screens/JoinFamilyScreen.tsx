import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Text, TextInput } from 'react-native-paper';
import { FormScreen } from '../components/FormScreen';
import { joinFamily } from '../services/api/families';
import { useAuth } from '../store/AuthContext';
import { friendlyError } from '../utils/friendlyError';

export function JoinFamilyScreen() {
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    const code = inviteCode.trim().toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      return setError(t('errors.inviteCodeInvalid'));
    }

    setSubmitting(true);
    try {
      await joinFamily(code);
      await refreshProfile();
    } catch (submitError) {
      setError(friendlyError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormScreen>
      <Text variant="headlineLarge">{t('family.joinTitle')}</Text>
      <Text variant="bodyLarge">{t('family.joinDescription')}</Text>
      <TextInput
        mode="outlined"
        label={t('family.inviteCode')}
        value={inviteCode}
        onChangeText={(value) => setInviteCode(value.replace(/\s/g, '').toUpperCase())}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={8}
        accessibilityLabel={t('family.inviteCode')}
        disabled={submitting}
      />
      {error ? <Text style={{ color: '#B3261E' }}>{error}</Text> : null}
      <Button mode="contained" onPress={submit} loading={submitting} disabled={submitting}>
        {submitting ? t('family.joining') : t('family.joinOption')}
      </Button>
    </FormScreen>
  );
}
