import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  appColors,
  componentSizes,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../theme/theme';
import { HeroBackground } from './HeroBackground';

interface SlimHeroProps {
  title: string;
  onBack: () => void;
  backAccessibilityLabel: string;
  close?: boolean;
  rightAction?: ReactNode;
}

export function SlimHero({
  title,
  onBack,
  backAccessibilityLabel,
  close = false,
  rightAction,
}: SlimHeroProps) {
  const insets = useSafeAreaInsets();

  return (
    <HeroBackground
      style={{ height: insets.top + componentSizes.slimHeroHeight }}
    >
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + spacing.xs, paddingBottom: spacing.xxl - spacing.sm },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backAccessibilityLabel}
          onPress={onBack}
          style={styles.backButton}
        >
          <MaterialCommunityIcons
            name={close ? 'close' : 'arrow-left'}
            size={iconSizes.medium}
            color={appColors.surface}
          />
        </Pressable>
        <Text
          style={styles.title}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {title}
        </Text>
        <View style={styles.actionSlot}>{rightAction}</View>
      </View>
    </HeroBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  backButton: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: appColors.heroAction,
  },
  title: {
    flex: 1,
    minWidth: 0,
    paddingTop: spacing.sm,
    color: appColors.surface,
    fontSize: typography.compactHeroTitle,
    lineHeight: typography.compactHeroTitle + spacing.xs,
    fontWeight: '700',
  },
  actionSlot: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
