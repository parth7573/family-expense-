import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, spacing, typography } from '../../theme/theme';
import { AppCard } from './AppCard';

interface StatCardProps {
  label: string;
  value: string;
  style?: StyleProp<ViewStyle>;
  detail?: string;
}

export function StatCard({ label, value, style, detail }: StatCardProps) {
  return (
    <AppCard style={[styles.card, style]}>
      <View style={styles.copy}>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        <Text style={styles.value} numberOfLines={2} adjustsFontSizeToFit>
          {value}
        </Text>
        {detail ? (
          <Text style={styles.detail} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 0, padding: spacing.md },
  copy: { minHeight: spacing.xxl + spacing.lg, justifyContent: 'space-between', gap: spacing.sm },
  label: { color: appColors.secondaryText, fontSize: typography.caption, fontWeight: '600' },
  value: { color: appColors.text, fontSize: typography.subtitle, fontWeight: '800' },
  detail: { color: appColors.secondaryText, fontSize: typography.caption },
});
