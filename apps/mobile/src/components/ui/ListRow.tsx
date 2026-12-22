import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { TouchableRipple, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { appColors, radii, spacing, typography } from '../../theme/theme';
import { IconCircle } from './IconCircle';

interface ListRowProps {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  iconColor?: string;
  iconBackgroundColor?: string;
  right?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  minHeight?: number;
}

export function ListRow({
  title,
  subtitle,
  leading,
  icon,
  iconColor,
  iconBackgroundColor,
  right,
  onPress,
  accessibilityLabel,
  minHeight,
}: ListRowProps) {
  return (
    <TouchableRipple
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? title}
      style={styles.ripple}
      borderless
    >
      <View style={[styles.row, minHeight ? { minHeight } : null]}>
        {leading || icon ? (
          <View style={styles.leading}>
            {leading ??
              (icon ? (
                <IconCircle
                  icon={icon}
                  color={iconColor}
                  backgroundColor={iconBackgroundColor}
                />
              ) : null)}
          </View>
        ) : null}
        <View style={styles.copy}>
          <Text variant="titleMedium" style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="bodyMedium" style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  ripple: { borderRadius: radii.small },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  leading: { alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  subtitle: { color: appColors.secondaryText, fontSize: typography.caption },
  right: { alignItems: 'center', justifyContent: 'center' },
});
