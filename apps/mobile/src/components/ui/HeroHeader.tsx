import type { PropsWithChildren, ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appColors, spacing, typography } from '../../theme/theme';
import { Logo } from './Logo';
import { HeroBackground } from './HeroBackground';

interface HeroHeaderProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
  leftAction?: ReactNode;
  rightAction?: ReactNode;
  logo?: ReactNode;
  scrollY?: Animated.Value;
  compact?: boolean;
}

const FULL_HERO_HEIGHT = 300;
const COMPACT_HERO_HEIGHT = 112;

export function HeroHeader({
  title,
  subtitle,
  leftAction,
  rightAction,
  logo,
  scrollY,
  compact = false,
  children,
}: HeroHeaderProps) {
  const insets = useSafeAreaInsets();
  const heroScroll = scrollY ?? new Animated.Value(0);
  const heroHeight = heroScroll.interpolate({
    inputRange: [0, 180],
    outputRange: [compact ? 220 : FULL_HERO_HEIGHT, COMPACT_HERO_HEIGHT],
    extrapolate: 'clamp',
  });
  const contentOpacity = heroScroll.interpolate({
    inputRange: [0, 120],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const heroOpacity = heroScroll.interpolate({
    inputRange: [0, 180],
    outputRange: [1, 0.82],
    extrapolate: 'clamp',
  });

  return (
    <HeroBackground style={{ height: heroHeight, opacity: heroOpacity }}>
        <Animated.View
          style={[
            styles.content,
            { paddingTop: insets.top + spacing.lg, opacity: contentOpacity },
          ]}
        >
          <View style={styles.topRow}>
            {logo ?? <Logo />}
            <View style={styles.titleCopy}>
              <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={2}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <View style={styles.actionSlot}>{leftAction ?? rightAction}</View>
          </View>
          {children ? <Animated.View style={styles.children}>{children}</Animated.View> : null}
        </Animated.View>
    </HeroBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titleCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  title: {
    color: appColors.surface,
    fontSize: typography.title,
    lineHeight: typography.title + spacing.sm,
    fontWeight: '700',
  },
  subtitle: { color: appColors.heroText, fontSize: typography.body, lineHeight: typography.body + spacing.xs },
  actionSlot: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  children: { gap: spacing.md },
});
