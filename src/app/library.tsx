import { View } from 'react-native';

import { Badge, Card, Notice, Row } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { LIBRARY } from '@/data/conditioning';
import { EVIDENCE_BY_ID, EVIDENCE_LEVEL_LABEL } from '@/data/evidence';
import { spacing } from '@/theme/tokens';

const GROUP_LABEL = {
  A: 'Easy aerobic',
  B: 'Controlled tempo',
  C: 'Aerobic intervals',
  D: 'High-intensity intervals',
  E: 'Speed',
  F: 'Repeated efforts & sprints',
  G: 'GAA field options',
} as const;

export default function LibraryScreen() {
  return (
    <Screen title="Session library">
      <Text variant="h1">Conditioning library</Text>
      <Text variant="body" tone="secondary">
        Every running session in FORGE comes from one of these types. Each has a different job, and they aren’t interchangeable.
      </Text>
      <Notice tone="info">Aerobic intervals, repeated high-intensity efforts and true repeated sprints are different sessions with different purposes and recoveries.</Notice>
      {LIBRARY.map((l) => (
        <Card key={l.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="label" tone="accent">
              {`${l.group} · ${GROUP_LABEL[l.group]}`}
            </Text>
          </Row>
          <Text variant="h3">{l.name}</Text>
          <Text variant="small" tone="secondary">
            {l.purpose}
          </Text>
          <Field label="Intensity" value={l.intensity} />
          <Field label="How to judge it" value={l.howToJudge} />
          <Field label="Progression" value={l.progression} />
          <Field label="Not to be confused with" value={l.distinguish} />
          {l.lowImpact ? <Field label="Low-impact alternative" value={l.lowImpact} /> : null}
          <Row gap={spacing.xs}>
            {l.evidence.map((id) => (
              <Badge key={id} label={EVIDENCE_LEVEL_LABEL[EVIDENCE_BY_ID[id].level]} tone={EVIDENCE_BY_ID[id].level === 'peer-reviewed' ? 'accent' : 'neutral'} />
            ))}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="caption" tone="muted">
        {label.toUpperCase()}
      </Text>
      <Text variant="small" tone="secondary">
        {value}
      </Text>
    </View>
  );
}
