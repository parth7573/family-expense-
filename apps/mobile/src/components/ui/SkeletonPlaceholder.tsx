import { StyleSheet, View } from 'react-native';
import { appColors, radii, spacing } from '../../theme/theme';

interface SkeletonPlaceholderProps {
  lines?: number;
}

export function SkeletonPlaceholder({ lines = 3 }: SkeletonPlaceholderProps) {
  return (
    <View accessibilityRole="progressbar" style={styles.container}>
      {Array.from({ length: lines }, (_, index) => (
        <View key={index} style={[styles.line, index === lines - 1 && styles.shortLine]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, padding: spacing.lg },
  line: {
    height: spacing.lg,
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  shortLine: { width: '62%' },
});
