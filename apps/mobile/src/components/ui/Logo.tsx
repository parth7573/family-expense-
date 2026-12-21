import { Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, radii, typography } from '../../theme/theme';

interface LogoProps {
  size?: number;
  imageUri?: string | null;
}

export function Logo({ size = 44, imageUri }: LogoProps) {
  return (
    <View
      accessibilityLabel="GharKhata"
      style={[
        styles.logo,
        { width: size, height: size, borderRadius: radii.pill },
      ]}
    >
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.image} />
      ) : (
        <Text style={[styles.initial, { fontSize: Math.round(size * 0.52) }]}>G</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: appColors.surface,
  },
  image: { width: '100%', height: '100%' },
  initial: { color: appColors.primary, fontWeight: '800', lineHeight: typography.heading + 4 },
});
