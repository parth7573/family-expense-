import { StyleSheet, View, type ViewStyle } from 'react-native';
import { appColors, radii, spacing } from '../../theme/theme';

interface ProgressBarProps {
  progress: number;
  color?: string;
  trackColor?: string;
  height?: number;
  style?: ViewStyle;
}

export function ProgressBar({
  progress,
  color = appColors.primary,
  trackColor = appColors.surfaceVariant,
  height = spacing.sm,
  style,
}: ProgressBarProps) {
  const boundedProgress = Math.min(Math.max(progress, 0), 1);
  return (
    <View style={[styles.track, { height, backgroundColor: trackColor }, style]}>
      <View style={[styles.fill, { width: `${boundedProgress * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', borderRadius: radii.pill },
  fill: { height: '100%', borderRadius: radii.pill },
});
