/**
 * Weekly planner: choose what goes on one day — swap with another day,
 * pick any coach session or running session, one of your own, or rest.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Notice, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { CORE_SESSIONS } from '@/data/coreSessions';
import { runLabel } from '@/engine/custom';
import { CORE_SLOT } from '@/engine/programme';
import { useStore } from '@/state/AppStore';
import { colors, radius, spacing } from '@/theme/tokens';
import type { PlanChoice } from '@/types';
import { WEEKDAY_SHORT } from '@/utils/date';

const RUNS: { type: 'interval' | 'tempo' | 'aerobic' | 'bike'; title: string; needsMas: boolean }[] = [
  { type: 'interval', title: 'Interval Running', needsMas: true },
  { type: 'aerobic', title: 'Aerobic Capacity', needsMas: true },
  { type: 'tempo', title: 'Extensive Tempo', needsMas: false },
  { type: 'bike', title: 'Off-Feet Bike Conditioning', needsMas: false },
];

function Option({ title, sub, onPress, disabled, current }: { title: string; sub?: string; onPress: () => void; disabled?: boolean; current?: boolean }) {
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
          <Text variant="caption" tone="muted">
            {sub}
          </Text>
        ) : null}
      </View>
      {current ? <Text variant="caption" tone="accent">Now</Text> : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

export default function PlannerScreen() {
  const params = useLocalSearchParams<{ week: string; day: string }>();
  const { programme, planEdits, completions, customSessions, setDayChoice, setDayChoices } = useStore();
  const week = Number(params.week);
  const day = Number(params.day);
  const wk = programme?.weeks.find((w) => w.week === week);
  if (!programme || !wk || !(day >= 0 && day <= 6)) return null;

  const edits = planEdits[String(week)] ?? {};
  const current = wk.sessions.find((s) => s.weekday === day) ?? null;
  const done = (id: string) => Boolean(completions[id]);
  const choiceAt = (d: number): PlanChoice => {
    const edited = edits[String(d)];
    if (edited) return edited;
    const s = wk.sessions.find((x) => x.weekday === d);
    return s ? { kind: 'slot', slot: s.session.slot } : { kind: 'rest' };
  };
  const choose = (choice: PlanChoice) => {
    setDayChoice(week, day, choice);
    router.back();
  };
  const swapWith = (otherDay: number) => {
    setDayChoices(week, { [day]: choiceAt(otherDay), [otherDay]: choiceAt(day) });
    router.back();
  };
  const isCurrentCore = (id: string) => current?.session.id.endsWith(`core-${id}`);

  return (
    <Screen title={`Week ${week} · ${WEEKDAY_SHORT[day]}`} backIcon="close">
      <Text variant="h2">{current ? current.session.title : 'Rest day'}</Text>
      {current && done(current.session.id) ? (
        <Notice tone="info">This session is already done, so it can’t be changed.</Notice>
      ) : (
        <>
          {edits[String(day)] ? <Button label="Back to the plan for this day" variant="ghost" icon="refresh" onPress={() => {
                setDayChoice(week, day, null);
                router.back();
              }}
            /> : null}

          {wk.sessions.filter((s) => s.weekday !== day && !done(s.session.id)).length > 0 ? (
            <>
              <SectionHeader title={current ? 'Swap with another day' : 'Move a session here'} />
              {wk.sessions
                .filter((s) => s.weekday !== day && !done(s.session.id))
                .map((s) => (
                  <Option key={s.weekday} title={`${WEEKDAY_SHORT[s.weekday]} · ${s.session.title}`} sub={current ? `${current.session.title} moves to ${WEEKDAY_SHORT[s.weekday]}` : `${WEEKDAY_SHORT[s.weekday]} becomes a rest day`} onPress={() => swapWith(s.weekday)} />
                ))}
            </>
          ) : null}

          <SectionHeader title="My sessions" action="New" onAction={() => router.push({ pathname: '/custom/[id]', params: { id: 'new', week: String(week), day: String(day) } })} />
          {customSessions.length === 0 ? (
            <Text variant="small" tone="muted">
              Build your own gym or running session, then add it here.
            </Text>
          ) : (
            customSessions.map((c) => (
              <Option
                key={c.id}
                title={c.name}
                sub={c.type === 'gym' ? `Gym · ${c.exercises.length} exercise${c.exercises.length === 1 ? '' : 's'}` : `Running · ${c.runs.map(runLabel).join(', ')}`}
                current={current?.session.id.endsWith(c.id)}
                onPress={() => choose({ kind: 'custom', id: c.id })}
              />
            ))
          )}

          <SectionHeader title="Running" />
          {RUNS.map((r) => (
            <Option
              key={r.type}
              title={r.title}
              sub={r.type === 'bike' ? '12 × 90 s aiming for 1 km · Ashbourne sheet' : r.needsMas && !programme.mas ? 'Do the 1200 m test first' : r.needsMas ? 'Set from your 1200 m test' : 'Set from your max sprint speed'}
              disabled={r.needsMas && !programme.mas}
              onPress={() => choose({ kind: 'run', type: r.type })}
            />
          ))}

          <SectionHeader title="Coach sessions" />
          {CORE_SESSIONS.filter((c) => CORE_SLOT[c.id]).map((c) => (
            <Option key={c.id} title={c.title} sub={c.purpose} current={isCurrentCore(c.id)} onPress={() => choose({ kind: 'core', id: c.id })} />
          ))}

          <SectionHeader title="Rest" />
          <Option title="Rest day" current={!current} onPress={() => choose({ kind: 'rest' })} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, minHeight: 56 },
  optionCurrent: { borderColor: colors.accentBorder },
});
