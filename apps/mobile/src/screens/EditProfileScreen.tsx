import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  Avatar,
  HeaderHero,
  ListRow,
  PrimaryButton,
  ScreenContainer,
} from '../components/ui';
import type { ProfileStackParamList } from '../navigation/types';
import { updateMyProfile } from '../services/api/users';
import { useAuth } from '../store/AuthContext';
import { appColors, spacing } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<ProfileStackParamList, 'EditProfile'>;

export function EditProfileScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { user, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setError('');
    if (!name.trim()) {
      setError(t('errors.required'));
      return;
    }

    setSaving(true);
    try {
      await updateMyProfile({ name: name.trim(), phone: phone.trim() || null });
      await refreshProfile();
      navigation.goBack();
    } catch (saveError) {
      setError(friendlyError(saveError, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer hero>
      <HeaderHero
        title={t('profile.editProfile')}
        subtitle={t('profile.editProfileSubtitle')}
        backLabel={t('common.back')}
        onBack={() => navigation.goBack()}
      >
        <AppCard>
          <ListRow
            leading={
              <>
                <Avatar name={user?.name ?? ''} imageUri={user?.profileImage} size="md" />
                <MaterialCommunityIcons
                  name="camera-outline"
                  size={20}
                  color={appColors.primary}
                  style={{ marginTop: -spacing.md, marginLeft: spacing.xl }}
                />
              </>
            }
            title={t('profile.choosePhoto')}
            subtitle={t('profile.photoPickerPlaceholder')}
          />
        </AppCard>
        <AppTextInput label={t('profile.name')} value={name} onChangeText={setName} />
        <AppTextInput
          label={t('profile.phone')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        {error ? <Text style={{ color: appColors.danger }}>{error}</Text> : null}
        <PrimaryButton label={t('common.save')} onPress={save} loading={saving} disabled={saving} />
      </HeaderHero>
    </ScreenContainer>
  );
}
