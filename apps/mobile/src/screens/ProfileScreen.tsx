import * as Clipboard from 'expo-clipboard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  IconButton,
  Menu,
  Modal,
  Portal,
  RadioButton,
  Snackbar,
  Text,
  TouchableRipple,
} from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  Avatar,
  EmptyState,
  HeaderHero,
  ListRow,
  PrimaryButton,
  RoleBadge,
  ScreenContainer,
  SectionTitle,
  SecondaryButton,
  TextButton,
} from '../components/ui';
import type { ProfileStackParamList } from '../navigation/types';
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
import {
  appColors,
  avatarSizes,
  componentSizes,
  radii,
  shadows,
  spacing,
  typography,
} from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';

type Props = NativeStackScreenProps<ProfileStackParamList, 'ProfileHome'>;
type Language = 'en' | 'hi' | 'gu';

export function ProfileScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { user, family, refreshProfile, logout, deleteAccount } = useAuth();
  const [familyName, setFamilyName] = useState(family?.family.name ?? '');
  const [inviteCode, setInviteCode] = useState(family?.family.inviteCode ?? '');
  const [busy, setBusy] = useState(false);
  const [busyMember, setBusyMember] = useState('');
  const [error, setError] = useState('');
  const [languageDialogVisible, setLanguageDialogVisible] = useState(false);
  const [familyNameDialogVisible, setFamilyNameDialogVisible] = useState(false);
  const [familyMenuVisible, setFamilyMenuVisible] = useState(false);
  const [memberMenuId, setMemberMenuId] = useState('');
  const isAdmin = family?.role === 'admin';
  const adminCount = family?.members.filter((member) => member.role === 'admin').length ?? 0;
  const code = inviteCode || family?.family.inviteCode || '';

  useEffect(() => {
    setFamilyName(family?.family.name ?? '');
    setInviteCode(family?.family.inviteCode ?? '');
  }, [family?.family.id, family?.family.name, family?.family.inviteCode]);

  const showError = (actionError: unknown) => setError(friendlyError(actionError, t));

  const handleSaveFamily = async () => {
    setError('');
    if (familyName.trim().length < 2) {
      setError(t('errors.familyNameShort'));
      return;
    }

    setBusy(true);
    try {
      await updateFamily({ name: familyName.trim() });
      await refreshProfile();
      setFamilyNameDialogVisible(false);
    } catch (saveError) {
      showError(saveError);
    } finally {
      setBusy(false);
    }
  };

  const handleLanguageChange = async (value: string) => {
    if (!['en', 'hi', 'gu'].includes(value)) return;
    const language = value as Language;
    setLanguageDialogVisible(false);
    setError('');
    setBusy(true);
    try {
      await updateMyProfile({ language });
      await i18n.changeLanguage(language);
      await refreshProfile();
    } catch (languageError) {
      showError(languageError);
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
      showError(roleError);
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
              showError(removeError);
            } finally {
              setBusyMember('');
            }
          })();
        },
      },
    ]);
  };

  const confirmRegenerateInvite = () => {
    setFamilyMenuVisible(false);
    Alert.alert(t('family.regenerateConfirmTitle'), t('family.regenerateConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('family.regenerateCode'),
        onPress: () => {
          void (async () => {
            setError('');
            setBusy(true);
            try {
              setInviteCode(await regenerateInviteCode());
              await refreshProfile();
            } catch (inviteError) {
              showError(inviteError);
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
              showError(leaveError);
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
          void logout().catch(showError);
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
              showError(deleteError);
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  return (
    <ScreenContainer hero>
      <HeaderHero
        title={user?.name ?? t('app.profile')}
        subtitle={user?.email ?? ''}
        subtitleStyle={styles.headerEmail}
        subtitleNumberOfLines={1}
        subtitleEllipsizeMode="middle"
        accessoryPosition="leading"
        accessory={
          user ? (
            <View style={styles.headerAvatarSlot}>
              <View style={styles.headerAvatarScale}>
                <Avatar name={user.name} imageUri={user.profileImage} size="md" tint="mint" />
              </View>
            </View>
          ) : null
        }
      >
        {family ? (
          <AppCard>
            <View style={styles.familyHeading}>
              <View style={styles.familyHeadingCopy}>
                <Text variant="headlineMedium" style={styles.familyTitle}>
                  {family.family.name}
                </Text>
                <Text variant="bodyMedium" style={styles.memberCount}>
                  {t('family.memberCount', { count: family.members.length })}
                </Text>
              </View>
              {isAdmin ? (
                <Menu
                  visible={familyMenuVisible}
                  onDismiss={() => setFamilyMenuVisible(false)}
                  anchor={
                    <IconButton
                      icon="dots-horizontal"
                      size={24}
                      accessibilityLabel={t('family.manageInvite')}
                      onPress={() => setFamilyMenuVisible(true)}
                      disabled={busy}
                    />
                  }
                >
                  <Menu.Item
                    leadingIcon="pencil-outline"
                    title={t('family.editName')}
                    onPress={() => {
                      setFamilyMenuVisible(false);
                      setFamilyName(family.family.name);
                      setFamilyNameDialogVisible(true);
                    }}
                  />
                  <Menu.Item
                    leadingIcon="refresh"
                    title={t('family.regenerateCode')}
                    onPress={confirmRegenerateInvite}
                  />
                </Menu>
              ) : null}
            </View>
            {family.members.length === 0 ? (
              <EmptyState title={t('family.noMembers')} />
            ) : (
              family.members.map((member, index) => {
                const canManage = Boolean(isAdmin && member.userId !== user?.id);
                const canDemote = canManage && !(member.role === 'admin' && adminCount <= 1);
                const tint = avatarTints[index % avatarTints.length];

                return (
                  <ListRow
                    key={member.memberId}
                    title={member.name}
                    leading={
                      <Avatar
                        name={member.name}
                        imageUri={member.profileImage}
                        size="sm"
                        tint={tint}
                      />
                    }
                    right={
                      <View style={styles.memberRight}>
                        <RoleBadge
                          role={member.role}
                          adminLabel={t('family.admin')}
                          memberLabel={t('family.member')}
                        />
                        {canManage ? (
                          <Menu
                            visible={memberMenuId === member.memberId}
                            onDismiss={() => setMemberMenuId('')}
                            anchor={
                              <IconButton
                                icon="dots-horizontal"
                                size={22}
                                accessibilityLabel={t('family.memberOptions')}
                                onPress={() => setMemberMenuId(member.memberId)}
                                disabled={Boolean(busyMember)}
                              />
                            }
                          >
                            <Menu.Item
                              leadingIcon="account-switch-outline"
                              title={
                                member.role === 'admin'
                                  ? t('family.roleMember')
                                  : t('family.roleAdmin')
                              }
                              disabled={!canDemote || Boolean(busyMember)}
                              onPress={() => {
                                setMemberMenuId('');
                                void handleMemberRole(
                                  member.memberId,
                                  member.role === 'admin' ? 'member' : 'admin',
                                );
                              }}
                            />
                            <Menu.Item
                              leadingIcon="account-remove-outline"
                              title={t('family.removeMember')}
                              disabled={
                                Boolean(busyMember) || (member.role === 'admin' && adminCount <= 1)
                              }
                              onPress={() => {
                                setMemberMenuId('');
                                confirmRemoveMember(member.memberId);
                              }}
                            />
                          </Menu>
                        ) : null}
                      </View>
                    }
                  />
                );
              })
            )}
            {isAdmin ? (
              <View style={styles.inviteBox}>
                <Text variant="labelLarge" style={styles.inviteLabel}>
                  {t('family.inviteCode')}
                </Text>
                <Text style={styles.inviteCode}>{code}</Text>
                <View style={styles.buttonRow}>
                  <SecondaryButton
                    label={t('profile.copy')}
                    icon="content-copy"
                    onPress={() => void Clipboard.setStringAsync(code)}
                    style={styles.flexButton}
                  />
                  <SecondaryButton
                    label={t('profile.share')}
                    icon="share-variant"
                    onPress={() =>
                      void Share.share({ message: `${t('family.inviteDescription')} ${code}` })
                    }
                    style={styles.flexButton}
                  />
                </View>
              </View>
            ) : null}
            <SecondaryButton
              label={t('family.leaveFamily')}
              onPress={confirmLeave}
              disabled={busy}
              style={styles.dangerOutline}
              labelStyle={styles.dangerLabel}
            />
          </AppCard>
        ) : (
          <AppCard>
            <EmptyState title={t('errors.noFamily')} />
          </AppCard>
        )}

        <AppCard>
          <SectionTitle title={t('profile.settings')} />
          <ListRow
            title={t('common.language')}
            subtitle={languageName(user?.language ?? 'en', t)}
            leading={
              <View style={[styles.settingIconCircle, { backgroundColor: appColors.lavender }]}>
                <MaterialCommunityIcons name="translate" size={22} color={appColors.primary} />
              </View>
            }
            right={
              <MaterialCommunityIcons
                name="chevron-right"
                size={24}
                color={appColors.secondaryText}
              />
            }
            onPress={() => setLanguageDialogVisible(true)}
          />
          <ListRow
            title={t('profile.editProfile')}
            subtitle={t('profile.editProfileSubtitle')}
            leading={
              <View style={[styles.settingIconCircle, { backgroundColor: appColors.mint }]}>
                <MaterialCommunityIcons
                  name="account-edit-outline"
                  size={22}
                  color={appColors.primary}
                />
              </View>
            }
            right={
              <MaterialCommunityIcons
                name="chevron-right"
                size={24}
                color={appColors.secondaryText}
              />
            }
            onPress={() => navigation.navigate('EditProfile')}
          />
          <ListRow
            title={t('documents.title')}
            subtitle={t('documents.shortcutSubtitle')}
            leading={
              <View style={[styles.settingIconCircle, { backgroundColor: appColors.sky }]}>
                <MaterialCommunityIcons
                  name="folder-lock-outline"
                  size={22}
                  color={appColors.primary}
                />
              </View>
            }
            right={
              <MaterialCommunityIcons
                name="chevron-right"
                size={24}
                color={appColors.secondaryText}
              />
            }
            onPress={() => navigation.navigate('FamilyDocuments')}
          />
        </AppCard>

        <SecondaryButton label={t('profile.logout')} onPress={confirmLogout} disabled={busy} />
        <TextButton
          label={t('profile.deleteAccount')}
          onPress={confirmDeleteAccount}
          disabled={busy}
          textColor={appColors.danger}
          style={styles.deleteButton}
        />
        <Snackbar visible={Boolean(error)} onDismiss={() => setError('')}>
          {error}
        </Snackbar>
        <Portal>
          <Modal
            visible={familyNameDialogVisible}
            onDismiss={() => setFamilyNameDialogVisible(false)}
            contentContainerStyle={styles.familyNameSheet}
          >
            <View style={styles.familyNameSheetContent}>
              <Text variant="titleLarge" style={styles.languageTitle}>
                {t('family.editName')}
              </Text>
              <AppTextInput
                label={t('profile.familyName')}
                value={familyName}
                onChangeText={setFamilyName}
                editable={!busy}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <View style={styles.familyNameActions}>
                <TextButton
                  label={t('common.cancel')}
                  onPress={() => setFamilyNameDialogVisible(false)}
                  disabled={busy}
                  style={styles.flexButton}
                />
                <PrimaryButton
                  label={t('common.save')}
                  onPress={() => void handleSaveFamily()}
                  loading={busy}
                  disabled={busy}
                  style={styles.flexButton}
                />
              </View>
            </View>
          </Modal>
          <Modal
            visible={languageDialogVisible}
            onDismiss={() => setLanguageDialogVisible(false)}
            contentContainerStyle={styles.languageSheet}
          >
            <View style={styles.languageSheetContent}>
              <Text variant="titleLarge" style={styles.languageTitle}>
                {t('common.language')}
              </Text>
              <RadioButton.Group
                value={user?.language ?? 'en'}
                onValueChange={(value) => void handleLanguageChange(value)}
              >
                {languageOptions.map((option) => (
                  <TouchableRipple
                    key={option.value}
                    onPress={() => void handleLanguageChange(option.value)}
                    style={styles.languageOption}
                  >
                    <View style={styles.languageRow}>
                      <Text style={styles.languageLabel}>{t(option.labelKey)}</Text>
                      <RadioButton value={option.value} />
                    </View>
                  </TouchableRipple>
                ))}
              </RadioButton.Group>
            </View>
          </Modal>
        </Portal>
      </HeaderHero>
    </ScreenContainer>
  );
}

const avatarTints = ['lavender', 'peach', 'mint', 'sky', 'butter', 'rose'] as const;
const languageOptions: { value: Language; labelKey: string }[] = [
  { value: 'en', labelKey: 'common.english' },
  { value: 'hi', labelKey: 'common.hindi' },
  { value: 'gu', labelKey: 'common.gujarati' },
];

function languageName(language: Language, translate: (key: string) => string): string {
  const option = languageOptions.find((item) => item.value === language);
  return option ? translate(option.labelKey) : translate('common.english');
}

const styles = StyleSheet.create({
  headerAvatarSlot: {
    width: componentSizes.buttonHeight + spacing.lg,
    height: componentSizes.buttonHeight + spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarScale: {
    transform: [{ scale: (componentSizes.buttonHeight + spacing.lg) / avatarSizes.md }],
  },
  headerEmail: { fontSize: typography.caption, lineHeight: typography.caption + spacing.sm },
  familyHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  familyHeadingCopy: { flex: 1, gap: spacing.xs },
  familyTitle: { color: appColors.text, fontWeight: '700' },
  memberCount: { color: appColors.secondaryText },
  inviteBox: {
    width: '100%',
    gap: spacing.md,
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radii.card,
    backgroundColor: appColors.background,
    borderWidth: 0,
    shadowOpacity: 0,
    elevation: 0,
  },
  inviteLabel: { color: appColors.secondaryText, textAlign: 'center' },
  inviteCode: {
    color: appColors.text,
    fontSize: typography.heading,
    fontWeight: '800',
    letterSpacing: spacing.sm,
  },
  buttonRow: { width: '100%', flexDirection: 'row', gap: spacing.sm },
  flexButton: { flex: 1, minWidth: 0 },
  memberRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  deleteButton: { alignSelf: 'center' },
  dangerOutline: { borderColor: appColors.danger },
  dangerLabel: { color: appColors.danger },
  settingIconCircle: {
    width: componentSizes.buttonHeight - spacing.lg,
    height: componentSizes.buttonHeight - spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  error: { color: appColors.danger },
  familyNameSheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: spacing.xl,
    backgroundColor: appColors.surface,
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
    ...shadows.card,
  },
  familyNameSheetContent: { gap: spacing.md },
  familyNameActions: { flexDirection: 'row', gap: spacing.sm },
  languageSheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: spacing.xl,
    backgroundColor: appColors.surface,
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
    ...shadows.card,
  },
  languageSheetContent: { gap: spacing.md },
  languageTitle: { color: appColors.text, fontWeight: '700' },
  languageOption: { minHeight: 48, borderRadius: radii.small },
  languageRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  languageLabel: { color: appColors.text, fontSize: typography.body },
});
