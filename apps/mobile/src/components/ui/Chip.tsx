import { Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, componentSizes, radii, spacing, typography } from '../../theme/theme';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}

export function Chip({ label, selected = false, onPress, style }: ChipProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      style={[styles.chip, selected ? styles.selected : styles.unselected, style]}
    >
      <Text style={[styles.label, selected ? styles.selectedLabel : null]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: componentSizes.touchTarget,
    minWidth: componentSizes.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  selected: { backgroundColor: appColors.primary, borderColor: appColors.primary },
  unselected: { backgroundColor: appColors.surface, borderColor: appColors.border },
  label: { color: appColors.text, fontSize: typography.caption, fontWeight: '600' },
  selectedLabel: { color: appColors.surface },
});
