import type { ReactElement, ReactNode } from 'react';
import { cloneElement, useRef } from 'react';
import { Animated, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from 'react-native-paper';
import { appColors, dashboardLayout, spacing, typography } from '../../theme/theme';

interface CollapsibleHeroProps {
  hero: ReactElement;
  miniTitle: string;
  miniAmount?: string;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function CollapsibleHero({
  hero,
  miniTitle,
  miniAmount,
  children,
  refreshing = false,
  onRefresh,
}: CollapsibleHeroProps) {
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const miniOpacity = scrollY.interpolate({
    inputRange: [70, 150],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const miniTranslateY = scrollY.interpolate({
    inputRange: [70, 150],
    outputRange: [-8, 0],
    extrapolate: 'clamp',
  });

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.safe}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.miniHeader,
          {
            top: insets.top + spacing.xs,
            opacity: miniOpacity,
            transform: [{ translateY: miniTranslateY }],
          },
        ]}
      >
        <Text style={styles.miniTitle} numberOfLines={1}>
          {miniTitle}
        </Text>
        {miniAmount ? (
          <Text style={styles.miniAmount} numberOfLines={1}>
            {miniAmount}
          </Text>
        ) : null}
      </Animated.View>
      <Animated.ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={appColors.primary}
            />
          ) : undefined
        }
      >
        {cloneElement(hero as ReactElement<{ scrollY?: Animated.Value }>, { scrollY })}
        <View style={styles.body}>{children}</View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: appColors.background },
  scroll: { flex: 1 },
  content: { paddingBottom: spacing.xxl },
  body: {
    gap: spacing.md,
    marginTop: -dashboardLayout.heroOverlap,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  miniHeader: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    zIndex: 20,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  miniTitle: { flex: 1, color: appColors.surface, fontSize: typography.body, fontWeight: '700' },
  miniAmount: { color: appColors.surface, fontSize: typography.subtitle, fontWeight: '800' },
});
