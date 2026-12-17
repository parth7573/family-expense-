import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { CategoryColorKey, CategoryIconKey } from '@family-expense-manager/shared';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  appColors,
  componentSizes,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../theme/theme';
import { formatPaise } from '../../utils/currency';

interface ExpenseRowProps {
  title: string;
  subtitle: string;
  amountPaise: number;
  locale: string;
  icon?: CategoryIconKey;
  color?: CategoryColorKey;
  onPress: () => void;
}

export function ExpenseRow({
  title,
  subtitle,
  amountPaise,
  locale,
  icon = 'dots-horizontal-circle-outline',
  color,
  onPress,
}: ExpenseRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${formatPaise(amountPaise, locale)}`}
      onPress={onPress}
      style={styles.row}
    >
      <View
        style={[
          styles.categoryCircle,
          { backgroundColor: color ? appColors[color] : appColors.surfaceVariant },
        ]}
      >
        <MaterialCommunityIcons name={icon} size={iconSizes.small} color={appColors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">
          {subtitle}
        </Text>
      </View>
      <Text style={styles.amount} numberOfLines={1}>
        {formatPaise(amountPaise, locale)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    height: componentSizes.historyRowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  categoryCircle: {
    width: componentSizes.historyCategoryCircle,
    height: componentSizes.historyCategoryCircle,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  title: { color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  subtitle: { color: appColors.secondaryText, fontSize: typography.historySubtitle },
  amount: {
    flexShrink: 0,
    color: appColors.text,
    fontSize: typography.historyAmount,
    fontWeight: '800',
  },
});
