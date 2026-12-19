import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LimitationNotice, SessionMeta } from '@/components/session/SessionViews';
import { Wordmark } from '@/components/ui/Brand';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Badge, Card, Notice, ProgressBar, Row, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { formatChange, improvement, TESTS_BY_ID } from '@/data/tests';
import { progressionAdvice } from '@/engine/adaptation';
import { getSessionById, PROGRAMME_WEEKS } from '@/engine/programme';
import { nextMilestone, resultsForTest, sessionDate, sessionStatus } from '@/engine/progress';
import { formatKm } from '@/engine/gps';
import { useStore } from '@/state/AppStore';
import { useRunTracker } from '@/state/RunTracker';
import { resolveToday } from '@/state/today';
import { colors, radius, spacing } from '@/theme/tokens';
import type { Programme, Profile, ScheduledSession } from '@/types';
import { formatLongDate, formatShortDate, WEEKDAY_SHORT } from '@/utils/date';

function nextUpcoming(profile: Profile, programme: Programme, today: string): { week: number; s: ScheduledSession; date: string } | null {
  for (const w of programme.weeks) {
    for (const s of w.sessions) {
      const date = sessionDate(profile, w.week, s);
      if (date > today) return { week: w.week, s, date };
    }
  }
  return null;
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function TodayScreen() {
  const store = useStore();
  const tracker = useRunTracker();
  const { profile, programme, checkIns, completions, today, activeWorkout, testResults } = store;
  const [confirmStart, setConfirmStart] = useState(false);
  if (!profile || !programme) return null;

  const plan = resolveToday(profile, programme, checkIns, today);
  const week = programme.weeks[plan.week - 1];
  const effective = plan.effectiveSessionId ? getSessionById(programme, profile, plan.effectiveSessionId) : null;
  const plannedDone = plan.planned ? completions[plan.planned.session.id] : undefined;
  const stopped = plan.checkIn?.recommendation.level === 'stop';
  const upcoming = nextUpcoming(profile, programme, today);
  const milestone = nextMilestone(plan.status === 'not-started' ? 1 : plan.week);

  const startWorkout = () => {
    if (!effective) return;
    router.push({ pathname: '/workout/[id]', params: { id: effective.id } });
  };
  const onStart = () => (plan.checkIn ? startWorkout() : setConfirmStart(true));

  // Latest test with a previous result → show change
  const latestChange = (() => {
    const tested = [...new Set(testResults.map((r) => r.testId))];
    for (const id of tested) {
      const rs = resultsForTest(testResults, id);
      if (rs.length >= 2 && TESTS_BY_ID[id]) {
        const t = TESTS_BY_ID[id];
        const [prev, last] = [rs[rs.length - 2], rs[rs.length - 1]];
        return { t, change: formatChange(t, prev.value, last.value), better: improvement(t, prev.value, last.value) > 0 };
      }
    }
    return null;
  })();

  return (
    <Screen>
      <View style={styles.header}>
        <Wordmark size="sm" />
        <Text variant="small" tone="secondary">
          {formatLongDate(today)}
        </Text>
      </View>

      <Text variant="h1">{greeting()}{profile.name ? `, ${profile.name}` : ''}.</Text>

      {activeWorkout && !completions[activeWorkout.plannedSessionId] ? (
        <Card highlight onPress={() => router.push({ pathname: '/workout/[id]', params: { id: activeWorkout.sessionId } })} accessibilityLabel="Resume your workout in progress">
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ gap: 2, flex: 1 }}>
              <Text variant="label" tone="accent">
                Workout in progress
              </Text>
              <Text variant="bodyStrong">{getSessionById(programme, profile, activeWorkout.sessionId)?.title ?? 'Session'}</Text>
              {tracker.sessionId === activeWorkout.sessionId && tracker.state.status !== 'idle' ? (
                <Text variant="caption" tone="secondary">
                  {`GPS run ${tracker.state.status === 'running' ? 'active · location on' : 'paused'} · ${formatKm(tracker.state.distanceM)}`}
                </Text>
              ) : null}
            </View>
            <Ionicons name="play-circle" size={36} color={colors.accent} />
          </Row>
        </Card>
      ) : null}

      {/* Programme position */}
      <Card>
        {plan.status === 'not-started' ? (
          <>
            <Text variant="label" tone="accent">
              Starts Monday {formatShortDate(profile.startDate)}
            </Text>
            <Text variant="h3">Week 1 · Foundation</Text>
            <Text variant="small" tone="secondary">
              Your programme hasn’t started yet. Preview Week 1 in the Programme tab, and make sure you can access a pitch for your baseline tests.
            </Text>
          </>
        ) : plan.status === 'complete' ? (
          <>
            <Text variant="label" tone="accent">
              Programme complete
            </Text>
            <Text variant="h3">12 weeks done. Built in the off-season.</Text>
            <Text variant="small" tone="secondary">
              Compare your retest results with Week 1 in Progress, then hand over to your club’s pre-season. To run the programme again, change your start date in Profile.
            </Text>
          </>
        ) : (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="label" tone="accent">
                Week {plan.week} of {PROGRAMME_WEEKS}
              </Text>
              {week?.isUnload ? <Badge label="Unload week" tone="info" /> : null}
            </Row>
            <Text variant="h3">{week?.phase.name}</Text>
            <Text variant="small" tone="secondary">
              {week?.theme}
            </Text>
            <ProgressBar value={plan.week / PROGRAMME_WEEKS} accessibilityLabel={`Week ${plan.week} of ${PROGRAMME_WEEKS}`} />
          </>
        )}
      </Card>

      {plan.status === 'active' && plan.week >= 2 ? (
        (() => {
          const advice = progressionAdvice({ profile, programme, completions, checkIns, today, currentWeek: plan.week });
          const tone = advice.status === 'reduce' ? 'danger' : advice.status === 'hold' ? 'warning' : advice.status === 'progress' ? 'accent' : 'info';
          return (
            <Notice tone={tone} title={`Coach’s note · ${advice.title}`} icon="analytics-outline">
              {advice.reasons.join(' ')}
            </Notice>
          );
        })()
      ) : null}

      {/* Check-in */}
      {plan.status === 'active' ? (
        plan.checkIn ? (
          <Card onPress={() => router.push('/check-in')} accessibilityLabel="View today's check-in result">
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row gap={spacing.xs}>
                  <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
                  <Text variant="label" tone="secondary">
                    Check-in complete
                  </Text>
                </Row>
                <Text variant="bodyStrong">{plan.checkIn.recommendation.headline}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Row>
          </Card>
        ) : (
          <Card>
            <Row gap={spacing.md}>
              <View style={styles.iconCircle}>
                <Ionicons name="pulse" size={20} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">Daily check-in</Text>
                <Text variant="small" tone="secondary">
                  30 seconds. Sleep, fatigue, soreness, pain and recent load.
                </Text>
              </View>
            </Row>
            <Button label="Check in" variant="secondary" icon="pulse" onPress={() => router.push('/check-in')} />
          </Card>
        )
      ) : null}

      {/* Today's session */}
      {plan.status === 'active' ? (
        <>
          <SectionHeader title="Today's session" />
          {plan.planned ? (
            <Card highlight={!plannedDone && !stopped}>
              {stopped ? (
                <Notice tone="danger" title="Stop and review">
                  Your check-in flagged pain or illness. Today’s session is paused — please speak to a physio, doctor or team medic before training.
                </Notice>
              ) : null}
              {plan.isAdjusted && !stopped ? (
                <Notice tone="warning" title={effective ? 'Adjusted after your check-in' : 'Rest chosen today'}>
                  {`Planned: ${plan.planned.session.title}. ${plan.checkIn?.recommendation.reasons[0]?.reason ?? ''}`}
                </Notice>
              ) : null}
              <Text variant="h2">{(effective ?? plan.planned.session).title}</Text>
              <Text variant="body" tone="secondary">
                {(effective ?? plan.planned.session).purpose}
              </Text>
              <SessionMeta session={effective ?? plan.planned.session} />
              <LimitationNotice session={effective ?? plan.planned.session} limitations={profile.limitations} />
              {plannedDone ? (
                <Notice tone="accent" title="Completed" icon="checkmark-circle">
                  {`Session effort ${plannedDone.rpe}/10 · ${plannedDone.durationMin} min. Recovery starts now — eat, hydrate, sleep.`}
                </Notice>
              ) : effective && !stopped ? (
                <Button label="Start session" size="lg" icon="play" onPress={onStart} />
              ) : null}
              <Button
                label="View session details"
                variant="ghost"
                onPress={() => router.push({ pathname: '/session/[id]', params: { id: effective?.id ?? plan.planned!.session.id } })}
              />
            </Card>
          ) : (
            <Card>
              <Row gap={spacing.md}>
                <View style={styles.iconCircle}>
                  <Ionicons name="bed-outline" size={20} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="h3">Rest day</Text>
                  <Text variant="small" tone="secondary">
                    Adaptation happens during recovery. A walk, mobility, good food and 8+ hours of sleep.
                  </Text>
                </View>
              </Row>
            </Card>
          )}
        </>
      ) : null}

      {upcoming && (plan.status !== 'active' || !plan.planned || plannedDone) ? (
        <Card onPress={() => router.push({ pathname: '/session/[id]', params: { id: upcoming.s.session.id } })} accessibilityLabel={`Next session: ${upcoming.s.session.title}`}>
          <Text variant="label" tone="secondary">
            Next session · {WEEKDAY_SHORT[upcoming.s.weekday]} {formatShortDate(upcoming.date)}
          </Text>
          <Text variant="bodyStrong">{upcoming.s.session.title}</Text>
          <Text variant="small" tone="secondary">
            {upcoming.s.session.purpose}
          </Text>
        </Card>
      ) : null}

      {/* Weekly adherence */}
      {plan.status === 'active' && week ? (
        <>
          <SectionHeader title="This week" action="Full programme" onAction={() => router.push('/programme')} />
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="h3">
                {week.sessions.filter((s) => completions[s.session.id]).length} of {week.sessions.length} sessions
              </Text>
              <Text variant="small" tone="muted">
                completed
              </Text>
            </Row>
            <View style={styles.weekRow}>
              {WEEKDAY_SHORT.map((label, d) => {
                const s = week.sessions.find((x) => x.weekday === d);
                const status = s ? sessionStatus(profile, week.week, s, completions, today) : null;
                return (
                  <View key={label} style={styles.dayCol} accessible accessibilityLabel={`${label}: ${s ? `${s.session.title}, ${status}` : 'rest'}`}>
                    <Text variant="caption" tone={d === plan.weekday ? 'primary' : 'muted'}>
                      {label}
                    </Text>
                    <View
                      style={[
                        styles.dayDot,
                        !s && styles.dayRest,
                        status === 'completed' && styles.dayDone,
                        status === 'today' && styles.dayToday,
                        status === 'missed' && styles.dayMissed,
                      ]}
                    >
                      {status === 'completed' ? <Ionicons name="checkmark" size={14} color={colors.onAccent} /> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        </>
      ) : null}

      {/* Progress / milestone */}
      <SectionHeader title="Progress" action="See all" onAction={() => router.push('/progress')} />
      {latestChange ? (
        <Card onPress={() => router.push({ pathname: '/test/[id]', params: { id: latestChange.t.id } })} accessibilityLabel={`${latestChange.t.name} change ${latestChange.change}`}>
          <Text variant="label" tone="secondary">
            Latest retest · {latestChange.t.name}
          </Text>
          <Row>
            <Text variant="h2">{latestChange.change}</Text>
            <Badge label={latestChange.better ? 'Improved' : 'No improvement'} tone={latestChange.better ? 'accent' : 'neutral'} />
          </Row>
        </Card>
      ) : null}
      {milestone ? (
        <Card>
          <Text variant="label" tone="secondary">
            Next milestone · Week {milestone.week}
          </Text>
          <Text variant="bodyStrong">{milestone.title}</Text>
          <Text variant="small" tone="secondary">
            {milestone.detail}
          </Text>
        </Card>
      ) : null}

      <ConfirmModal
        visible={confirmStart}
        title="Check in first?"
        message="A 30-second check-in lets FORGE flag anything that suggests adjusting today’s session."
        onDismiss={() => setConfirmStart(false)}
        actions={[
          { label: 'Do my check-in', variant: 'primary', onPress: () => { setConfirmStart(false); router.push('/check-in'); } },
          { label: 'Start without check-in', variant: 'secondary', onPress: () => { setConfirmStart(false); startWorkout(); } },
          { label: 'Cancel', variant: 'ghost', onPress: () => setConfirmStart(false) },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.sm },
  iconCircle: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: 6, flex: 1 },
  dayDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  dayRest: { borderWidth: 0, backgroundColor: colors.surfaceRaised, width: 8, height: 8, marginVertical: 9 },
  dayDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayToday: { borderColor: colors.accent },
  dayMissed: { borderColor: colors.danger, borderStyle: 'dashed' },
});
