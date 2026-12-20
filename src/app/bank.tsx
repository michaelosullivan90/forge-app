/**
 * Session bank: every session in one place — the coach's gym and speed
 * sessions, the running sessions, the optional off-feet bike and the
 * player's own sessions. Nothing here is in the plan until the player swaps
 * it in for a scheduled session.
 *
 * Opened with ?week&day (from the planner): tapping a session replaces that day.
 * Opened with ?week only (from Programme): tapping a session asks which day to replace.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { OptionRow } from '@/components/ui/OptionRow';
import { Row, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { CORE_SESSIONS } from '@/data/coreSessions';
import { runLabel } from '@/engine/custom';
import { CORE_SLOT } from '@/engine/programme';
import { useStore } from '@/state/AppStore';
import { colors } from '@/theme/tokens';
import type { PlanChoice } from '@/types';
import { WEEKDAY_SHORT } from '@/utils/date';

const RUNS: { type: 'interval' | 'tempo' | 'aerobic'; title: string; needsMas: boolean }[] = [
  { type: 'interval', title: 'Interval Running', needsMas: true },
  { type: 'aerobic', title: 'Aerobic Capacity', needsMas: true },
  { type: 'tempo', title: 'Extensive Tempo', needsMas: false },
];

type Pick = { choice: PlanChoice; title: string };

export default function SessionBankScreen() {
  const params = useLocalSearchParams<{ week?: string; day?: string }>();
  const { programme, completions, customSessions, setDayChoice } = useStore();
  const [picking, setPicking] = useState<Pick | null>(null);
  if (!programme) return null;

  const week = Math.min(programme.weeks.length, Math.max(1, Number(params.week) || 1));
  const targetDay = params.day !== undefined && params.day !== '' ? Number(params.day) : null;
  const wk = programme.weeks[week - 1];
  const target = targetDay !== null ? wk.sessions.find((s) => s.weekday === targetDay) : undefined;
  const swappable = wk.sessions.filter((s) => !completions[s.session.id]);

  const place = (day: number, p: Pick) => {
    setDayChoice(week, day, p.choice);
    setPicking(null);
    // Back to the week you were editing (past the day picker when it was open).
    if (targetDay !== null && router.canDismiss()) router.dismiss(2);
    else router.back();
  };
  const choose = (p: Pick) => (targetDay !== null ? place(targetDay, p) : setPicking(p));

  return (
    <Screen title="Session bank" backIcon={targetDay !== null ? 'back' : 'close'}>
      <Text variant="small" tone="secondary">
        {targetDay !== null && target
          ? `Pick a session to do on ${WEEKDAY_SHORT[targetDay]} instead of ${target.session.title}. Only week ${week} changes.`
          : `Every session you can use. Tap one to swap it in for a session in week ${week}.`}
      </Text>

      <SectionHeader title="My sessions" />
      <Row>
        <Button label="New gym session" icon="barbell-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/custom/[id]', params: { id: 'new', type: 'gym' } })} />
        <Button label="New run" icon="walk-outline" variant="secondary" fullWidth={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/custom/[id]', params: { id: 'new', type: 'run' } })} />
      </Row>
      {customSessions.length === 0 ? (
        <Text variant="small" tone="muted">
          Build your own gym or running session. It stays here until you swap it in.
        </Text>
      ) : (
        customSessions.map((c) => (
          <OptionRow
            key={c.id}
            title={c.name}
            sub={c.type === 'gym' ? `Gym · ${c.exercises.map((e) => e.name).join(', ')}` : `Running · ${c.runs.map(runLabel).join(', ')}`}
            current={target?.session.id.endsWith(c.id)}
            onPress={() => choose({ choice: { kind: 'custom', id: c.id }, title: c.name })}
            trailing={
              <Pressable onPress={() => router.push({ pathname: '/custom/[id]', params: { id: c.id } })} accessibilityRole="button" accessibilityLabel={`Edit ${c.name}`} hitSlop={10}>
                <Ionicons name="create-outline" size={20} color={colors.textMuted} />
              </Pressable>
            }
          />
        ))
      )}

      <SectionHeader title="Gym & speed" />
      {CORE_SESSIONS.filter((c) => CORE_SLOT[c.id]).map((c) => (
        <OptionRow key={c.id} title={c.title} sub={c.purpose} current={target?.session.id.endsWith(`core-${c.id}`)} onPress={() => choose({ choice: { kind: 'core', id: c.id }, title: c.title })} />
      ))}

      <SectionHeader title="Running" />
      {RUNS.map((r) => (
        <OptionRow
          key={r.type}
          title={r.title}
          sub={r.needsMas && !programme.mas ? 'Do the 1200 m test first' : r.needsMas ? 'Set from your 1200 m test' : 'Set from your max sprint speed'}
          disabled={r.needsMas && !programme.mas}
          onPress={() => choose({ choice: { kind: 'run', type: r.type }, title: r.title })}
        />
      ))}

      <SectionHeader title="Optional extra" />
      <OptionRow title="Off-Feet Bike Conditioning" sub="12 × 90 s aiming for 1 km · Ashbourne sheet · fitness without running impact" onPress={() => choose({ choice: { kind: 'run', type: 'bike' }, title: 'Off-Feet Bike Conditioning' })} />

      <ConfirmModal
        visible={picking !== null}
        title={`Swap in ${picking?.title ?? ''}`}
        message={swappable.length ? `Which week ${week} session should it replace?` : `Every session in week ${week} is done.`}
        onDismiss={() => setPicking(null)}
        actions={[
          ...swappable.map((s) => ({ label: `${WEEKDAY_SHORT[s.weekday]} · ${s.session.title}`, variant: 'secondary' as const, onPress: () => picking && place(s.weekday, picking) })),
          { label: 'Cancel', variant: 'ghost' as const, onPress: () => setPicking(null) },
        ]}
      />
    </Screen>
  );
}
