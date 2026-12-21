import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appColors, spacing } from '../../theme/theme';

interface ScreenContainerProps extends PropsWithChildren {
  hero?: boolean;
  scroll?: boolean;
  padded?: boolean;
  safeAreaTop?: boolean;
}

export function ScreenContainer({
  children,
  hero = false,
  scroll = true,
  padded = true,
  safeAreaTop = true,
}: ScreenContainerProps) {
  const backgroundColor = hero ? appColors.primary : appColors.background;
  const contentPadding = padded ? styles.paddedContent : styles.unpaddedContent;

  return (
    <SafeAreaView
      edges={safeAreaTop ? ['top', 'left', 'right'] : ['left', 'right']}
      style={[styles.safe, { backgroundColor }]}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            style={{ backgroundColor }}
            contentContainerStyle={[
              styles.content,
              hero ? styles.heroContent : contentPadding,
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.fixedContent, hero ? styles.heroContent : contentPadding]}>
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  fixedContent: { flex: 1 },
  heroContent: { backgroundColor: appColors.primary },
  paddedContent: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.xl,
    gap: spacing.lg,
  },
  unpaddedContent: { backgroundColor: appColors.background },
});
