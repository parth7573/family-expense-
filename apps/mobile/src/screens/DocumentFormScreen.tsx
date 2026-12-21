import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FAMILY_DOCUMENT_TYPES, type FamilyDocumentType } from '@family-expense-manager/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ProgressBar, Switch, Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  Chip,
  CompactHero,
  CompactHeroBody,
  PrimaryButton,
  ScreenContainer,
} from '../components/ui';
import { createDocument, getDocument, updateDocument } from '../services/api/documents';
import type { FamilyDocument } from '../services/api/types';
import type { ProfileStackParamList } from '../navigation/types';
import { appColors, componentSizes, iconSizes, radii, spacing, typography } from '../theme/theme';
import { pickImageFile, type PickedDocumentFile } from '../utils/documentFiles';
import { friendlyError } from '../utils/friendlyError';
import { formatExpenseDate } from '../utils/expensePresentation';

type Props = NativeStackScreenProps<ProfileStackParamList, 'DocumentForm'>;
const NOTICE_KEY = 'family-documents-sensitive-notice-v1';

export function DocumentFormScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const documentId = route.params?.documentId;
  const [document, setDocument] = useState<FamilyDocument | null>(null);
  const [loading, setLoading] = useState(Boolean(documentId));
  const [title, setTitle] = useState('');
  const [type, setType] = useState<FamilyDocumentType>('other');
  const [notes, setNotes] = useState('');
  const [expiryDate, setExpiryDate] = useState<Date | null>(null);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [file, setFile] = useState<PickedDocumentFile | null>(null);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const typeChoices = useMemo(() => FAMILY_DOCUMENT_TYPES, []);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(NOTICE_KEY)
      .then(async (value) => {
        if (value) return;
        if (active) setNoticeVisible(true);
        await AsyncStorage.setItem(NOTICE_KEY, 'shown');
      })
      .catch((storageError: unknown) => console.error('Could not read the document notice setting.', storageError));
    if (!documentId) return () => { active = false; };

    setLoading(true);
    void getDocument(documentId)
      .then((loaded) => {
        if (!active) return;
        setDocument(loaded);
        setTitle(loaded.title);
        setType(loaded.type);
        setNotes(loaded.notes ?? '');
        setExpiryDate(loaded.expiryDate ? new Date(loaded.expiryDate) : null);
        setReminderEnabled(loaded.reminderEnabled);
      })
      .catch((loadError: unknown) => {
        if (active) setError(friendlyError(loadError, translateRef.current));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [documentId]);

  const chooseImage = async (source: 'camera' | 'gallery') => {
    try {
      const selected = await pickImageFile(source, t);
      if (selected) setFile(selected);
    } catch (pickError) {
      setError(friendlyError(pickError, t));
    }
  };

  const choosePdf = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const picked = result.assets[0];
      const uri = await copyPdfToCache(picked.uri);
      setFile({
        uri,
        name: /\.pdf$/i.test(picked.name) ? picked.name : `${picked.name}.pdf`,
        type: 'application/pdf',
        isPdf: true,
      });
    } catch (pickError) {
      setError(friendlyError(pickError, t));
    }
  };

  const openFileChoices = () => {
    Alert.alert(t('documents.chooseFile'), undefined, [
      { text: t('documents.takePhoto'), onPress: () => void chooseImage('camera') },
      { text: t('documents.choosePhoto'), onPress: () => void chooseImage('gallery') },
      { text: t('documents.choosePdf'), onPress: () => void choosePdf() },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const handleDateChange = (event: DateTimePickerEvent, value?: Date) => {
    if (event.type === 'set' && value) setExpiryDate(value);
    if (Platform.OS === 'android' || event.type === 'dismissed') setDatePickerVisible(false);
  };

  const save = async () => {
    if (!title.trim()) {
      setError(t('errors.required'));
      return;
    }
    if (!documentId && !file) {
      setError(t('documents.fileRequired'));
      return;
    }
    setSaving(true);
    setProgress(0);
    setError('');
    try {
      const input = {
        title: title.trim(),
        type,
        notes: notes.trim(),
        expiryDate: expiryDate?.toISOString() ?? null,
        reminderEnabled,
        ...(file
          ? {
              file: {
                uri: file.uri,
                name: file.name,
                type: file.type,
              },
            }
          : {}),
      };
      const onProgress = (value: number) => setProgress(value);
      const saved = documentId
        ? await updateDocument(documentId, input, onProgress)
        : await createDocument(input, onProgress);
      navigation.replace('DocumentDetail', { documentId: saved.id });
    } catch (saveError) {
      setError(friendlyError(saveError, t));
    } finally {
      setSaving(false);
    }
  };

  const previewUri = file?.uri ?? document?.image.thumbnailUrl ?? undefined;

  const copyPdfToCache = async (uri: string): Promise<string> => {
    if (!uri.toLowerCase().startsWith('content://')) return uri;
    const cacheDirectory = FileSystem.cacheDirectory;
    if (!cacheDirectory) throw new Error('Could not access the selected PDF file.');
    const destination = `${cacheDirectory}family-document-${Date.now()}.pdf`;
    try {
      await FileSystem.copyAsync({ from: uri, to: destination });
    } catch (copyError) {
      console.error('Could not copy the selected PDF into app cache.', {
        name: copyError instanceof Error ? copyError.name : 'UnknownError',
      });
      throw new Error('Could not access the selected PDF file.');
    }
    return destination;
  };

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <View style={styles.screen}>
        <CompactHero
          title={t(documentId ? 'documents.editTitle' : 'documents.addTitle')}
          subtitle={t('documents.formSubtitle')}
          onBack={() => navigation.goBack()}
          backAccessibilityLabel={t('common.back')}
        />
        <CompactHeroBody>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          {noticeVisible ? (
            <AppCard style={styles.notice}>
              <MaterialCommunityIcons
                name="shield-lock-outline"
                size={iconSizes.medium}
                color={appColors.primary}
              />
              <Text style={styles.noticeText}>{t('documents.sensitiveNotice')}</Text>
            </AppCard>
          ) : null}
          <AppCard style={styles.previewCard}>
            {previewUri || file?.isPdf || (document && document.image.format === 'pdf') ? (
              <Pressable
                accessibilityRole="button"
                onPress={openFileChoices}
                style={styles.preview}
              >
                {file?.isPdf || (!file && document?.image.format === 'pdf') ? (
                  <MaterialCommunityIcons
                    name="file-pdf-box"
                    size={iconSizes.large}
                    color={appColors.primary}
                  />
                ) : previewUri ? (
                  <Image source={{ uri: previewUri } } style={styles.previewImage} />
                ) : null}
                <Text style={styles.changeFile}>{t('documents.changeFile')}</Text>
              </Pressable>
            ) : (
              <PrimaryButton
                label={t('documents.chooseFile')}
                icon="camera-plus-outline"
                onPress={openFileChoices}
              />
            )}
          </AppCard>
          {file ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setFile(null)}
              style={styles.removeFile}
            >
              <MaterialCommunityIcons name="close-circle" size={iconSizes.medium} color={appColors.danger} />
              <Text style={styles.removeText}>{t('documents.removeFile')}</Text>
            </Pressable>
          ) : null}
          <AppCard style={styles.fieldsCard}>
            <AppTextInput
              label={t('documents.titleField')}
              value={title}
              onChangeText={setTitle}
              editable={!saving && !loading}
              maxLength={160}
            />
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t('documents.type')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.typeChoices}>
                  {typeChoices.map((choice) => (
                    <Chip
                      key={choice}
                      label={t(`documents.types.${choice}`)}
                      selected={type === choice}
                      onPress={() => setType(choice)}
                      compact
                      style={styles.typeChip}
                    />
                  ))}
                </View>
              </ScrollView>
            </View>
            <AppTextInput
              label={t('documents.notes')}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              editable={!saving && !loading}
              maxLength={1000}
            />
            <View style={styles.expiryRow}>
              <View style={styles.expiryCopy}>
                <Text style={styles.fieldLabel}>{t('documents.expiryDate')}</Text>
                <Text style={styles.expiryValue}>
                  {expiryDate
                    ? formatExpenseDate(expiryDate.toISOString(), i18n.language)
                    : t('documents.noExpiry')}
                </Text>
              </View>
              <PrimaryButton
                label={t(expiryDate ? 'documents.changeExpiry' : 'documents.addExpiry')}
                icon="calendar"
                onPress={() => setDatePickerVisible(true)}
                style={styles.dateButton}
              />
              {expiryDate ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('documents.clearExpiry')}
                  onPress={() => setExpiryDate(null)}
                  style={styles.clearExpiry}
                >
                  <MaterialCommunityIcons name="close" size={iconSizes.medium} color={appColors.secondaryText} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.reminderRow}>
              <View style={styles.reminderCopy}>
                <Text style={styles.fieldLabel}>{t('documents.remindMe')}</Text>
                <Text style={styles.hint}>{t('documents.remindersHint')}</Text>
              </View>
              <Switch
                value={reminderEnabled}
                onValueChange={setReminderEnabled}
                disabled={!expiryDate || saving}
              />
            </View>
            {datePickerVisible ? (
              <DateTimePicker
                value={expiryDate ?? new Date()}
                mode="date"
                minimumDate={new Date(0)}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleDateChange}
              />
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </AppCard>
          </ScrollView>
          <View style={styles.saveBar}>
            {saving ? <ProgressBar progress={progress} color={appColors.primary} /> : null}
            <PrimaryButton
              label={t('common.save')}
              onPress={() => void save()}
              loading={saving}
              disabled={saving || loading}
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
  content: { gap: spacing.md, paddingHorizontal: spacing.screen, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  noticeText: { flex: 1, color: appColors.secondaryText, fontSize: typography.caption },
  previewCard: { padding: spacing.md },
  preview: {
    height: componentSizes.documentPreviewHeight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radii.card,
    backgroundColor: appColors.surfaceVariant,
  },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  changeFile: {
    position: 'absolute',
    bottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    overflow: 'hidden',
    color: appColors.surface,
    backgroundColor: appColors.primary,
    fontSize: typography.body,
    fontWeight: '700',
  },
  removeFile: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  removeText: { color: appColors.danger, fontSize: typography.body },
  fieldsCard: { gap: spacing.lg, padding: spacing.lg },
  fieldGroup: { gap: spacing.sm },
  fieldLabel: { color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  typeChoices: { flexDirection: 'row', gap: spacing.sm, paddingRight: spacing.sm },
  typeChip: { height: 36, minHeight: 36 },
  expiryRow: { minHeight: componentSizes.touchTarget, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  expiryCopy: { flexGrow: 1, flexBasis: 120, gap: spacing.xs },
  expiryValue: { color: appColors.secondaryText, fontSize: typography.body },
  dateButton: { width: componentSizes.expiryDateButtonWidth },
  clearExpiry: { width: componentSizes.touchTarget, height: componentSizes.touchTarget, alignItems: 'center', justifyContent: 'center' },
  reminderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  reminderCopy: { flex: 1, gap: spacing.xs },
  hint: { color: appColors.secondaryText, fontSize: typography.caption },
  error: { color: appColors.danger, fontSize: typography.body },
  saveBar: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: appColors.border,
    backgroundColor: appColors.surface,
  },
});
