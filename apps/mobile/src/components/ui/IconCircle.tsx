import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { appColors, componentSizes, iconSizes, radii } from '../../theme/theme';

interface IconCircleProps {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  size?: number;
  iconSize?: number;
  color?: string;
  backgroundColor?: string;
}

export function IconCircle({
  icon,
  size = componentSizes.touchTarget,
  iconSize = iconSizes.medium,
  color = appColors.primary,
  backgroundColor = appColors.accentTint,
}: IconCircleProps) {
  return (
    <View style={[styles.circle, { width: size, height: size, backgroundColor }]}>
      <MaterialCommunityIcons name={icon} size={iconSize} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
});
