/**
 * My sessions: gym and running sessions the player builds themselves.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Card, EmptyState, Row } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { runLabel } from '@/engine/custom';
import { programmeStatus } from '@/engine/progress';
import { useStore } from '@/state/AppStore';
import { colors, spacing } from '@/theme/tokens';
import type { CustomSession } from '@/types';

export default function CustomSessionsScreen() {
  const { customSessions, profile, programme, completions, today, setDayChoice } = useStore();
  const [pending, setPending] = useState<CustomSession | null>(null);
  if (!profile || !programme) return null;

  const pos = programmeStatus(profile, today);
  const todays = pos.status === 'active' ? programme.weeks[pos.week - 1]?.sessions.find((s) => s.weekday === pos.weekday) : undefined;
  const todayDone = todays ? Boolean(completions[todays.session.id]) : false;

  const addToday = (cs: CustomSession) => {
    setDayChoice(pos.week, pos.weekday, { kind: 'custom', id: cs.id });
    setPending(null);
    router.navigate('/');
  };

  return (
    <Screen title="My sessions">
      <Row>
        <Button label="New gym session" icon="barbell-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/custom/[id]', params: { id: 'new', type: 'gym' } })} />
        <Button label="New run" icon="walk-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/custom/[id]', params: { id: 'new', type: 'run' } })} />
      </Row>

      {customSessions.length === 0 ? (
        <Card>
          <EmptyState icon="create-outline" title="No sessions yet" message="Build your own gym or running session. Add it to any day from Programme → Edit week." />
        </Card>
      ) : (
        customSessions.map((cs) => (
          <Card key={cs.id} onPress={() => router.push({ pathname: '/custom/[id]', params: { id: cs.id } })} accessibilityLabel={`Edit ${cs.name}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{cs.name}</Text>
                <Text variant="caption" tone="muted">
                  {cs.type === 'gym' ? `Gym · ${cs.exercises.map((e) => e.name).join(', ')}` : `Running · ${cs.runs.map(runLabel).join(', ')}`}
                </Text>
              </View>
              <Ionicons name="create-outline" size={20} color={colors.textMuted} />
            </Row>
            {pos.status === 'active' && !todayDone ? (
              <Button label="Do it today" variant="ghost" icon="today-outline" onPress={() => (todays ? setPending(cs) : addToday(cs))} />
            ) : null}
          </Card>
        ))
      )}
      <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
        Your sessions log kg × reps like the programme, and running sessions can use your 1200 m test for targets.
      </Text>

      <ConfirmModal
        visible={pending !== null}
        title="Replace today’s session?"
        message={todays && pending ? `${pending.name} replaces ${todays.session.title} today. You can put it back from Programme → Edit week.` : ''}
        onDismiss={() => setPending(null)}
        actions={[
          { label: 'Replace', variant: 'primary', onPress: () => pending && addToday(pending) },
          { label: 'Cancel', variant: 'ghost', onPress: () => setPending(null) },
        ]}
      />
    </Screen>
  );
}
