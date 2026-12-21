import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  StatusBar,
  View,
} from 'react-native';
import { appColors, componentSizes, iconSizes, spacing } from '../../theme/theme';

interface ImageViewerProps {
  visible: boolean;
  uri: string;
  closeLabel: string;
  shareLabel: string;
  onClose: () => void;
  onShare: () => void;
  onImageError: () => void;
}

export function ImageViewer({
  visible,
  uri,
  closeLabel,
  shareLabel,
  onClose,
  onShare,
  onImageError,
}: ImageViewerProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const [zoomed, setZoomed] = useState(false);
  const lastTap = useRef(0);

  const handleImagePress = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      const nextZoomed = !zoomed;
      setZoomed(nextZoomed);
      Animated.spring(scale, {
        toValue: nextZoomed ? 2 : 1,
        useNativeDriver: true,
      }).start();
    }
    lastTap.current = now;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <StatusBar barStyle="light-content" />
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onClose}
            style={styles.action}
          >
            <MaterialCommunityIcons name="close" size={iconSizes.medium} color={appColors.surface} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shareLabel}
            onPress={onShare}
            style={styles.action}
          >
            <MaterialCommunityIcons
              name="share-variant"
              size={iconSizes.medium}
              color={appColors.surface}
            />
          </Pressable>
        </View>
        {Platform.OS === 'ios' ? (
          <ScrollView
            style={styles.imageViewport}
            contentContainerStyle={styles.zoomContent}
            minimumZoomScale={1}
            maximumZoomScale={4}
            centerContent
          >
            <Image
              source={{ uri }}
              style={styles.image}
              resizeMode="contain"
              onError={onImageError}
            />
          </ScrollView>
        ) : (
          <Pressable
            accessibilityRole="image"
            onPress={handleImagePress}
            style={styles.imageViewport}
          >
            <Animated.View style={[styles.zoomContent, { transform: [{ scale }] }]}>
              <Image
                source={{ uri }}
                style={styles.image}
                resizeMode="contain"
                onError={onImageError}
              />
            </Animated.View>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: appColors.viewerBackground,
    justifyContent: 'center',
  },
  actions: {
    position: 'absolute',
    top: spacing.xl,
    right: spacing.md,
    zIndex: 2,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageViewport: { flex: 1 },
  zoomContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
});
