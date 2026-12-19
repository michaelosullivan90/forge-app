/**
 * FORGE design tokens. All colours, spacing and type styles come from here
 * so the look stays consistent and is easy to adjust in one place.
 */
import { Platform, TextStyle } from 'react-native';

export const colors = {
  bg: '#111315',
  surface: '#181B1E',
  surfaceRaised: '#202428',
  border: '#2A2F34',
  borderStrong: '#3A4046',
  text: '#FFFFFF',
  textSecondary: '#A6ACB2',
  textMuted: '#7D848A',
  accent: '#D9F36A',
  accentDim: 'rgba(217, 243, 106, 0.12)',
  accentBorder: 'rgba(217, 243, 106, 0.35)',
  onAccent: '#111315',
  danger: '#FF6B5E',
  dangerDim: 'rgba(255, 107, 94, 0.12)',
  warning: '#F2B84B',
  warningDim: 'rgba(242, 184, 75, 0.12)',
  info: '#8DB8E8',
  infoDim: 'rgba(141, 184, 232, 0.12)',
  overlay: 'rgba(0, 0, 0, 0.7)',
} as const;

export const intensityColors = {
  low: '#8DB8E8',
  moderate: '#F2B84B',
  high: '#FF8A65',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

const fontFamily = Platform.select({ ios: 'System', default: undefined });

export const type = {
  display: { fontFamily, fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.5 },
  h1: { fontFamily, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.3 },
  h2: { fontFamily, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  h3: { fontFamily, fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontFamily, fontSize: 16, lineHeight: 23, fontWeight: '400' },
  bodyStrong: { fontFamily, fontSize: 16, lineHeight: 23, fontWeight: '600' },
  small: { fontFamily, fontSize: 14, lineHeight: 20, fontWeight: '400' },
  smallStrong: { fontFamily, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontFamily, fontSize: 12, lineHeight: 16, fontWeight: '500' },
  label: {
    fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  metric: { fontFamily, fontSize: 40, lineHeight: 44, fontWeight: '800', letterSpacing: -1 },
  timer: {
    fontFamily,
    fontSize: 72,
    lineHeight: 80,
    fontWeight: '800',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

export const layout = {
  screenPadding: spacing.xl,
  maxContentWidth: 640,
  minTouch: 44,
} as const;
