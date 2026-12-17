import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native-paper';
import { AppTextInput, HeaderHero, PrimaryButton, ScreenContainer } from '../components/ui';
import type { FamilyStackParamList } from '../navigation/types';
import { joinFamily } from '../services/api/families';
import { useAuth } from '../store/AuthContext';
import { appColors } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<FamilyStackParamList, 'JoinFamily'>;

export function JoinFamilyScreen({ navigation }: Props) {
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
    <ScreenContainer hero>
      <HeaderHero
        title={t('family.joinTitle')}
        subtitle={t('family.joinDescription')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
      >
        <AppTextInput
          label={t('family.inviteCode')}
          value={inviteCode}
          onChangeText={(value) => setInviteCode(value.replace(/\s/g, '').toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
          accessibilityLabel={t('family.inviteCode')}
          disabled={submitting}
        />
        {error ? <Text style={{ color: appColors.danger }}>{error}</Text> : null}
        <PrimaryButton
          label={submitting ? t('family.joining') : t('family.joinOption')}
          onPress={submit}
          loading={submitting}
          disabled={submitting}
        />
      </HeaderHero>
    </ScreenContainer>
  );
}
