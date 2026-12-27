import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet } from 'react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  CompactHero,
  PrimaryButton,
  ScrollScreen,
} from '../components/ui';
import type { FamilyStackParamList } from '../navigation/types';
import { createFamily } from '../services/api/families';
import { appColors, spacing } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<FamilyStackParamList, 'CreateFamily'>;

export function CreateFamilyScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    if (name.trim().length < 2) return setError(t('errors.familyNameShort'));
    if (profileImage.trim() && !/^https?:\/\/\S+$/i.test(profileImage.trim())) {
      return setError(t('errors.invalidUrl'));
    }

    setSubmitting(true);
    try {
      const created = await createFamily({
        name: name.trim(),
        profileImage: profileImage.trim() || undefined,
      });
      navigation.replace('InviteCode', { inviteCode: created.inviteCode });
    } catch (submitError) {
      setError(friendlyError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollScreen
      hero={
        <CompactHero
          title={t('family.createTitle')}
          subtitle={t('family.createSubtitle')}
          onBack={() => navigation.goBack()}
          backAccessibilityLabel={t('common.back')}
        />
      }
      bodyStyle={styles.body}
    >
      <AppCard>
          <AppTextInput
            label={t('family.familyName')}
            value={name}
            onChangeText={setName}
            maxLength={100}
            disabled={submitting}
          />
          <AppTextInput
            label={t('profile.profileImage')}
            value={profileImage}
            onChangeText={setProfileImage}
            autoCapitalize="none"
            keyboardType="url"
            disabled={submitting}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton
            label={submitting ? t('family.creating') : t('family.createOption')}
            onPress={submit}
            loading={submitting}
            disabled={submitting}
          />
      </AppCard>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.xl },
  error: { color: appColors.danger },
});
