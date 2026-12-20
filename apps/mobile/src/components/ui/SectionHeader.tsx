import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { appColors, componentSizes, spacing, typography } from '../../theme/theme';

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  right?: ReactNode;
}

export function SectionHeader({ title, actionLabel, onAction, right }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      {right ??
        (actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            style={styles.action}
          >
            <Text style={styles.actionText} numberOfLines={1}>
              {actionLabel}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={componentSizes.searchIcon}
              color={appColors.primary}
            />
          </Pressable>
        ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: { flex: 1, color: appColors.text, fontSize: typography.section, fontWeight: '700' },
  action: { minHeight: componentSizes.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actionText: { color: appColors.primary, fontSize: typography.caption, fontWeight: '700' },
});
