import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { TouchableRipple, Text } from 'react-native-paper';
import { appColors, radii, spacing, typography } from '../../theme/theme';

interface ListRowProps {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}

export function ListRow({
  title,
  subtitle,
  leading,
  right,
  onPress,
  accessibilityLabel,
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
      <View style={styles.row}>
        {leading ? <View style={styles.leading}>{leading}</View> : null}
        <View style={styles.copy}>
          <Text variant="titleMedium" style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="bodyMedium" style={styles.subtitle}>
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
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  leading: { alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: appColors.text, fontSize: typography.body, fontWeight: '600' },
  subtitle: { color: appColors.secondaryText, fontSize: typography.body },
  right: { alignItems: 'center', justifyContent: 'center' },
});
