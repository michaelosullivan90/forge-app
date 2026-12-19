import { Linking, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Badge, Card, Notice } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EVIDENCE, EVIDENCE_LEVEL_LABEL, type EvidenceLevel } from '@/data/evidence';
import { spacing } from '@/theme/tokens';

const ORDER: EvidenceLevel[] = ['peer-reviewed', 'practitioner', 'forge-design'];

export default function EvidenceScreen() {
  return (
    <Screen title="Evidence">
      <Text variant="h1">What the programme is based on</Text>
      <Notice tone="warning" title="Read this first">
        This is a targeted check of key research (abstracts and repository records), not a systematic review. Peer-reviewed findings are kept separate from coaching practice and FORGE design choices. The programme needs review by a qualified GAA strength and conditioning coach before it is presented as elite or validated.
      </Notice>
      {ORDER.map((level) => (
        <View key={level} style={{ gap: spacing.sm }}>
          <Text variant="label" tone="secondary">
            {EVIDENCE_LEVEL_LABEL[level]}
          </Text>
          {EVIDENCE.filter((e) => e.level === level).map((e) => (
            <Card key={e.id}>
              <Badge label={EVIDENCE_LEVEL_LABEL[e.level]} tone={e.level === 'peer-reviewed' ? 'accent' : e.level === 'practitioner' ? 'info' : 'neutral'} />
              <Text variant="bodyStrong">{e.title}</Text>
              {e.citation ? (
                <Text variant="caption" tone="muted">
                  {e.citation}
                </Text>
              ) : null}
              <Text variant="small" tone="secondary">
                {e.finding}
              </Text>
              <Text variant="small">{`In FORGE: ${e.application}`}</Text>
              {e.caveat ? (
                <Text variant="caption" tone="warning">
                  {`Limits: ${e.caveat}`}
                </Text>
              ) : null}
              {e.url ? <Button label="Open source" variant="ghost" icon="open-outline" fullWidth={false} onPress={() => Linking.openURL(e.url!)} /> : null}
            </Card>
          ))}
        </View>
      ))}
    </Screen>
  );
}
