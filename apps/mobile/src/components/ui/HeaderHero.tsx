import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { Text } from 'react-native-paper';
import { appColors, radii, spacing, typography } from '../../theme/theme';

interface HeaderHeroProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
  subtitleStyle?: StyleProp<TextStyle>;
  subtitleNumberOfLines?: number;
  subtitleEllipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
  onBack?: () => void;
  backLabel?: string;
  accessory?: ReactNode;
  accessoryPosition?: 'leading' | 'trailing';
  meta?: ReactNode;
  showAccent?: boolean;
}

export function HeaderHero({
  title,
  subtitle,
  subtitleStyle,
  subtitleNumberOfLines,
  subtitleEllipsizeMode,
  onBack,
  backLabel,
  accessory,
  accessoryPosition = 'trailing',
  meta,
  showAccent = true,
  children,
}: HeaderHeroProps) {
  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          hitSlop={spacing.sm}
          onPress={onBack}
          style={styles.backButton}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={appColors.surface} />
        </Pressable>
      ) : null}
      <View style={styles.heroContent}>
        {accessoryPosition === 'leading' ? accessory : null}
        <View style={styles.titleArea}>
          {showAccent ? <View style={styles.accentDot} /> : null}
          <Text variant="headlineLarge" style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitle, subtitleStyle]}
              numberOfLines={subtitleNumberOfLines}
              ellipsizeMode={subtitleEllipsizeMode}
            >
              {subtitle}
            </Text>
          ) : null}
          {meta}
        </View>
        {accessoryPosition === 'trailing' ? accessory : null}
      </View>
      <View style={styles.sheet}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: appColors.primary },
  backButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xl,
    marginTop: spacing.sm,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  titleArea: { flex: 1, gap: spacing.sm },
  accentDot: {
    width: spacing.sm,
    height: spacing.sm,
    borderRadius: radii.large,
    backgroundColor: appColors.accent,
  },
  title: {
    color: appColors.surface,
    fontSize: typography.hero,
    lineHeight: typography.hero + spacing.sm,
    fontWeight: '700',
  },
  subtitle: {
    color: appColors.heroText,
    fontSize: typography.body,
    lineHeight: typography.body + spacing.sm,
  },
  sheet: {
    flex: 1,
    marginTop: -spacing.lg,
    padding: spacing.xl,
    gap: spacing.lg,
    backgroundColor: appColors.surface,
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
  },
});
