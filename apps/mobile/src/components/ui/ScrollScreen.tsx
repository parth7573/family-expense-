import type { PropsWithChildren, ReactElement } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { appColors, spacing } from '../../theme/theme';

interface ScrollScreenProps extends PropsWithChildren {
  hero: ReactElement;
  footer?: ReactElement;
  bodyStyle?: StyleProp<ViewStyle>;
  refreshControl?: ReactElement<typeof RefreshControl>;
  keyboardDismissMode?: 'none' | 'on-drag' | 'interactive';
}

export function ScrollScreen({
  hero,
  children,
  footer,
  bodyStyle,
  refreshControl,
  keyboardDismissMode = 'on-drag',
}: ScrollScreenProps) {
  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : keyboardDismissMode}
          refreshControl={refreshControl}
        >
          {hero}
          <View style={[styles.body, bodyStyle]}>{children}</View>
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: appColors.background },
  fill: { flex: 1 },
  scroll: { flex: 1, backgroundColor: appColors.background },
  content: { flexGrow: 1, paddingHorizontal: 0 },
  body: {
    marginTop: -spacing.xl,
    paddingHorizontal: spacing.screen,
  },
});
