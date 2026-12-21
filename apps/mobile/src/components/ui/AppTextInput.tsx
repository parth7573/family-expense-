import { useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { appColors, componentSizes, radii, spacing, typography } from '../../theme/theme';

type PaperTextInputProps = Omit<ComponentProps<typeof TextInput>, 'label' | 'mode'> & {
  label?: string;
  errorText?: string;
};

export function AppTextInput({
  label,
  errorText,
  accessibilityLabel,
  style,
  outlineStyle,
  secureTextEntry,
  right,
  ...props
}: PaperTextInputProps) {
  const { t } = useTranslation();
  const [passwordVisible, setPasswordVisible] = useState(false);
  return (
    <View style={styles.container}>
      {label ? (
        <Text variant="labelLarge" style={styles.label}>
          {label}
        </Text>
      ) : null}
      <TextInput
        {...props}
        secureTextEntry={secureTextEntry && !passwordVisible}
        right={
          secureTextEntry
            ? (
                <TextInput.Icon
                  icon={passwordVisible ? 'eye-off-outline' : 'eye-outline'}
                  onPress={() => setPasswordVisible((visible) => !visible)}
                  accessibilityLabel={
                    passwordVisible ? t('auth.hidePassword') : t('auth.showPassword')
                  }
                />
              )
            : right
        }
        mode="outlined"
        style={[styles.input, style]}
        outlineStyle={[styles.outline, outlineStyle]}
        error={Boolean(errorText) || props.error}
        accessibilityLabel={accessibilityLabel ?? label}
      />
      {errorText ? (
        <Text variant="bodyMedium" style={styles.error}>
          {errorText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { color: appColors.text, fontSize: typography.label, fontWeight: '600' },
  input: {
    height: componentSizes.buttonHeight,
    backgroundColor: appColors.surface,
    fontSize: typography.body,
  },
  outline: { borderRadius: radii.field, borderColor: appColors.outline },
  error: { color: appColors.danger },
});
