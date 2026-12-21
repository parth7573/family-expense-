import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  Avatar,
  CompactHero,
  CompactHeroBody,
  PrimaryButton,
  ScreenContainer,
} from '../components/ui';
import type { ProfileStackParamList } from '../navigation/types';
import { updateMyProfile } from '../services/api/users';
import { useAuth } from '../store/AuthContext';
import { appColors, componentSizes, radii, spacing, typography } from '../theme/theme';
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
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <View style={styles.screen}>
        <CompactHero
          title={t('profile.editProfile')}
          subtitle={t('profile.editProfileSubtitle')}
          onBack={() => navigation.goBack()}
          backAccessibilityLabel={t('common.back')}
        />
        <CompactHeroBody>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <AppCard style={styles.card}>
            <View style={styles.avatarSlot}>
              <Avatar name={user?.name ?? ''} imageUri={user?.profileImage} size="lg" />
              <View style={styles.avatarBadge}>
                <MaterialCommunityIcons name="pencil" size={16} color={appColors.surface} />
              </View>
            </View>
            <AppTextInput label={t('profile.name')} value={name} onChangeText={setName} />
            <AppTextInput
              label={t('profile.phone')}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
            <AppTextInput label={t('profile.email')} value={user?.email ?? ''} editable={false} />
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </AppCard>
        </ScrollView>
        <View style={styles.saveBar}>
          <PrimaryButton
            label={t('common.save')}
            onPress={save}
            loading={saving}
            disabled={saving}
          />
        </View>
        </CompactHeroBody>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: { alignItems: 'stretch' },
  avatarSlot: { alignSelf: 'center', marginBottom: spacing.sm },
  avatarBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: componentSizes.touchTarget - spacing.md,
    height: componentSizes.touchTarget - spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 3,
    borderColor: appColors.surface,
    backgroundColor: appColors.primary,
  },
  error: { color: appColors.danger, fontSize: typography.body },
  saveBar: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: appColors.border,
    backgroundColor: appColors.surface,
  },
});
