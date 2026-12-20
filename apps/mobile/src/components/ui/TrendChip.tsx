import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, componentSizes, iconSizes, radii, spacing, typography } from '../../theme/theme';

interface TrendChipProps {
  percentChange: number;
  label: string;
  lowerIsBetter?: boolean;
}

export function TrendChip({ percentChange, label, lowerIsBetter = true }: TrendChipProps) {
  const isPositive = lowerIsBetter ? percentChange <= 0 : percentChange >= 0;
  const color = isPositive ? appColors.success : appColors.danger;
  const backgroundColor = isPositive ? appColors.mint : appColors.rose;
  return (
    <View style={[styles.chip, { backgroundColor }]}>
      <MaterialCommunityIcons
        name={percentChange < 0 ? 'trending-down' : 'trending-up'}
        size={iconSizes.small}
        color={color}
      />
      <Text style={[styles.label, { color }]} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: componentSizes.touchTarget - spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  label: { fontSize: typography.caption, fontWeight: '700' },
});
