import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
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
import { Chip } from './Chip';
import { Logo } from './Logo';

interface CompactHeroProfile {
  name: string;
  email: string;
  familyName?: string;
  imageUri?: string | null;
}

interface StandardCompactHeroProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  rightAction?: ReactNode;
  logo?: ReactNode;
  profile?: never;
}

interface ProfileCompactHeroProps {
  profile: CompactHeroProfile;
  title?: never;
  subtitle?: never;
  onBack?: never;
  backAccessibilityLabel?: never;
  rightAction?: never;
  logo?: never;
}

type CompactHeroProps = StandardCompactHeroProps | ProfileCompactHeroProps;

export function CompactHero(props: CompactHeroProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.hero, { height: insets.top + componentSizes.compactHeroHeight }]}>
      <LinearGradient
        colors={[appColors.primary, appColors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <StatusBar style="light" />
        {props.profile ? (
          <View style={[styles.profileContent, { paddingTop: insets.top }]}>
            <View style={styles.profileRow}>
              <Logo size={64} imageUri={props.profile.imageUri} />
              <View style={styles.profileCopy}>
                <Text style={styles.profileName} numberOfLines={1} adjustsFontSizeToFit>
                  {props.profile.name}
                </Text>
                <Text style={styles.profileEmail} numberOfLines={1} ellipsizeMode="middle">
                  {props.profile.email}
                </Text>
                {props.profile.familyName ? (
                  <Chip
                    label={props.profile.familyName}
                    compact
                    labelColor={appColors.surface}
                    style={styles.familyChip}
                  />
                ) : null}
              </View>
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.content,
              { paddingTop: insets.top + spacing.xs, paddingBottom: spacing.sm },
            ]}
          >
            <View style={styles.topRow}>
              {props.onBack ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={props.backAccessibilityLabel}
                  onPress={props.onBack}
                  style={styles.backButton}
                >
                  <MaterialCommunityIcons
                    name="arrow-left"
                    size={iconSizes.medium}
                    color={appColors.surface}
                  />
                </Pressable>
              ) : (
                <View style={styles.actionSlot} />
              )}
              <View style={styles.actionSlot}>
                {props.rightAction ?? props.logo ?? <Logo size={36} />}
              </View>
            </View>
            <View style={styles.copy}>
              <Text
                style={styles.title}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {props.title}
              </Text>
              {props.subtitle ? (
                <Text
                  style={styles.subtitle}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {props.subtitle}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </LinearGradient>
    </View>
  );
}

export function CompactHeroBody({
  children,
  style,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.body, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  hero: {
    overflow: 'hidden',
    borderBottomLeftRadius: radii.large,
    borderBottomRightRadius: radii.large,
  },
  gradient: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.screen,
    gap: spacing.lg,
  },
  topRow: {
    height: componentSizes.touchTarget,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: appColors.heroAction,
  },
  actionSlot: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { gap: spacing.xs, minWidth: 0 },
  title: {
    color: appColors.surface,
    fontSize: typography.compactHeroTitle,
    lineHeight: typography.compactHeroTitle + spacing.xs,
    fontWeight: '700',
  },
  subtitle: {
    color: appColors.heroSubtitle,
    fontSize: typography.compactHeroSubtitle,
    lineHeight: typography.compactHeroSubtitle + spacing.xs,
  },
  profileContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.screen,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  profileCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  profileName: {
    color: appColors.surface,
    fontSize: typography.title,
    lineHeight: typography.title + spacing.xs,
    fontWeight: '700',
  },
  profileEmail: {
    color: appColors.heroSubtitle,
    fontSize: typography.compactHeroProfileEmail,
  },
  familyChip: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: appColors.heroChipBackground,
    borderColor: appColors.heroChipBorder,
  },
  body: {
    flex: 1,
    zIndex: 1,
    marginTop: -spacing.xl,
    overflow: 'hidden',
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
    backgroundColor: appColors.background,
  },
});
