import { Image, StyleSheet, View } from 'react-native';
import { appColors, radii } from '../../theme/theme';
import spendocIcon from '../../../assets/icon.png';

interface LogoProps {
  size?: number;
  imageUri?: string | null;
}

export function Logo({ size = 44, imageUri }: LogoProps) {
  return (
    <View
      accessibilityLabel="Spendoc"
      style={[
        styles.logo,
        { width: size, height: size, borderRadius: radii.pill },
      ]}
    >
      <Image
        source={imageUri ? { uri: imageUri } : spendocIcon}
        style={styles.image}
        resizeMode="contain"
      />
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
});
