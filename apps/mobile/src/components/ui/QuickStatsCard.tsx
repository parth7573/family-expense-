import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, componentSizes, spacing, typography } from '../../theme/theme';
import { AppCard } from './AppCard';

export interface QuickStatItem {
  label: string;
  value: string;
  detail?: string;
}

interface QuickStatsCardProps {
  items: QuickStatItem[];
  title?: string;
  style?: StyleProp<ViewStyle>;
}

export function QuickStatsCard({ items, title, style }: QuickStatsCardProps) {
  return (
    <AppCard title={title} style={[!title && styles.untitledCard, style]}>
      <View style={styles.row}>
        {items.map((item, index) => (
          <View key={`${item.label}-${index}`} style={styles.itemGroup}>
            <View style={styles.item}>
              <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit>
                {item.label}
              </Text>
              <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
                {item.value}
              </Text>
              {item.detail ? (
                <Text style={styles.detail} numberOfLines={2}>
                  {item.detail}
                </Text>
              ) : null}
            </View>
            {index < items.length - 1 ? <View style={styles.divider} /> : null}
          </View>
        ))}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  untitledCard: { paddingHorizontal: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  itemGroup: { flex: 1, minWidth: 0, flexDirection: 'row' },
  item: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  divider: {
    width: componentSizes.divider,
    backgroundColor: appColors.border,
  },
  label: {
    width: '100%',
    color: appColors.secondaryText,
    fontSize: typography.caption,
    fontWeight: '600',
    textAlign: 'center',
  },
  value: {
    maxWidth: '100%',
    color: appColors.text,
    fontSize: typography.subtitle,
    fontWeight: '800',
    textAlign: 'center',
  },
  detail: {
    maxWidth: '100%',
    color: appColors.secondaryText,
    fontSize: typography.caption,
    lineHeight: typography.caption + spacing.xs,
    textAlign: 'center',
  },
});
