import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appColors, componentSizes, iconSizes, spacing, typography } from '../../theme/theme';

interface ScreenHeaderProps {
  title: string;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  close?: boolean;
  rightAction?: ReactNode;
  safeAreaTop?: boolean;
}

export function ScreenHeader({
  title,
  onBack,
  backAccessibilityLabel,
  close = false,
  rightAction,
  safeAreaTop = true,
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const topInset = safeAreaTop ? insets.top : 0;
  return (
    <View style={[styles.header, { height: componentSizes.touchTarget + spacing.sm + topInset, paddingTop: topInset }]}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backAccessibilityLabel}
          onPress={onBack}
          hitSlop={spacing.xs}
          style={styles.action}
        >
          <MaterialCommunityIcons
            name={close ? 'close' : 'arrow-left'}
            size={iconSizes.medium}
            color={appColors.text}
          />
        </Pressable>
      ) : null}
      <Text style={[styles.title, !onBack && styles.titleInset]} numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.right}>{rightAction}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: appColors.background,
  },
  action: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: appColors.text,
    fontSize: typography.title,
    fontWeight: '700',
  },
  titleInset: { paddingLeft: spacing.screen },
  right: {
    width: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
