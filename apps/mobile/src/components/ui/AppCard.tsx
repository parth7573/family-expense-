import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, radii, shadows, spacing, typography } from '../../theme/theme';

interface AppCardProps extends PropsWithChildren {
  title?: string;
  subtitle?: string;
  rightAction?: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function AppCard({ title, subtitle, rightAction, children, style, contentStyle }: AppCardProps) {
  return (
    <View style={[styles.card, style]}>
      {title || subtitle || rightAction ? (
        <View style={styles.header}>
          <View style={styles.headingCopy}>
            {title ? <Text style={styles.title} numberOfLines={2}>{title}</Text> : null}
            {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
          </View>
          {rightAction}
        </View>
      ) : null}
      {contentStyle ? <View style={contentStyle}>{children}</View> : children}
    </View>
  );
}

export const Card = AppCard;

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.card,
    backgroundColor: appColors.surface,
    ...shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  headingCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  title: { color: appColors.text, fontSize: typography.cardTitle, fontWeight: '700' },
  subtitle: { color: appColors.secondaryText, fontSize: typography.caption },
});
