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
            accessibilityLabel={action.label}
            onPress={action.onPress}
            style={styles.action}
          >
            <IconCircle
              icon={action.icon}
              size={componentSizes.touchTarget}
              iconSize={iconSizes.medium}
              backgroundColor={action.backgroundColor ?? appColors.accentTint}
            />
            <Text style={[styles.label, titleStyle]} numberOfLines={1}>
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
  label: { color: appColors.text, fontSize: typography.caption, fontWeight: '600', textAlign: 'center' },
});
