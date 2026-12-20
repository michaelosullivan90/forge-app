/**
 * Small building blocks used across screens: cards, badges, chips,
 * notices, progress bars, section headers and empty states.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, intensityColors, radius, spacing } from '@/theme/tokens';
import type { Intensity } from '@/types';
import { Button, type IconName } from './Button';
import { Text } from './Text';

export function Card({ children, style, onPress, accessibilityLabel, highlight }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string; highlight?: boolean }) {
  const content = [styles.card, highlight && styles.cardHighlight, style];
  if (!onPress) return <View style={content}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [...content, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

type BadgeTone = 'neutral' | 'accent' | 'warning' | 'danger' | 'info' | Intensity;

const badgeColors: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surfaceRaised, fg: colors.textSecondary },
  accent: { bg: colors.accentDim, fg: colors.accent },
  warning: { bg: colors.warningDim, fg: colors.warning },
  danger: { bg: colors.dangerDim, fg: colors.danger },
  info: { bg: colors.infoDim, fg: colors.info },
  low: { bg: 'rgba(141,184,232,0.12)', fg: intensityColors.low },
  moderate: { bg: 'rgba(242,184,75,0.12)', fg: intensityColors.moderate },
  high: { bg: 'rgba(255,138,101,0.14)', fg: intensityColors.high },
};

export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: BadgeTone; icon?: IconName }) {
  const c = badgeColors[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={c.fg} /> : null}
      <Text variant="caption" style={{ color: c.fg, fontWeight: '700' }}>
        {label}
      </Text>
    </View>
  );
}

export const INTENSITY_LABEL: Record<Intensity, string> = { low: 'Low load', moderate: 'Moderate', high: 'High intensity' };

export function IntensityBadge({ intensity }: { intensity: Intensity }) {
  return <Badge label={INTENSITY_LABEL[intensity]} tone={intensity} />;
}

export function Chip({ label, selected, onPress, icon, accessibilityLabel }: { label: string; selected: boolean; onPress: () => void; icon?: IconName; accessibilityLabel?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && { opacity: 0.8 }]}
    >
      {icon ? <Ionicons name={icon} size={16} color={selected ? colors.onAccent : colors.textSecondary} /> : null}
      <Text variant="smallStrong" style={{ color: selected ? colors.onAccent : colors.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A large selectable option with a title and description (used in onboarding). */
export function OptionCard({ title, description, selected, onPress, icon }: { title: string; description?: string; selected: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={description ? `${title}. ${description}` : title}
      style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && { opacity: 0.85 }]}
    >
      {icon ? <Ionicons name={icon} size={22} color={selected ? colors.accent : colors.textSecondary} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        {description ? (
          <Text variant="small" tone="secondary">
            {description}
          </Text>
        ) : null}
      </View>
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? colors.accent : colors.borderStrong} />
    </Pressable>
  );
}

type NoticeTone = 'info' | 'warning' | 'danger' | 'accent';
const noticeColors: Record<NoticeTone, { bg: string; border: string; fg: string; icon: IconName }> = {
  info: { bg: colors.infoDim, border: 'rgba(141,184,232,0.3)', fg: colors.info, icon: 'information-circle' },
  warning: { bg: colors.warningDim, border: 'rgba(242,184,75,0.35)', fg: colors.warning, icon: 'warning' },
  danger: { bg: colors.dangerDim, border: 'rgba(255,107,94,0.4)', fg: colors.danger, icon: 'alert-circle' },
  accent: { bg: colors.accentDim, border: colors.accentBorder, fg: colors.accent, icon: 'flash' },
};

export function Notice({ tone = 'info', title, children, icon }: { tone?: NoticeTone; title?: string; children: ReactNode; icon?: IconName }) {
  const c = noticeColors[tone];
  return (
    <View style={[styles.notice, { backgroundColor: c.bg, borderColor: c.border }]} accessibilityRole="summary">
      <Ionicons name={icon ?? c.icon} size={20} color={c.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? (
          <Text variant="smallStrong" style={{ color: c.fg }}>
            {title}
          </Text>
        ) : null}
        {typeof children === 'string' ? (
          <Text variant="small" tone="secondary">
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

export function ProgressBar({ value, height = 6, color = colors.accent, accessibilityLabel }: { value: number; height?: number; color?: string; accessibilityLabel?: string }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      style={[styles.track, { height }]}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
    >
      <View style={{ width: `${pct * 100}%`, height, backgroundColor: color, borderRadius: radius.pill }} />
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text variant="label" tone="secondary" accessibilityRole="header">
        {title}
      </Text>
      {action && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={10}>
          <Text variant="smallStrong" tone="accent">
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({ icon, title, message, actionLabel, onAction }: { icon: IconName; title: string; message: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.accent} />
      </View>
      <Text variant="h3" center>
        {title}
      </Text>
      <Text variant="small" tone="secondary" center>
        {message}
      </Text>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="secondary" fullWidth={false} /> : null}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function Row({ children, gap = spacing.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function MetaItem({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <Text variant="small" tone="secondary" style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHighlight: { borderColor: colors.accentBorder },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 56,
  },
  optionSelected: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  notice: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  track: { backgroundColor: colors.surfaceRaised, borderRadius: radius.pill, overflow: 'hidden', width: '100%' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  divider: { height: 1, backgroundColor: colors.border },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
