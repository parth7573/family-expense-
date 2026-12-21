import { Pressable, StyleSheet, View, type ColorValue, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import {
  appColors,
  componentSizes,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../theme/theme';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
  removeAccessibilityLabel?: string;
  compact?: boolean;
  style?: ViewStyle;
  labelColor?: ColorValue;
}

export function Chip({
  label,
  selected = false,
  onPress,
  onRemove,
  removeAccessibilityLabel,
  compact = false,
  style,
  labelColor,
}: ChipProps) {
  const content = (
    <>
      <Text
        style={[
          styles.label,
          compact && styles.compactLabel,
          selected ? styles.selectedLabel : null,
          labelColor ? { color: labelColor } : null,
        ]}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {label}
      </Text>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={removeAccessibilityLabel}
          onPress={onRemove}
          hitSlop={spacing.sm}
          style={styles.removeAction}
        >
          <MaterialCommunityIcons
            name="close"
            size={iconSizes.small - spacing.xs}
            color={selected ? appColors.surface : appColors.secondaryText}
          />
        </Pressable>
      ) : null}
    </>
  );

  if (onRemove) {
    return (
      <View
        style={[
          styles.chip,
          compact ? styles.compact : null,
          selected ? styles.selected : styles.unselected,
          style,
        ]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.chip,
        compact ? styles.compact : null,
        selected ? styles.selected : styles.unselected,
        style,
      ]}
    >
      {content}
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
    flexDirection: 'row',
    gap: spacing.xs,
  },
  compact: {
    height: componentSizes.historySearchHeight - spacing.md,
    minHeight: componentSizes.historySearchHeight - spacing.md,
    minWidth: 0,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    flexGrow: 0,
    flexShrink: 0,
  },
  selected: { backgroundColor: appColors.primary, borderColor: appColors.primary },
  unselected: { backgroundColor: appColors.surface, borderColor: appColors.border },
  label: {
    flexShrink: 1,
    color: appColors.text,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  compactLabel: { flexGrow: 0 },
  selectedLabel: { color: appColors.surface },
  removeAction: { alignItems: 'center', justifyContent: 'center' },
});
