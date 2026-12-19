import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme/tokens';
import { Text } from './Text';

export const TAGLINE = 'Built in the off-season.';

export function Wordmark({ size = 'md', showTagline = false }: { size?: 'sm' | 'md' | 'lg'; showTagline?: boolean }) {
  const fontSize = size === 'lg' ? 52 : size === 'md' ? 26 : 18;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`FORGE. ${showTagline ? TAGLINE : ''}`} style={{ gap: spacing.xs }}>
      <View style={styles.row}>
        <View style={[styles.mark, { width: fontSize * 0.28, height: fontSize * 0.86 }]} />
        <Text style={[styles.word, { fontSize, lineHeight: fontSize * 1.05, letterSpacing: fontSize * 0.12 }]}>FORGE</Text>
      </View>
      {showTagline ? (
        <Text variant={size === 'lg' ? 'h3' : 'small'} tone="secondary" style={{ fontWeight: '500' }}>
          {TAGLINE}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: { backgroundColor: colors.accent, borderRadius: 2, transform: [{ skewX: '-12deg' }] },
  word: { color: colors.text, fontWeight: '900' },
});
