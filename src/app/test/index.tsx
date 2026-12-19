import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Notice, Row, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { formatTestValue, TESTS, type TestCategory } from '@/data/tests';
import { resultsForTest } from '@/engine/progress';
import { useStore } from '@/state/AppStore';
import { colors, spacing } from '@/theme/tokens';

const CATEGORY: Record<TestCategory, string> = {
  aerobic: 'Aerobic',
  speed: 'Speed',
  'repeat-effort': 'Repeated effort',
  power: 'Power',
  strength: 'Strength',
};

export default function TestLibrary() {
  const { testResults } = useStore();
  const categories = Object.keys(CATEGORY) as TestCategory[];

  return (
    <Screen title="Tests">
      <Text variant="h1">Test library</Text>
      <Text variant="body" tone="secondary">
        Choose the tests that suit your situation — you don’t need to do them all. The programme schedules the 1200 m time trial and the 3RM Testing Day in Week 1, and retests both in Week 12. Your 3RMs set the suggested gym weights.
      </Text>
      <Notice tone="info">
        Results are compared only with your own previous scores. FORGE does not use official or intercounty norms, and no single result guarantees selection-level readiness.
      </Notice>
      {categories.map((cat) => (
        <View key={cat} style={{ gap: spacing.sm }}>
          <SectionHeader title={CATEGORY[cat]} />
          {TESTS.filter((t) => t.category === cat).map((t) => {
            const rs = resultsForTest(testResults, t.id);
            const latest = rs[rs.length - 1];
            return (
              <Card key={t.id} onPress={() => router.push({ pathname: '/test/[id]', params: { id: t.id } })} accessibilityLabel={`${t.name}${latest ? `, latest ${formatTestValue(t, latest.value)}` : ', no results yet'}`}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{t.name}</Text>
                    <Text variant="small" tone="secondary" numberOfLines={2}>
                      {t.purpose}
                    </Text>
                    <Text variant="caption" tone={latest ? 'accent' : 'muted'}>
                      {latest ? `Latest: ${formatTestValue(t, latest.value)} · ${rs.length} result${rs.length > 1 ? 's' : ''}` : 'No results yet'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </Row>
              </Card>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
