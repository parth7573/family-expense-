import type { ComponentProps } from 'react';
import { Button } from 'react-native-paper';
import { appColors, componentSizes, radii, spacing, typography } from '../../theme/theme';

type PaperButtonProps = Omit<ComponentProps<typeof Button>, 'children' | 'mode'> & {
  label: string;
};

export function PrimaryButton({
  label,
  style,
  contentStyle,
  labelStyle,
  ...props
}: PaperButtonProps) {
  return (
    <Button
      {...props}
      mode="contained"
      style={[
        { borderRadius: componentSizes.buttonRadius, minHeight: componentSizes.buttonHeight },
        style,
      ]}
      contentStyle={[{ height: componentSizes.buttonHeight }, contentStyle]}
      labelStyle={[{ fontSize: typography.body, fontWeight: '700' }, labelStyle]}
      buttonColor={appColors.primary}
      textColor={appColors.surface}
      accessibilityRole="button"
    >
      {label}
    </Button>
  );
}

export function SecondaryButton({
  label,
  style,
  contentStyle,
  labelStyle,
  ...props
}: PaperButtonProps) {
  return (
    <Button
      {...props}
      mode="outlined"
      style={[
        { borderRadius: componentSizes.buttonRadius, minHeight: componentSizes.buttonHeight },
        style,
      ]}
      contentStyle={[{ height: componentSizes.buttonHeight }, contentStyle]}
      labelStyle={[{ fontSize: typography.body, fontWeight: '700' }, labelStyle]}
      textColor={appColors.primary}
      accessibilityRole="button"
    >
      {label}
    </Button>
  );
}

export function TextButton({ label, style, contentStyle, labelStyle, ...props }: PaperButtonProps) {
  return (
    <Button
      {...props}
      mode="text"
      style={[{ minHeight: 48, borderRadius: radii.large }, style]}
      contentStyle={[{ minHeight: 48, paddingHorizontal: spacing.md }, contentStyle]}
      labelStyle={[{ fontSize: typography.body, fontWeight: '600' }, labelStyle]}
      textColor={appColors.primary}
      accessibilityRole="button"
    >
      {label}
    </Button>
  );
}
