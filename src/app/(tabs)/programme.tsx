import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Badge, Card, Chip, OptionCard, Row, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { CATEGORY_LABEL, PATHWAY } from '@/data/labels';
import { positionBlock } from '@/engine/weekPlan';
import { SLOT_SUMMARY } from '@/data/slotLabels';
import { maxSessionsFor, weeklyStructure } from '@/engine/pathway';
import { formatMas } from '@/engine/targets';
import { PHASES } from '@/data/phases';
import { PROGRAMME_WEEKS } from '@/engine/programme';
import { programmeStatus, sessionStatus, type SessionStatus } from '@/engine/progress';
import { useStore } from '@/state/AppStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { dateForSession, formatShortDate, WEEKDAY_SHORT } from '@/utils/date';

const STATUS: Record<SessionStatus, { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; color: string }> = {
  completed: { label: 'Done', icon: 'checkmark-circle', color: colors.accent },
  today: { label: 'Today', icon: 'radio-button-on', color: colors.accent },
  missed: { label: 'Missed', icon: 'close-circle-outline', color: colors.textMuted },
  upcoming: { label: 'Upcoming', icon: 'ellipse-outline', color: colors.borderStrong },
};

export default function ProgrammeScreen() {
  const { profile, programme, completions, today, saveProfile, planEdits, resetWeek, resetAllWeeks } = useStore();
  const current = profile ? programmeStatus(profile, today) : null;
  const [selected, setSelected] = useState(current?.week ?? 1);
  const [showOptions, setShowOptions] = useState(false);
  const [editing, setEditing] = useState(false);
  if (!profile || !programme || !current) return null;

  const week = programme.weeks[selected - 1];
  const elite = profile.level === 'inter-county';
  const hasEdits = Object.keys(planEdits).length > 0;
  /** Day changes were made for the other structure, so switching starts fresh. */
  const setLevel = (level: 'standard' | 'inter-county') => {
    if ((profile.level ?? 'standard') === level) return;
    saveProfile({ ...profile, level });
    resetAllWeeks();
  };

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <Text variant="h1">Programme</Text>
        <Text variant="small" tone="secondary">
          12-week off-season · {PATHWAY[programme.pathway].label} · {(() => { const ws = weeklyStructure(profile); return `${ws.gym.length} gym + ${ws.runs.length} run${ws.runs.length === 1 ? '' : 's'}/week · hip mobility Tue + Thu`; })()}
        </Text>
      </View>

      <Card>
        <Text variant="label" tone="secondary">
          Built for you
        </Text>
        <Text variant="bodyStrong">{positionBlock(profile.position, profile.sport).title}</Text>
        {programme.mas ? (
          <Text variant="small" tone="accent">
            {`Running set from your 1200 m test · MAS pace ${formatMas(programme.mas)}`}
          </Text>
        ) : null}
        <Button
          label={programme.mas ? 'Update 1200 m result' : 'Enter 1200 m result'}
          variant="secondary"
          icon="stopwatch-outline"
          onPress={() => router.push({ pathname: '/test/[id]', params: { id: 'time-trial-1200' } })}
        />
        {programme.structureNotes.map((n) => (
          <Text key={n} variant="small" tone="warning">
            {n}
          </Text>
        ))}
      </Card>

      {/* Phase timeline */}
      <View style={styles.timeline} accessibilityLabel="Programme phases">
        {PHASES.map((p) => {
          const active = p.weeks.includes(selected);
          return (
            <Pressable
              key={p.id}
              onPress={() => setSelected(p.weeks[0])}
              style={[styles.phase, { flex: p.weeks.length }, active && styles.phaseActive]}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, weeks ${p.weeks[0]} to ${p.weeks[p.weeks.length - 1]}`}
            >
              <Text variant="caption" tone={active ? 'onAccent' : 'secondary'} numberOfLines={1} style={{ fontWeight: '700' }}>
                {p.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Week selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {programme.weeks.map((w) => {
          const done = w.sessions.filter((s) => completions[s.session.id]).length;
          const isSel = w.week === selected;
          const isCurrent = current.status === 'active' && w.week === current.week;
          return (
            <Pressable
              key={w.week}
              onPress={() => setSelected(w.week)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSel }}
              accessibilityLabel={`Week ${w.week}${isCurrent ? ', current week' : ''}, ${done} of ${w.sessions.length} done`}
              style={[styles.weekChip, isSel && styles.weekChipSel, isCurrent && !isSel && styles.weekChipCurrent]}
            >
              <Text variant="caption" tone={isSel ? 'onAccent' : 'muted'}>
                WK
              </Text>
              <Text variant="h3" style={{ color: isSel ? colors.onAccent : colors.text }}>
                {w.week}
              </Text>
              <View style={[styles.weekDot, { backgroundColor: done === w.sessions.length ? (isSel ? colors.onAccent : colors.accent) : 'transparent' }]} />
            </Pressable>
          );
        })}
      </ScrollView>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="label" tone="accent">
            Week {week.week} of {PROGRAMME_WEEKS} · {week.phase.name}
          </Text>
          {current.status === 'active' && week.week === current.week ? <Badge label="You are here" tone="accent" /> : null}
        </Row>
        {week.isUnload ? <Badge label="Unload week" tone="info" icon="trending-down" /> : null}
        <Text variant="bodyStrong">{week.theme}</Text>
        <Text variant="caption" tone="muted">
          Starts Monday {formatShortDate(dateForSession(profile.startDate, week.week, 0))}
        </Text>
      </Card>

      <SectionHeader title="Sessions" action={editing ? 'Done' : 'Edit week'} onAction={() => setEditing(!editing)} />
      {editing ? (
        <Text variant="caption" tone="muted">
          Tap a day to swap it, replace it from the Session bank, or rest. Changes only affect week {week.week}.
        </Text>
      ) : null}
      {WEEKDAY_SHORT.map((label, d) => {
        const s = week.sessions.find((x) => x.weekday === d);
        const status = s ? sessionStatus(profile, week.week, s, completions, today) : null;
        const openPlanner = () => router.push({ pathname: '/planner', params: { week: String(week.week), day: String(d) } });
        const changeButton =
          editing && status !== 'completed' ? (
            <Pressable onPress={openPlanner} accessibilityRole="button" accessibilityLabel={`Change ${label}`} hitSlop={8} style={styles.changeBtn}>
              <Ionicons name={s ? 'swap-horizontal' : 'add'} size={18} color={colors.accent} />
            </Pressable>
          ) : null;
        if (!s) {
          const club = programme.clubDays.includes(d as never);
          return (
            <Pressable key={label} disabled={!editing} onPress={openPlanner} style={[styles.restRow, editing && styles.restRowEditing]} accessibilityLabel={`${label}: ${club ? 'club training' : 'rest'}`}>
              <Text variant="smallStrong" tone={club ? 'secondary' : 'muted'} style={styles.dayLabel}>
                {label}
              </Text>
              <Text variant="small" tone={club ? 'secondary' : 'muted'} style={{ flex: 1 }}>
                {club ? 'Club training' : 'Rest'}
              </Text>
              {changeButton}
            </Pressable>
          );
        }
        const st = STATUS[status!];
        return (
          <Card
            key={label}
            highlight={status === 'today'}
            onPress={editing && status !== 'completed' ? openPlanner : () => router.push({ pathname: '/session/[id]', params: { id: s.session.id } })}
            accessibilityLabel={`${label}: ${s.session.title}, ${st.label}`}
            style={styles.sessionCard}
          >
            <Text variant="smallStrong" tone={status === 'today' ? 'accent' : 'secondary'} style={styles.dayLabel}>
              {label}
            </Text>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="bodyStrong">{s.session.title}</Text>
              <Text variant="caption" tone={s.edited ? 'accent' : 'muted'}>
                {`${s.edited ? 'Your change · ' : ''}${CATEGORY_LABEL[s.session.category]} · ~${s.session.durationMin} min`}
              </Text>
              {s.scheduleWarning && s.edited ? (
                <Text variant="caption" tone="warning">
                  {s.scheduleWarning}
                </Text>
              ) : null}
            </View>
            {changeButton ?? (
              <View style={{ alignItems: 'center', gap: 2 }}>
                <Ionicons name={st.icon} size={22} color={st.color} />
                <Text variant="caption" tone="muted">
                  {st.label}
                </Text>
              </View>
            )}
          </Card>
        );
      })}
      {planEdits[String(week.week)] ? (
        <Button label={`Reset week ${week.week} to the plan`} variant="ghost" icon="refresh" onPress={() => resetWeek(week.week)} />
      ) : null}
      <Button label="Session bank" variant="secondary" icon="albums-outline" onPress={() => router.push({ pathname: '/bank', params: { week: String(week.week) } })} />

      {showOptions ? (
        <Card>
          <Text variant="label" tone="secondary">
            Weekly structure
          </Text>
          <OptionCard
            title="Standard"
            description="Gym-first week on your training days, around club nights. Hip mobility Tue + Thu, running on top."
            selected={!elite}
            onPress={() => setLevel('standard')}
          />
          <OptionCard
            title="Inter-county (high level)"
            description="High-low over Mon–Sat: speed + gym together on Mon/Wed/Fri, hip mobility Tue + Thu, aerobic Sat (2+ runs), Sunday off. For experienced, well-conditioned players."
            selected={elite}
            onPress={() => setLevel('inter-county')}
          />
          {hasEdits ? (
            <Text variant="caption" tone="warning">
              Switching structure clears your day changes.
            </Text>
          ) : null}
          {elite ? (
            <Text variant="caption" tone="muted">
              Built from GAA off-season research and practitioner methods — there’s no published inter-county template, so review it with your coach.
            </Text>
          ) : null}
        </Card>
      ) : null}
      {showOptions ? (
        <Card>
          <Text variant="label" tone="secondary">
            Running sessions per week
          </Text>
          <Text variant="caption" tone="muted">
            On top of the gym plan. 1 = intervals · 2 = + aerobic capacity · 3 = + tempo.
          </Text>
          <Row>
            {([1, 2, 3] as const).map((n) => (
              <Chip
                key={n}
                label={`${n} run${n === 1 ? '' : 's'}`}
                selected={(profile.runningSessions ?? 2) === n}
                accessibilityLabel={`${n} running sessions per week`}
                onPress={() => saveProfile({ ...profile, runningSessions: n })}
              />
            ))}
          </Row>
          {(profile.runningSessions ?? 2) === 3 ? (
            <Text variant="caption" tone="warning">
              Three runs adds leg load: they’re spread out, aerobic capacity is cut to two sets, Plyometric Day becomes the lighter Power Primer and gym accessories are trimmed.
            </Text>
          ) : null}
        </Card>
      ) : null}
      {showOptions && !elite ? (
        <Card>
          <Text variant="label" tone="secondary">
            Gym sessions per week
          </Text>
          <Text variant="caption" tone="muted">
            Hip mobility (Tue + Thu) is extra and doesn’t count. Gym sessions can go on those days too.
          </Text>
          {[2, 3, 4, 5].filter((n) => n <= maxSessionsFor(profile)).map((n) => {
            const opt = weeklyStructure({ ...profile, preferredSessions: n });
            const active = profile.preferredSessions === n;
            return (
              <View key={n} style={styles.option}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{`${n} gym sessions${active ? ' · current' : ''}`}</Text>
                  <Text variant="caption" tone="muted">
                    {opt.gym.map((sl) => SLOT_SUMMARY[sl]).join(' · ')}
                  </Text>
                </View>
                {!active ? <Button label="Use" variant="secondary" fullWidth={false} onPress={() => saveProfile({ ...profile, preferredSessions: n })} /> : null}
              </View>
            );
          })}
          <Text variant="caption" tone="muted">
            Plus hip mobility every Tuesday and Thursday.
          </Text>
        </Card>
      ) : null}
      {!showOptions ? <Button label="Change weekly structure" variant="ghost" icon="options-outline" onPress={() => setShowOptions(true)} /> : null}

      <Button label="Conditioning session library" variant="secondary" icon="albums-outline" onPress={() => router.push('/library')} />
      <Button label="Evidence behind the programme" variant="ghost" icon="library-outline" onPress={() => router.push('/evidence')} />

    </Screen>
  );
}

const styles = StyleSheet.create({
  timeline: { flexDirection: 'row', gap: 3 },
  phase: {
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  phaseActive: { backgroundColor: colors.accent },
  weekChip: {
    width: 52,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    gap: 2,
  },
  weekChipSel: { backgroundColor: colors.accent, borderColor: colors.accent },
  weekChipCurrent: { borderColor: colors.accent },
  weekDot: { width: 5, height: 5, borderRadius: 3 },
  sessionCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs, minHeight: 36 },
  restRowEditing: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radius.md },
  changeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' },
  dayLabel: { width: 36 },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
});
