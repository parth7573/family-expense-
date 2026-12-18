import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import { appColors, componentSizes, iconSizes, radii, spacing, typography } from '../../theme/theme';
import { pickImageFile, type PickedDocumentFile } from '../../utils/documentFiles';
import { friendlyError } from '../../utils/friendlyError';

interface ReceiptPickerProps {
  uri?: string | null;
  progress?: number | null;
  disabled?: boolean;
  onPick: (file: PickedDocumentFile) => void;
  onRemove: () => void;
  onError: (message: string) => void;
}

export function ReceiptPicker({
  uri,
  progress,
  disabled = false,
  onPick,
  onRemove,
  onError,
}: ReceiptPickerProps) {
  const { t } = useTranslation();

  const selectImage = async (source: 'camera' | 'gallery') => {
    try {
      const file = await pickImageFile(source, t);
      if (file) onPick(file);
    } catch (error) {
      onError(friendlyError(error, t));
    }
  };

  const openOptions = () => {
    Alert.alert(t('documents.receiptTitle'), undefined, [
      { text: t('documents.takePhoto'), onPress: () => void selectImage('camera') },
      { text: t('documents.choosePhoto'), onPress: () => void selectImage('gallery') },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {uri ? (
          <Image source={{ uri }} style={styles.preview} />
        ) : (
          <View style={styles.iconBox}>
            <MaterialCommunityIcons
              name="receipt-text-outline"
              size={iconSizes.medium}
              color={appColors.primary}
            />
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={openOptions}
          style={styles.copy}
        >
          <Text style={styles.title}>{t(uri ? 'documents.replaceReceipt' : 'documents.addReceipt')}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {t('documents.receiptImageHint')}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(uri ? 'documents.removeReceipt' : 'documents.addReceipt')}
          disabled={disabled}
          onPress={uri ? onRemove : openOptions}
          style={styles.action}
        >
          <MaterialCommunityIcons
            name={uri ? 'close-circle-outline' : 'plus-circle-outline'}
            size={iconSizes.medium}
            color={uri ? appColors.danger : appColors.primary}
          />
        </Pressable>
      </View>
      {progress !== null && progress !== undefined ? (
        <ProgressBar progress={progress} color={appColors.primary} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: {
    minHeight: componentSizes.touchTarget + spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.small,
    backgroundColor: appColors.background,
  },
  preview: {
    width: componentSizes.receiptPreview,
    height: componentSizes.receiptPreview,
    borderRadius: radii.small,
  },
  iconBox: {
    width: componentSizes.receiptPreview,
    height: componentSizes.receiptPreview,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.small,
    backgroundColor: appColors.sky,
  },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  title: { color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  subtitle: { color: appColors.secondaryText, fontSize: typography.caption },
  action: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
