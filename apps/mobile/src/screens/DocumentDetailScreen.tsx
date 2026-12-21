import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { IconButton, Snackbar, Text } from 'react-native-paper';
import {
  AppCard,
  CompactHero,
  CompactHeroBody,
  EmptyState,
  ImageViewer,
  ListRow,
  PrimaryButton,
  ScreenContainer,
  TextButton,
} from '../components/ui';
import { deleteDocument, getDocument } from '../services/api/documents';
import type { FamilyDocument } from '../services/api/types';
import type { ProfileStackParamList } from '../navigation/types';
import { useAuth } from '../store/AuthContext';
import { appColors, componentSizes, iconSizes, radii, spacing, typography } from '../theme/theme';
import { friendlyError } from '../utils/friendlyError';
import { formatExpenseDate } from '../utils/expensePresentation';

type Props = NativeStackScreenProps<ProfileStackParamList, 'DocumentDetail'>;

export function DocumentDetailScreen({ route, navigation }: Props) {
  const { t, i18n } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const { user, family } = useAuth();
  const [document, setDocument] = useState<FamilyDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [viewerVisible, setViewerVisible] = useState(false);
  const [imageRevision, setImageRevision] = useState(0);
  const [signedUrlRefreshAttempted, setSignedUrlRefreshAttempted] = useState(false);

  const loadDocument = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setDocument(await getDocument(route.params.documentId));
      setImageRevision((value) => value + 1);
    } catch (loadError) {
      setError(friendlyError(loadError, translateRef.current));
    } finally {
      setLoading(false);
    }
  }, [route.params.documentId]);

  useFocusEffect(
    useCallback(() => {
      setSignedUrlRefreshAttempted(false);
      void loadDocument();
    }, [loadDocument]),
  );

  const canManage = Boolean(
    document && (document.uploadedBy.id === user?.id || family?.role === 'admin'),
  );
  const isPdf = document?.image.format.toLowerCase() === 'pdf';

  const shareDocument = async () => {
    if (!document?.image.url) return;
    setBusy(true);
    setError('');
    try {
      const localFile = `${FileSystem.cacheDirectory ?? ''}family-document-${document.id}.${document.image.format}`;
      const download = await FileSystem.downloadAsync(document.image.url, localFile);
      if (!(await Sharing.isAvailableAsync())) {
        await Linking.openURL(document.image.url);
        return;
      }
      await Sharing.shareAsync(download.uri, {
        mimeType: isPdf ? 'application/pdf' : `image/${document.image.format}`,
        dialogTitle: t('documents.share'),
      });
    } catch (shareError) {
      setError(friendlyError(shareError, t));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(t('documents.deleteTitle'), t('documents.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('documents.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusy(true);
            setError('');
            try {
              await deleteDocument(route.params.documentId);
              navigation.goBack();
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
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <View style={styles.screen}>
        <CompactHero
          title={t('documents.detailTitle')}
          subtitle={t('documents.detailSubtitle')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.back')}
          rightAction={
            document?.image.url ? (
              <IconButton
                icon="share-variant"
                size={iconSizes.medium}
                accessibilityLabel={t('documents.share')}
                onPress={() => void shareDocument()}
                disabled={busy}
                iconColor={appColors.surface}
              />
            ) : null
          }
        />
        <CompactHeroBody>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {loading ? (
            <AppCard>
              <View style={styles.skeleton} />
              <View style={styles.skeleton} />
            </AppCard>
          ) : document ? (
            <>
              <AppCard style={styles.previewCard}>
                {isPdf ? (
                  <View style={styles.pdfPreview}>
                    <MaterialCommunityIcons
                      name="file-pdf-box"
                      size={iconSizes.large}
                      color={appColors.primary}
                    />
                    <PrimaryButton
                      label={t('documents.openFile')}
                      onPress={() => {
                        if (document.image.url) void Linking.openURL(document.image.url);
                      }}
                    />
                  </View>
                ) : document.image.url ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('documents.openFile')}
                    onPress={() => setViewerVisible(true)}
                    style={styles.zoomContainer}
                  >
                    <Image
                      key={imageRevision}
                      source={{ uri: document.image.url }}
                      style={styles.fullImage}
                      resizeMode="contain"
                      onError={() => {
                        if (signedUrlRefreshAttempted) return;
                        setSignedUrlRefreshAttempted(true);
                        void loadDocument();
                      }}
                    />
                  </Pressable>
                ) : (
                  <EmptyState title={t('documents.previewUnavailable')} />
                )}
              </AppCard>
              <AppCard>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <Text style={styles.typeChip}>{t(`documents.types.${document.type}`)}</Text>
                {document.notes ? (
                  <ListRow
                    title={t('documents.notes')}
                    subtitle={document.notes}
                    leading={
                      <MaterialCommunityIcons
                        name="note-text-outline"
                        size={iconSizes.medium}
                        color={appColors.primary}
                      />
                    }
                  />
                ) : null}
                {document.expiryDate ? (
                  <ListRow
                    title={t('documents.expiryDate')}
                    subtitle={`${formatExpenseDate(document.expiryDate, i18n.language)}${
                      document.expiryStatus
                        ? ` · ${t(`documents.expiry.${document.expiryStatus}`)}`
                        : ''
                    }`}
                    leading={
                      <MaterialCommunityIcons
                        name="calendar-clock-outline"
                        size={iconSizes.medium}
                        color={appColors.primary}
                      />
                    }
                  />
                ) : null}
                <ListRow
                  title={t('documents.uploadedByLabel')}
                  subtitle={document.uploadedBy.name}
                  leading={
                    <MaterialCommunityIcons
                      name="account-outline"
                      size={iconSizes.medium}
                      color={appColors.primary}
                    />
                  }
                />
                <ListRow
                  title={t('documents.uploadedDate')}
                  subtitle={
                    document.createdAt
                      ? formatExpenseDate(document.createdAt, i18n.language)
                      : t('common.loading')
                  }
                  leading={
                    <MaterialCommunityIcons
                      name="calendar-month-outline"
                      size={iconSizes.medium}
                      color={appColors.primary}
                    />
                  }
                />
              </AppCard>
              {canManage ? (
                <View style={styles.actions}>
                  <PrimaryButton
                    label={t('documents.edit')}
                    icon="pencil-outline"
                    disabled={busy}
                    onPress={() => navigation.navigate('DocumentForm', { documentId: document.id })}
                  />
                  <TextButton
                    label={t('documents.delete')}
                    icon="delete-outline"
                    disabled={busy}
                    textColor={appColors.danger}
                    onPress={confirmDelete}
                  />
                </View>
              ) : null}
            </>
          ) : (
            <>
              <EmptyState title={error || t('documents.notFound')} />
              <PrimaryButton label={t('common.retry')} onPress={() => void loadDocument()} />
            </>
          )}
          {error && document ? <Text style={styles.error}>{error}</Text> : null}
          <Snackbar visible={Boolean(error && document)} onDismiss={() => setError('')}>
            {error}
          </Snackbar>
          </ScrollView>
        </CompactHeroBody>
        {document?.image.url && !isPdf ? (
          <ImageViewer
            visible={viewerVisible}
            uri={document.image.url}
            closeLabel={t('common.close')}
            shareLabel={t('documents.share')}
            onClose={() => setViewerVisible(false)}
            onShare={() => void shareDocument()}
            onImageError={() => {
              if (signedUrlRefreshAttempted) return;
              setSignedUrlRefreshAttempted(true);
              void loadDocument();
            }}
          />
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  scroll: { flex: 1 },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  previewCard: { height: componentSizes.documentDetailHeight, padding: 0, overflow: 'hidden' },
  zoomContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fullImage: { width: '100%', height: '100%' },
  pdfPreview: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    backgroundColor: appColors.surfaceVariant,
  },
  documentTitle: { color: appColors.text, fontSize: typography.title, fontWeight: '800' },
  typeChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    overflow: 'hidden',
    borderRadius: radii.pill,
    color: appColors.primary,
    backgroundColor: appColors.accentTint,
    fontSize: typography.body,
  },
  actions: { gap: spacing.sm },
  error: { color: appColors.danger, fontSize: typography.body },
  skeleton: {
    height: componentSizes.touchTarget,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
});
