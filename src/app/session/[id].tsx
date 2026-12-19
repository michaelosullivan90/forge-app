import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { BlockView, LimitationNotice, SessionMeta, WarmUpList } from '@/components/session/SessionViews';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState, Notice, Row, SectionHeader } from '@/components/ui/primitives';
import { EVIDENCE_BY_ID, EVIDENCE_LEVEL_LABEL } from '@/data/evidence';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { getScheduledById, getSessionById } from '@/engine/programme';
import { sessionDate } from '@/engine/progress';
import { useStore } from '@/state/AppStore';
import { spacing } from '@/theme/tokens';
import { formatLongDate } from '@/utils/date';

export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, programme, completions, today } = useStore();
  if (!profile || !programme) return null;

  const session = id ? getSessionById(programme, profile, id) : null;
  if (!session) {
    return (
      <Screen title="Session">
        <EmptyState icon="alert-circle-outline" title="Session not found" message="This session isn’t part of your current programme. Your schedule may have changed." actionLabel="Go to Today" onAction={() => router.replace('/')} />
      </Screen>
    );
  }

  const scheduled = getScheduledById(programme, session.id);
  const plannedId = session.variantOf ?? session.id;
  const completion = completions[plannedId];
  const date = scheduled ? sessionDate(profile, session.week, scheduled) : null;
  const isFuture = date !== null && date > today;

  return (
    <Screen
      title={`Week ${session.week}${date ? ` · ${formatLongDate(date)}` : ''}`}
      footer={
        completion ? undefined : (
          <Button label={isFuture ? 'Start early' : 'Start session'} size="lg" icon="play" onPress={() => router.push({ pathname: '/workout/[id]', params: { id: session.id } })} />
        )
      }
    >
      <View style={{ gap: spacing.sm }}>
        <Text variant="h1">{session.title}</Text>
        <SessionMeta session={session} />
      </View>

      {completion ? (
        <Notice tone="accent" title="Completed" icon="checkmark-circle">
          {`${formatLongDate(completion.date)} · effort ${completion.rpe}/10 · ${completion.durationMin} min${completion.notes ? ` · “${completion.notes}”` : ''}`}
        </Notice>
      ) : null}

      <Card>
        <Text variant="label" tone="accent">
          Purpose
        </Text>
        <Text variant="body">{session.purpose}</Text>
        <Text variant="small" tone="secondary">
          {session.adaptation}
        </Text>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="label" tone="secondary">
            Intended effort
          </Text>
          <Text variant="bodyStrong">{`${session.targetRpe[0]}–${session.targetRpe[1]} / 10`}</Text>
        </Row>
        <Text variant="caption" tone="muted">
          Compare with how hard it feels. Consistently much harder than this means FORGE will suggest holding progression.
        </Text>
      </Card>

      {session.positionNote ? <Notice tone="accent" title="Position emphasis" icon="person">{session.positionNote}</Notice> : null}

      <Card>
        <Text variant="label" tone="secondary">
          Where it fits
        </Text>
        <Text variant="small" tone="secondary">
          {session.planContext}
        </Text>
        {scheduled && !session.variantOf ? (
          <Text variant="small" tone="secondary">
            {scheduled.scheduleNote}
          </Text>
        ) : null}
      </Card>
      {scheduled?.scheduleWarning && !session.variantOf ? <Notice tone="warning">{scheduled.scheduleWarning}</Notice> : null}
      <LimitationNotice session={session} limitations={profile.limitations} />

      <WarmUpList title="Warm-up" items={session.warmUp} />
      {session.blocks.map((b) => (
        <BlockView key={b.id} block={b} />
      ))}
      <WarmUpList title="Cool-down" items={session.coolDown} />

      {session.fieldAlternative ? (
        <Card>
          <Text variant="label" tone="accent">
            Optional GAA field alternative
          </Text>
          <Text variant="bodyStrong">{session.fieldAlternative.title}</Text>
          <Text variant="small" tone="secondary">
            {session.fieldAlternative.description}
          </Text>
          <Text variant="small" tone="secondary">{`Develops: ${session.fieldAlternative.qualities}`}</Text>
          <Text variant="caption" tone="warning">
            {session.fieldAlternative.caveat}
          </Text>
        </Card>
      ) : null}

      <SectionHeader title="Why it's designed this way" action="All evidence" onAction={() => router.push('/evidence')} />
      <Card>
        {session.evidence.map((id) => {
          const e = EVIDENCE_BY_ID[id];
          if (!e) return null;
          return (
            <View key={id} style={{ gap: 2 }}>
              <Row gap={spacing.xs}>
                <Badge label={EVIDENCE_LEVEL_LABEL[e.level]} tone={e.level === 'peer-reviewed' ? 'accent' : e.level === 'practitioner' ? 'info' : 'neutral'} />
              </Row>
              <Text variant="smallStrong">{e.title}</Text>
              <Text variant="caption" tone="muted">
                {e.application}
              </Text>
            </View>
          );
        })}
      </Card>

      <SectionHeader title="Note" />
      <Text variant="caption" tone="muted">
        Demonstration programme. Loads are guided by effort (how many reps you have left), not fixed weights. Review with a qualified coach before real-world use.
      </Text>
    </Screen>
  );
}
