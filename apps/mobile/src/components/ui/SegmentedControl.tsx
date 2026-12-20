import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, componentSizes, radii, spacing, typography } from '../../theme/theme';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <View style={styles.track}>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected ? styles.selected : null]}
          >
            <Text style={[styles.label, selected ? styles.selectedLabel : null]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: appColors.surfaceVariant,
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    minWidth: 0,
    minHeight: componentSizes.touchTarget - spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
  },
  selected: { backgroundColor: appColors.surface },
  label: { color: appColors.secondaryText, fontSize: typography.caption, fontWeight: '600' },
  selectedLabel: { color: appColors.primary, fontWeight: '700' },
});
