import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { appColors, spacing } from '../../theme/theme';
import type { ReactNode } from 'react';

interface SectionTitleProps {
  title: string;
  action?: ReactNode;
  titleStyle?: StyleProp<TextStyle>;
}

export function SectionTitle({ title, action, titleStyle }: SectionTitleProps) {
  return (
    <View style={styles.row}>
      <Text variant="titleLarge" style={[styles.title, titleStyle]}>
        {title}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: { color: appColors.text, fontWeight: '700' },
});
