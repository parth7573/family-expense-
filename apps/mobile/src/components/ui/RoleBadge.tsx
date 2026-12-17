import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, radii, spacing } from '../../theme/theme';

interface RoleBadgeProps {
  role: 'admin' | 'member';
  adminLabel: string;
  memberLabel: string;
}

export function RoleBadge({ role, adminLabel, memberLabel }: RoleBadgeProps) {
  const isAdmin = role === 'admin';
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: isAdmin ? appColors.accentTint : appColors.surfaceVariant },
      ]}
    >
      <Text
        style={[styles.label, { color: isAdmin ? appColors.primaryDark : appColors.secondaryText }]}
      >
        {isAdmin ? adminLabel : memberLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.large,
  },
  label: { fontSize: 14, fontWeight: '700' },
});
