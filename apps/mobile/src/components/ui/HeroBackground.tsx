import type { PropsWithChildren } from 'react';
import {
  Animated,
  StyleSheet,
  type ViewProps,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { appColors, dashboardLayout } from '../../theme/theme';

interface HeroBackgroundProps extends PropsWithChildren {
  style?: Animated.AnimatedProps<ViewProps>['style'];
}

export function HeroBackground({ children, style }: HeroBackgroundProps) {
  const { width } = useWindowDimensions();

  return (
    <Animated.View style={[styles.hero, style]}>
      <LinearGradient
        colors={[appColors.primary, appColors.heroBottom]}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      >
        <StatusBar style="light" />
        {children}
        <Svg
          pointerEvents="none"
          style={[styles.wave, { transform: [{ translateX: -width / 2 }] }]}
          width={width}
          height={dashboardLayout.heroWaveHeight}
          viewBox="0 0 400 40"
          preserveAspectRatio="none"
        >
          <Path
            d="M0 25 C95 40 170 8 260 19 C320 26 360 35 400 18 L400 40 L0 40 Z"
            fill={appColors.background}
          />
        </Svg>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'visible' },
  gradient: { flex: 1 },
  wave: { position: 'absolute', bottom: 0, left: '50%' },
});
