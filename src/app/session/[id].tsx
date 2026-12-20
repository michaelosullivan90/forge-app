import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BlockView, LimitationNotice, SessionMeta, WarmUpList } from '@/components/session/SessionViews';
import { Button } from '@/components/ui/Button';
import { Card, EmptyState, Notice } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { getScheduledById, getSessionById } from '@/engine/programme';
import { isRunOnlySession } from '@/engine/runPlan';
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
          <Button label={isFuture ? 'Start early' : 'Start session'} size="lg" icon="play" onPress={() => router.push({ pathname: isRunOnlySession(session) ? '/run/[id]' : '/workout/[id]', params: { id: session.id } })} />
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

      <Text variant="body" tone="secondary">
        {session.purpose}
      </Text>

      {session.positionNote ? <Notice tone="accent" title="Position emphasis" icon="person">{session.positionNote}</Notice> : null}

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

      <Pressable onPress={() => router.push('/evidence')} accessibilityRole="link" style={{ paddingVertical: spacing.sm }}>
        <Text variant="caption" tone="muted">
          Demonstration programme — review with a qualified coach. <Text variant="caption" tone="accent">Why it’s built this way</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}
