import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Card, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import {
  changeMemberRole,
  leaveFamily,
  regenerateInviteCode,
  removeMember,
  updateFamily,
} from '../services/api/families';
import { updateMyProfile } from '../services/api/users';
import { useAuth } from '../store/AuthContext';
import i18n from '../i18n';
import { friendlyError } from '../utils/friendlyError';

type Language = 'en' | 'hi' | 'gu';

export function ProfileScreen() {
  const { t } = useTranslation();
  const { user, family, refreshProfile, logout, deleteAccount } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [profileImage, setProfileImage] = useState(user?.profileImage ?? '');
  const [familyName, setFamilyName] = useState(family?.family.name ?? '');
  const [inviteCode, setInviteCode] = useState(family?.family.inviteCode ?? '');
  const [busy, setBusy] = useState(false);
  const [busyMember, setBusyMember] = useState('');
  const [error, setError] = useState('');
  const isAdmin = family?.role === 'admin';
  const adminCount = family?.members.filter((member) => member.role === 'admin').length ?? 0;

  useEffect(() => {
    setName(user?.name ?? '');
    setPhone(user?.phone ?? '');
    setProfileImage(user?.profileImage ?? '');
  }, [user?.id, user?.name, user?.phone, user?.profileImage]);

  useEffect(() => {
    setFamilyName(family?.family.name ?? '');
    setInviteCode(family?.family.inviteCode ?? '');
  }, [family?.family.id, family?.family.name, family?.family.inviteCode]);

  const handleSaveProfile = async () => {
    setError('');
    if (!name.trim()) return setError(t('errors.required'));
    setBusy(true);
    try {
      await updateMyProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        profileImage: profileImage.trim() || null,
      });
      await refreshProfile();
    } catch (saveError) {
      setError(friendlyError(saveError, t));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFamily = async () => {
    setError('');
    if (familyName.trim().length < 2) return setError(t('errors.familyNameShort'));
    setBusy(true);
    try {
      await updateFamily({ name: familyName.trim() });
      await refreshProfile();
    } catch (saveError) {
      setError(friendlyError(saveError, t));
    } finally {
      setBusy(false);
    }
  };

  const handleLanguageChange = async (value: string) => {
    if (!['en', 'hi', 'gu'].includes(value)) return;
    const language = value as Language;
    setError('');
    setBusy(true);
    try {
      await updateMyProfile({ language });
      await i18n.changeLanguage(language);
      await refreshProfile();
    } catch (languageError) {
      setError(friendlyError(languageError, t));
    } finally {
      setBusy(false);
    }
  };

  const handleMemberRole = async (memberId: string, role: 'admin' | 'member') => {
    setError('');
    setBusyMember(memberId);
    try {
      await changeMemberRole(memberId, role);
      await refreshProfile();
    } catch (roleError) {
      setError(friendlyError(roleError, t));
    } finally {
      setBusyMember('');
    }
  };

  const confirmRemoveMember = (memberId: string) => {
    Alert.alert(t('family.removeConfirmTitle'), t('family.removeConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('family.removeMember'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setError('');
            setBusyMember(memberId);
            try {
              await removeMember(memberId);
              await refreshProfile();
            } catch (removeError) {
              setError(friendlyError(removeError, t));
            } finally {
              setBusyMember('');
            }
          })();
        },
      },
    ]);
  };

  const confirmRegenerateInvite = () => {
    Alert.alert(t('family.regenerateConfirmTitle'), t('family.regenerateConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('family.regenerateCode'),
        onPress: () => {
          void (async () => {
            setError('');
            setBusy(true);
            try {
              const nextCode = await regenerateInviteCode();
              setInviteCode(nextCode);
              await refreshProfile();
            } catch (inviteError) {
              setError(friendlyError(inviteError, t));
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  const confirmLeave = () => {
    Alert.alert(t('family.leaveConfirmTitle'), t('family.leaveConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('family.leaveFamily'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setError('');
            setBusy(true);
            try {
              await leaveFamily();
              await refreshProfile();
            } catch (leaveError) {
              setError(friendlyError(leaveError, t));
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  const confirmLogout = () => {
    Alert.alert(t('confirm.logoutTitle'), t('confirm.logoutMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.logout'),
        onPress: () => {
          void logout().catch((logoutError: unknown) => setError(friendlyError(logoutError, t)));
        },
      },
    ]);
  };

  const confirmDeleteAccount = () => {
    Alert.alert(t('profile.deleteConfirmTitle'), t('profile.deleteConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.deleteAccount'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setError('');
            setBusy(true);
            try {
              await deleteAccount();
            } catch (deleteError) {
              setError(friendlyError(deleteError, t));
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text variant="headlineLarge">{t('app.profile')}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Card>
        <Card.Content style={styles.section}>
          <Text variant="titleLarge">{t('profile.account')}</Text>
          <TextInput
            mode="outlined"
            label={t('profile.name')}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            mode="outlined"
            label={t('profile.email')}
            value={user?.email ?? ''}
            editable={false}
          />
          <TextInput
            mode="outlined"
            label={t('profile.phone')}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <TextInput
            mode="outlined"
            label={t('profile.profileImage')}
            value={profileImage}
            onChangeText={setProfileImage}
            autoCapitalize="none"
            keyboardType="url"
          />
          <Button mode="contained" onPress={handleSaveProfile} loading={busy} disabled={busy}>
            {t('profile.saveProfile')}
          </Button>
          <Text variant="titleMedium">{t('common.language')}</Text>
          <SegmentedButtons
            value={user?.language ?? 'en'}
            onValueChange={(value) => void handleLanguageChange(value)}
            buttons={[
              { value: 'en', label: t('common.english') },
              { value: 'hi', label: t('common.hindi') },
              { value: 'gu', label: t('common.gujarati') },
            ]}
          />
        </Card.Content>
      </Card>

      {family ? (
        <Card>
          <Card.Content style={styles.section}>
            <Text variant="titleLarge">{t('profile.family')}</Text>
            {isAdmin ? (
              <>
                <TextInput
                  mode="outlined"
                  label={t('profile.familyName')}
                  value={familyName}
                  onChangeText={setFamilyName}
                />
                <Button mode="outlined" onPress={handleSaveFamily} loading={busy} disabled={busy}>
                  {t('family.saveFamily')}
                </Button>
              </>
            ) : (
              <Text variant="bodyLarge">{family.family.name}</Text>
            )}
            <Text variant="bodyMedium">
              {family.role === 'admin' ? t('family.admin') : t('family.member')}
            </Text>

            {isAdmin ? (
              <>
                <Text variant="titleMedium">{t('family.inviteCode')}</Text>
                <Text variant="headlineMedium" style={styles.code}>
                  {inviteCode || family.family.inviteCode}
                </Text>
                <View style={styles.actions}>
                  <Button
                    mode="outlined"
                    onPress={() => {
                      void Clipboard.setStringAsync(inviteCode || family.family.inviteCode || '');
                    }}
                  >
                    {t('family.copyCode')}
                  </Button>
                  <Button mode="text" onPress={confirmRegenerateInvite} disabled={busy}>
                    {t('family.regenerateCode')}
                  </Button>
                </View>
              </>
            ) : null}

            <Text variant="titleMedium">{t('family.familyMembers')}</Text>
            {family.members.map((member) => (
              <View key={member.memberId} style={styles.member}>
                <View style={styles.memberInfo}>
                  <Text variant="titleMedium">{member.name}</Text>
                  <Text variant="bodySmall">
                    {member.role === 'admin' ? t('family.admin') : t('family.member')}
                  </Text>
                </View>
                {isAdmin && member.userId !== user?.id ? (
                  <View style={styles.memberActions}>
                    <Button
                      compact
                      mode="text"
                      loading={busyMember === member.memberId}
                      disabled={Boolean(busyMember) || (member.role === 'admin' && adminCount <= 1)}
                      onPress={() =>
                        void handleMemberRole(
                          member.memberId,
                          member.role === 'admin' ? 'member' : 'admin',
                        )
                      }
                    >
                      {member.role === 'admin' ? t('family.roleMember') : t('family.roleAdmin')}
                    </Button>
                    <Button
                      compact
                      mode="text"
                      textColor="#B3261E"
                      disabled={Boolean(busyMember)}
                      onPress={() => confirmRemoveMember(member.memberId)}
                    >
                      {t('family.removeMember')}
                    </Button>
                  </View>
                ) : null}
              </View>
            ))}
            <Button mode="outlined" onPress={confirmLeave} disabled={busy}>
              {t('family.leaveFamily')}
            </Button>
          </Card.Content>
        </Card>
      ) : null}

      <Button mode="outlined" onPress={confirmLogout}>
        {t('profile.logout')}
      </Button>
      <Button mode="text" textColor="#B3261E" onPress={confirmDeleteAccount} disabled={busy}>
        {t('profile.deleteAccount')}
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, gap: 16, backgroundColor: '#F5F8F7' },
  section: { gap: 12, paddingVertical: 18 },
  error: { color: '#B3261E' },
  code: { textAlign: 'center', letterSpacing: 4, paddingVertical: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D4DEDB',
    paddingVertical: 8,
    gap: 8,
  },
  memberInfo: { flex: 1, gap: 4 },
  memberActions: { alignItems: 'flex-end' },
});
