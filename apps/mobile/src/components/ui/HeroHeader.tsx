import type { PropsWithChildren, ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appColors, dashboardLayout, radii, spacing, typography } from '../../theme/theme';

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
    <Animated.View style={[styles.hero, { height: heroHeight, opacity: heroOpacity }]}>
      <LinearGradient
        colors={[appColors.primary, appColors.heroBottom]}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      >
        <StatusBar style="light" />
        <Animated.View
          style={[
            styles.content,
            { paddingTop: insets.top + spacing.lg, opacity: contentOpacity },
          ]}
        >
          <View style={styles.topRow}>
            {logo ?? (
              <View style={styles.logo}>
                <Text style={styles.logoText}>G</Text>
              </View>
            )}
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
        <Svg
          pointerEvents="none"
          style={styles.wave}
          width="100%"
          height={dashboardLayout.heroWaveHeight}
          viewBox="0 0 400 40"
          preserveAspectRatio="none"
        >
          <Path d="M0 25 C95 40 170 8 260 19 C320 26 360 35 400 18 L400 40 L0 40 Z" fill={appColors.background} />
        </Svg>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden' },
  gradient: { flex: 1 },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logo: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: appColors.surface,
  },
  logoText: { color: appColors.primary, fontSize: typography.title, fontWeight: '800' },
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
  wave: { position: 'absolute', bottom: 0, left: 0 },
});
