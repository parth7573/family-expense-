import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appColors, iconSizes, radii, spacing, typography } from '../../theme/theme';

interface TopToastProps {
  visible: boolean;
  message: string;
  tone?: 'success' | 'error';
  onDismiss: () => void;
  duration?: number;
}

export function TopToast({
  visible,
  message,
  tone = 'success',
  onDismiss,
  duration = 2500,
}: TopToastProps) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [duration, onDismiss, visible]);

  if (!visible) return null;
  const isSuccess = tone === 'success';

  return (
    <View
      style={[
        styles.toast,
        { top: insets.top + spacing.sm },
        isSuccess ? styles.success : styles.error,
      ]}
      accessibilityRole="alert"
    >
      <MaterialCommunityIcons
        name={isSuccess ? 'check-circle' : 'alert-circle'}
        size={iconSizes.medium}
        color={appColors.surface}
      />
      <Text style={styles.text} numberOfLines={2}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    zIndex: 100,
    minHeight: 52,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  success: { backgroundColor: appColors.success },
  error: { backgroundColor: appColors.danger },
  text: {
    flex: 1,
    color: appColors.surface,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
