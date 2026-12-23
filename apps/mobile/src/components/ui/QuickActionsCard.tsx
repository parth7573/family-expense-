import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextStyle, View, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { appColors, componentSizes, iconSizes, spacing, typography } from '../../theme/theme';
import { AppCard } from './AppCard';
import { IconCircle } from './IconCircle';

export interface QuickAction {
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress: () => void;
  backgroundColor?: string;
  badge?: string | number;
}

interface QuickActionsCardProps {
  actions: QuickAction[];
  style?: ViewStyle;
  title?: string;
  titleStyle?: TextStyle;
  rightAction?: ReactNode;
}

export function QuickActionsCard({ actions, style, title, titleStyle, rightAction }: QuickActionsCardProps) {
  return (
    <AppCard style={[styles.card, style]} title={title} rightAction={rightAction}>
      <View style={styles.row}>
        {actions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            accessibilityLabel={
              action.badge ? `${action.label}, ${action.badge}` : action.label
            }
            onPress={action.onPress}
            style={styles.action}
          >
            <View style={styles.iconWrap}>
              <IconCircle
                icon={action.icon}
                size={componentSizes.touchTarget}
                iconSize={iconSizes.medium}
                backgroundColor={action.backgroundColor ?? appColors.accentTint}
              />
              {action.badge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText} numberOfLines={1}>
                    {action.badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[styles.label, titleStyle]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1, minWidth: 0, minHeight: componentSizes.touchTarget, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  iconWrap: { position: 'relative' },
  badge: {
    position: 'absolute',
    top: -spacing.xs,
    right: -spacing.xs,
    minWidth: spacing.lg,
    height: spacing.lg,
    paddingHorizontal: spacing.xs,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: appColors.danger,
    borderWidth: 2,
    borderColor: appColors.surface,
  },
  badgeText: { color: appColors.surface, fontSize: 10, lineHeight: 12, fontWeight: '700' },
  label: { color: appColors.text, fontSize: typography.caption, fontWeight: '600', textAlign: 'center' },
});
