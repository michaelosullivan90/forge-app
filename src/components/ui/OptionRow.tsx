import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

/** A tappable list row: title, optional sub-line, chevron (or "Now" when it is the current choice). */
export function OptionRow({ title, sub, onPress, disabled, current, trailing }: { title: string; sub?: string; onPress: () => void; disabled?: boolean; current?: boolean; trailing?: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || current}
      accessibilityRole="button"
      accessibilityLabel={`${title}${sub ? `. ${sub}` : ''}`}
      style={({ pressed }) => [styles.option, current && styles.optionCurrent, (disabled || current) && { opacity: current ? 1 : 0.45 }, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        {sub ? (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
      {trailing ?? (current ? <Text variant="caption" tone="accent">Now</Text> : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, minHeight: 56 },
  optionCurrent: { borderColor: colors.accentBorder },
});
