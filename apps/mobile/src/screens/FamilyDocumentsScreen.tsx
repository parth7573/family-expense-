import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { FamilyDocumentType } from '@family-expense-manager/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Chip, Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  EmptyState,
  HeaderHero,
  PrimaryButton,
  SecondaryButton,
  ScreenContainer,
  SkeletonPlaceholder,
} from '../components/ui';
import { useDocuments, type DocumentFilter } from '../hooks/useDocuments';
import type { FamilyDocument } from '../services/api/types';
import type { ProfileStackParamList } from '../navigation/types';
import {
  appColors,
  componentSizes,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../theme/theme';
import { formatExpenseDate } from '../utils/expensePresentation';

type Props = NativeStackScreenProps<ProfileStackParamList, 'FamilyDocuments'>;

const filters: { key: DocumentFilter; label: string }[] = [
  { key: '', label: 'all' },
  { key: 'bills', label: 'bills' },
  { key: 'id_proof', label: 'id' },
  { key: 'insurance', label: 'insurance' },
  { key: 'warranty', label: 'warranty' },
  { key: 'medical', label: 'medical' },
  { key: 'property', label: 'property' },
  { key: 'other', label: 'other' },
];

export function FamilyDocumentsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<DocumentFilter>('');
  const { documents, loading, loadingMore, error, refresh, loadMore } = useDocuments(search, filter);

  const openDocument = (document: FamilyDocument) =>
    navigation.navigate('DocumentDetail', { documentId: document.id });

  const header = (
    <View style={styles.listHeader}>
      <View style={styles.search}>
        <AppTextInput
          accessibilityLabel={t('documents.search')}
          value={search}
          onChangeText={setSearch}
          placeholder={t('documents.search')}
          left={<MaterialCommunityIcons name="magnify" size={iconSizes.medium} color={appColors.secondaryText} />}
          autoCapitalize="none"
        />
      </View>
      <FlatList
        horizontal
        data={filters}
        keyExtractor={(item) => item.key || 'all'}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        renderItem={({ item }) => (
          <Chip
            selected={filter === item.key}
            onPress={() => setFilter(item.key)}
            style={[styles.filterChip, filter === item.key && styles.selectedFilter]}
            textStyle={styles.filterText}
            showSelectedCheck={false}
          >
            {t(`documents.filters.${item.label}`)}
          </Chip>
        )}
      />
      <PrimaryButton
        label={t('documents.add')}
        icon="plus"
        onPress={() => navigation.navigate('DocumentForm')}
      />
    </View>
  );

  return (
    <ScreenContainer hero scroll={false}>
      <HeaderHero title={t('documents.title')} onBack={navigation.goBack} backLabel={t('common.back')}>
        {loading && documents.length === 0 ? (
          <>
            {header}
            <SkeletonPlaceholder lines={5} />
          </>
        ) : (
          <FlatList
            data={documents}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.gridRow}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={header}
            ListEmptyComponent={
              error ? (
                <View style={styles.retry}>
                  <Text style={styles.errorText}>{error}</Text>
                  <PrimaryButton label={t('common.retry')} onPress={refresh} />
                </View>
              ) : (
                <EmptyState
                  title={t('documents.emptyTitle')}
                  description={t('documents.emptyDescription')}
                />
              )
            }
            ListFooterComponent={
              loadingMore ? (
                <SkeletonPlaceholder lines={2} />
              ) : error && documents.length > 0 ? (
                <View style={styles.footerError}>
                  <Text style={styles.errorText}>{error}</Text>
                  <SecondaryButton label={t('common.retry')} onPress={refresh} />
                </View>
              ) : undefined
            }
            refreshControl={
              <RefreshControl
                refreshing={loading && documents.length > 0}
                onRefresh={refresh}
                tintColor={appColors.primary}
              />
            }
            onEndReached={() => void loadMore()}
            onEndReachedThreshold={0.45}
            renderItem={({ item }) => (
              <DocumentCard
                document={item}
                language={i18n.language}
                translate={t}
                onPress={() => openDocument(item)}
              />
            )}
          />
        )}
      </HeaderHero>
    </ScreenContainer>
  );
}

function DocumentCard({
  document,
  language,
  translate,
  onPress,
}: {
  document: FamilyDocument;
  language: string;
  translate: TFunction;
  onPress: () => void;
}) {
  const tint = getDocumentTint(document.type);
  const isPdf = document.image.format.toLowerCase() === 'pdf';
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.cardPressable}>
      <AppCard style={styles.documentCard}>
        <View style={[styles.preview, { backgroundColor: appColors[tint] }]}>
          {document.image.thumbnailUrl && !isPdf ? (
            <Image source={{ uri: document.image.thumbnailUrl }} style={styles.thumbnail} />
          ) : (
            <MaterialCommunityIcons
              name={isPdf ? 'file-pdf-box' : 'file-document-outline'}
              size={iconSizes.large}
              color={appColors.primary}
            />
          )}
          {document.expiryStatus ? (
            <Text
              style={[
                styles.expiryBadge,
                document.expiryStatus === 'expired' ? styles.expiredBadge : styles.expiringBadge,
              ]}
            >
              {translate(`documents.expiry.${document.expiryStatus}`)}
            </Text>
          ) : null}
        </View>
        <Text style={styles.documentTitle} numberOfLines={2}>
          {document.title}
        </Text>
        <Text style={[styles.typeChip, { backgroundColor: appColors[tint] }]} numberOfLines={1}>
          {translate(`documents.types.${document.type}`)}
        </Text>
        <Text style={styles.uploader} numberOfLines={1}>
          {translate('documents.uploadedBy', { name: document.uploadedBy.name })}
        </Text>
        {document.expiryDate ? (
          <Text style={styles.expiryDate} numberOfLines={1}>
            {translate('documents.expiresOn', {
              date: formatExpenseDate(document.expiryDate, language),
            })}
          </Text>
        ) : null}
      </AppCard>
    </Pressable>
  );
}

function getDocumentTint(type: FamilyDocumentType): keyof typeof appColors {
  if (type === 'electricity_bill') return 'butter';
  if (type === 'water_bill' || type === 'internet_bill') return 'sky';
  if (type === 'id_proof') return 'lavender';
  if (type === 'insurance') return 'mint';
  if (type === 'warranty') return 'peach';
  if (type === 'medical') return 'rose';
  return 'lavender';
}

const styles = StyleSheet.create({
  listHeader: { gap: spacing.md, paddingBottom: spacing.md },
  search: { minHeight: componentSizes.historySearchHeight },
  chips: { gap: spacing.sm, paddingVertical: spacing.xs },
  filterChip: { minHeight: componentSizes.touchTarget, justifyContent: 'center' },
  selectedFilter: { backgroundColor: appColors.accentTint },
  filterText: { color: appColors.text, fontSize: typography.caption },
  listContent: { gap: spacing.md, paddingBottom: spacing.xxl },
  gridRow: { gap: spacing.md },
  cardPressable: { flex: 1, minWidth: 0 },
  documentCard: { flex: 1, gap: spacing.sm, padding: spacing.md },
  preview: {
    height: componentSizes.documentThumbnailHeight,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.small,
  },
  thumbnail: { width: '100%', height: '100%', resizeMode: 'cover' },
  expiryBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  expiredBadge: { color: appColors.danger, backgroundColor: appColors.rose },
  expiringBadge: { color: appColors.text, backgroundColor: appColors.butter },
  documentTitle: {
    minHeight: componentSizes.documentTitleHeight,
    color: appColors.text,
    fontSize: typography.body,
    lineHeight: typography.body + spacing.xs,
    fontWeight: '700',
  },
  typeChip: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    color: appColors.primary,
    fontSize: typography.caption,
  },
  uploader: { color: appColors.secondaryText, fontSize: typography.caption },
  expiryDate: { color: appColors.secondaryText, fontSize: typography.caption },
  errorText: { color: appColors.danger, fontSize: typography.body },
  footerError: { alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  retry: { gap: spacing.md, padding: spacing.xl },
});
