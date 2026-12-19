import { Text as RNText, type TextProps } from 'react-native';

import { colors, type as typeScale, type TypeVariant } from '@/theme/tokens';

type Tone = 'primary' | 'secondary' | 'muted' | 'accent' | 'danger' | 'warning' | 'onAccent' | 'info';

const toneColor: Record<Tone, string> = {
  primary: colors.text,
  secondary: colors.textSecondary,
  muted: colors.textMuted,
  accent: colors.accent,
  danger: colors.danger,
  warning: colors.warning,
  onAccent: colors.onAccent,
  info: colors.info,
};

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: Tone;
  center?: boolean;
}

export function Text({ variant = 'body', tone = 'primary', center, style, ...rest }: AppTextProps) {
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[typeScale[variant], { color: toneColor[tone] }, center && { textAlign: 'center' }, style]}
    />
  );
}
