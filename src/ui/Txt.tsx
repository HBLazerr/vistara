import { Text, type TextProps } from 'react-native';
import { color, type } from '@/theme/tokens';

type Props = TextProps & { variant?: keyof typeof type; tone?: keyof typeof color };

/** Large type needs less room to grow, so its scaling is capped lower than body text. */
const MAX_SCALE: Partial<Record<keyof typeof type, number>> = { display: 1.3, title: 1.4, section: 1.6 };

export function Txt({ variant = 'body', tone = 'text', style, ...rest }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={MAX_SCALE[variant] ?? 2}
      {...rest}
      style={[type[variant], { color: color[tone] }, style]}
    />
  );
}
