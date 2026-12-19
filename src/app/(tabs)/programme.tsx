import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Badge, Card, IntensityBadge, Notice, Row, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { CATEGORY_LABEL, PATHWAY } from '@/data/labels';
import { positionBlock } from '@/engine/weekPlan';
import { SLOT_SUMMARY } from '@/data/slotLabels';
import { CAPACITY_LABEL, maxSessionsFor, weeklyStructure } from '@/engine/pathway';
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
  const { profile, programme, completions, today, saveProfile } = useStore();
  const current = profile ? programmeStatus(profile, today) : null;
  const [selected, setSelected] = useState(current?.week ?? 1);
  if (!profile || !programme || !current) return null;

  const week = programme.weeks[selected - 1];

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <Text variant="h1">Programme</Text>
        <Text variant="small" tone="secondary">
          12-week off-season · {PATHWAY[programme.pathway].label} · {programme.weeks[0].sessions.length} sessions/week
        </Text>
      </View>

      <Card>
        <Text variant="label" tone="secondary">
          Built for you
        </Text>
        <Text variant="small" tone="secondary">
          {`${positionBlock(profile.position, profile.sport).title}: ${positionBlock(profile.position, profile.sport).why}`}
        </Text>
        <Text variant="small" tone="secondary">
          {`Running volume: ${CAPACITY_LABEL[programme.capacity].toLowerCase()} (from your recent running and fitness).`}
        </Text>
        <Text variant="small" tone={programme.mas ? 'accent' : 'secondary'}>
          {programme.mas
            ? `Running distances set from your 1200 m test — MAS pace ${formatMas(programme.mas)}.`
            : 'Run the 1200 m test to set your personal running distances.'}
        </Text>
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
        <Text variant="small" tone="accent">
          {`Objective: ${week.objective}`}
        </Text>
        <Text variant="small" tone="secondary">
          {week.phase.description}
        </Text>
        <Text variant="caption" tone="muted">
          Starts Monday {formatShortDate(dateForSession(profile.startDate, week.week, 0))}
        </Text>
      </Card>

      <SectionHeader title="Sessions" />
      {WEEKDAY_SHORT.map((label, d) => {
        const s = week.sessions.find((x) => x.weekday === d);
        if (!s && programme.clubDays.includes(d as never)) {
          return (
            <View key={label} style={styles.restRow}>
              <Text variant="smallStrong" tone="secondary" style={styles.dayLabel}>
                {label}
              </Text>
              <Text variant="small" tone="secondary">
                Club training · counts as a demanding day
              </Text>
            </View>
          );
        }
        if (!s) {
          return (
            <View key={label} style={styles.restRow}>
              <Text variant="smallStrong" tone="muted" style={styles.dayLabel}>
                {label}
              </Text>
              <Text variant="small" tone="muted">
                Rest
              </Text>
            </View>
          );
        }
        const status = sessionStatus(profile, week.week, s, completions, today);
        const st = STATUS[status];
        return (
          <Card
            key={label}
            highlight={status === 'today'}
            onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.session.id } })}
            accessibilityLabel={`${label}: ${s.session.title}, ${st.label}`}
            style={styles.sessionCard}
          >
            <Text variant="smallStrong" tone={status === 'today' ? 'accent' : 'secondary'} style={styles.dayLabel}>
              {label}
            </Text>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="bodyStrong">{s.session.title}</Text>
              <Row gap={spacing.xs}>
                <Text variant="caption" tone="muted">
                  {CATEGORY_LABEL[s.session.category]} · ~{s.session.durationMin} min
                </Text>
              </Row>
              <IntensityBadge intensity={s.session.intensity} />
            </View>
            <View style={{ alignItems: 'center', gap: 2 }}>
              <Ionicons name={st.icon} size={22} color={st.color} />
              <Text variant="caption" tone="muted">
                {st.label}
              </Text>
            </View>
          </Card>
        );
      })}

      <SectionHeader title="Weekly structure options" />
      <Card>
        <Text variant="small" tone="secondary">
          Busy week coming up? Every option keeps speed, strength and aerobic work. More sessions add low-load work, never extra hard days.
        </Text>
        {[3, 4, 5].filter((n) => n <= maxSessionsFor(profile)).map((n) => {
          const opt = weeklyStructure({ ...profile, preferredSessions: n });
          const active = programme.weeks[0].sessions.length === opt.slots.length && profile.preferredSessions === n;
          return (
            <View key={n} style={styles.option}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{`${n} sessions${active ? ' · current' : ''}`}</Text>
                <Text variant="caption" tone="muted">
                  {opt.slots.map((sl) => SLOT_SUMMARY[sl]).join(' · ')}
                </Text>
              </View>
              {!active ? <Button label="Use" variant="secondary" fullWidth={false} onPress={() => saveProfile({ ...profile, preferredSessions: n })} /> : null}
            </View>
          );
        })}
      </Card>

      <Button label="Conditioning session library" variant="secondary" icon="albums-outline" onPress={() => router.push('/library')} />
      <Button label="Evidence behind the programme" variant="ghost" icon="library-outline" onPress={() => router.push('/evidence')} />

      <Notice tone="info" title="How the week is organised">
        Demanding days (speed, heavy legs, plyometrics, interval running) are spread apart, with upper-body, tempo or hip days in between. Running follows your sheets: block 1 (weeks 1–4), block 2 (weeks 5–8), the week-8 level held in weeks 9–11, then the week 12 retest.
      </Notice>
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
  restRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  dayLabel: { width: 36 },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
});
