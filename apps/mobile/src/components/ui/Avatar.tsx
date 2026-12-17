import { Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, avatarSizes, radii } from '../../theme/theme';

export type AvatarSize = 'sm' | 'md' | 'lg';
export type AvatarTint = 'lavender' | 'peach' | 'mint' | 'sky' | 'butter' | 'rose';

interface AvatarProps {
  name: string;
  imageUri?: string | null;
  size?: AvatarSize;
  tint?: AvatarTint;
}

const tintColors: Record<AvatarTint, string> = {
  lavender: appColors.lavender,
  peach: appColors.peach,
  mint: appColors.mint,
  sky: appColors.sky,
  butter: appColors.butter,
  rose: appColors.rose,
};

export function Avatar({ name, imageUri, size = 'md', tint = 'mint' }: AvatarProps) {
  const dimension = avatarSizes[size];
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <View
      accessibilityLabel={name}
      style={[
        styles.avatar,
        {
          width: dimension,
          height: dimension,
          borderRadius: radii.pill,
          backgroundColor: tintColors[tint],
        },
      ]}
    >
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.image} />
      ) : (
        <Text
          style={{
            fontSize: Math.round(dimension * 0.34),
            fontWeight: '700',
            color: appColors.primary,
          }}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
