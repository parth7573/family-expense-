import { Text, type TextProps } from 'react-native';
import { formatPaise } from '../../utils/currency';
import { appColors, typography } from '../../theme/theme';

interface AmountTextProps extends Omit<TextProps, 'children'> {
  amountPaise: number;
  locale?: string;
  size?: 'large' | 'medium' | 'small';
  color?: string;
}

export function AmountText({
  amountPaise,
  locale = 'en-IN',
  size = 'medium',
  color = appColors.text,
  style,
  ...props
}: AmountTextProps) {
  const fontSize = size === 'large' ? typography.amount : size === 'small' ? typography.body : typography.title;
  return (
    <Text
      {...props}
      style={[{ color, fontSize, fontWeight: '800' }, style]}
    >
      {formatPaise(amountPaise, locale)}
    </Text>
  );
}
