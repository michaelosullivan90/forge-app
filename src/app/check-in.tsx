import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { SessionMeta } from '@/components/session/SessionViews';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Chip, Notice, OptionCard, ProgressBar, Row, SectionHeader } from '@/components/ui/primitives';
import { ScaleSelector } from '@/components/ui/ScaleSelector';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { getSessionById } from '@/engine/programme';
import { evaluateCheckIn } from '@/engine/wellness';
import { useStore } from '@/state/AppStore';
import { resolveToday } from '@/state/today';
import { colors, spacing } from '@/theme/tokens';
import type { CheckIn, CheckInAnswers, CheckInChoice, Illness, PainLevel, RecentLoad, RecommendationLevel } from '@/types';

type Partial5 = { [K in keyof CheckInAnswers]: CheckInAnswers[K] | null };

const EMPTY: Partial5 = { sleep: null, fatigue: null, soreness: null, stress: null, mood: null, readiness: null, pain: null, recentLoad: null, illness: null };

const PAIN: { value: PainLevel; label: string; description: string }[] = [
  { value: 'none', label: 'None', description: 'No pain' },
  { value: 'mild', label: 'Mild', description: 'Noticeable, doesn’t change how I move' },
  { value: 'significant', label: 'Significant', description: 'Affects how I move or train' },
  { value: 'worsening', label: 'Worsening', description: 'Getting worse over recent days or sessions' },
];
const LOAD: { value: RecentLoad; label: string }[] = [
  { value: 'rest', label: 'Rest' },
  { value: 'light', label: 'Light session' },
  { value: 'hard', label: 'Hard session' },
  { value: 'match', label: 'Match' },
];
const ILLNESS: { value: Illness; label: string; description: string }[] = [
  { value: 'none', label: 'No', description: 'Feeling well' },
  { value: 'minor', label: 'Minor cold', description: 'Runny nose or mild sore throat only' },
  { value: 'systemic', label: 'Unwell', description: 'Fever, chest symptoms, body aches or stomach bug' },
];

const LEVEL_TONE: Record<RecommendationLevel, { color: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  proceed: { color: colors.accent, icon: 'checkmark-circle' },
  modify: { color: colors.warning, icon: 'remove-circle' },
  recovery: { color: colors.info, icon: 'leaf' },
  stop: { color: colors.danger, icon: 'hand-left' },
};

export default function CheckInScreen() {
  const { profile, programme, checkIns, today, saveCheckIn, setCheckInChoice } = useStore();
  const existing = checkIns[today];
  const [editing, setEditing] = useState(!existing);
  const [answers, setAnswers] = useState<Partial5>(existing ? existing.answers : EMPTY);
  const [showMissing, setShowMissing] = useState(false);

  if (!profile || !programme) return null;
  const plan = resolveToday(profile, programme, checkIns, today);
  const planned = plan.planned?.session ?? null;

  const set = <K extends keyof CheckInAnswers>(k: K, v: CheckInAnswers[K]) => setAnswers((a) => ({ ...a, [k]: v }));
  const missing = (Object.keys(answers) as (keyof CheckInAnswers)[]).filter((k) => answers[k] === null);
  const answeredCount = 9 - missing.length;

  const submit = () => {
    if (missing.length > 0) {
      setShowMissing(true);
      return;
    }
    const full = answers as CheckInAnswers;
    const recommendation = evaluateCheckIn({ answers: full, plannedIntensity: planned?.intensity ?? null });
    const checkIn: CheckIn = {
      date: today,
      answers: full,
      createdAt: new Date().toISOString(),
      plannedSessionId: planned?.id ?? null,
      recommendation,
      choice: null,
    };
    saveCheckIn(checkIn);
    setEditing(false);
  };

  const choose = (choice: CheckInChoice) => {
    setCheckInChoice(today, choice);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // ----- Result view -----
  const current = checkIns[today];
  if (!editing && current) {
    const rec = current.recommendation;
    const tone = LEVEL_TONE[rec.level];
    const altId = planned
      ? rec.alternative === 'reduced'
        ? `${planned.id}--reduced`
        : rec.alternative === 'recovery'
          ? `${planned.id}--recovery`
          : null
      : null;
    const alt = altId ? getSessionById(programme, profile, altId) : null;

    return (
      <Screen
        title="Check-in result"
        backIcon="close"
        footer={
          rec.level === 'stop' ? (
            <Button label="Rest today" size="lg" icon="bed-outline" onPress={() => choose('rest')} />
          ) : !planned ? (
            <Button label="Done" size="lg" onPress={() => choose('planned')} />
          ) : rec.level === 'proceed' ? (
            <Button label="Train as planned" size="lg" icon="checkmark" onPress={() => choose('planned')} />
          ) : (
            <>
              <Button label={`Do ${alt?.title.startsWith('Reduced') ? 'reduced session' : 'recovery session'}`} size="lg" icon="leaf" onPress={() => choose('recommended')} />
              <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
                <Button label="Keep planned" variant="secondary" onPress={() => choose('planned')} style={{ flex: 1 }} />
                <Button label="Rest today" variant="secondary" onPress={() => choose('rest')} style={{ flex: 1 }} />
              </Row>
            </>
          )
        }
      >
        <View style={{ alignItems: 'flex-start', gap: spacing.sm }}>
          <Ionicons name={tone.icon} size={40} color={tone.color} />
          <Text variant="h1">{rec.headline}</Text>
          {current.choice ? <Badge label={`You chose: ${current.choice === 'planned' ? 'planned session' : current.choice === 'recommended' ? 'recommended option' : 'rest'}`} tone="neutral" /> : null}
        </View>

        {rec.safetyWarning ? (
          <Notice tone="danger" title="Safety first">
            {rec.safetyWarning}
          </Notice>
        ) : null}

        <SectionHeader title="Why" />
        <Card>
          {rec.reasons.map((r) => (
            <View key={r.ruleId} style={{ flexDirection: 'row', gap: spacing.md }}>
              <Ionicons name={r.isSafety ? 'alert-circle' : 'ellipse'} size={r.isSafety ? 18 : 8} color={r.isSafety ? colors.danger : LEVEL_TONE[r.level].color} style={{ marginTop: r.isSafety ? 2 : 8 }} />
              <Text variant="body" tone="secondary" style={{ flex: 1 }}>
                {r.reason}
              </Text>
            </View>
          ))}
        </Card>

        {rec.readinessScore !== undefined ? (
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="label" tone="secondary">
                Readiness indicator
              </Text>
              <Text variant="h3">{rec.readinessScore}/100</Text>
            </Row>
            <ProgressBar value={rec.readinessScore / 100} accessibilityLabel="Readiness indicator" />
            <Text variant="caption" tone="muted">
              A simple average of your answers to help you spot trends. It is provisional, not a validated score, and never overrides the rules above.
            </Text>
          </Card>
        ) : null}

        {planned ? (
          <>
            <SectionHeader title="Planned session" />
            <Card>
              <Text variant="h3">{planned.title}</Text>
              <SessionMeta session={planned} />
              {!rec.allowPlanned ? (
                <Text variant="small" tone="danger">
                  Not recommended today because of the safety flag above.
                </Text>
              ) : null}
            </Card>
          </>
        ) : null}

        {alt ? (
          <>
            <SectionHeader title="Recommended alternative" />
            <Card highlight onPress={() => router.push({ pathname: '/session/[id]', params: { id: alt.id } })} accessibilityLabel={`Recommended alternative: ${alt.title}. View details`}>
              <Text variant="h3">{alt.title}</Text>
              <Text variant="small" tone="secondary">
                {alt.purpose}
              </Text>
              <SessionMeta session={alt} />
            </Card>
          </>
        ) : null}

        <Button label="Edit my answers" variant="ghost" icon="create-outline" onPress={() => setEditing(true)} />
        <Text variant="caption" tone="muted" center>
          These rules are provisional, not clinically validated, and should be reviewed by a qualified coach. FORGE cannot diagnose injury or illness.
        </Text>
      </Screen>
    );
  }

  // ----- Form view -----
  return (
    <Screen
      title="Daily check-in"
      backIcon="close"
      footer={
        <>
          {showMissing && missing.length > 0 ? (
            <Text variant="small" tone="warning" center>
              Please answer all questions ({missing.length} left).
            </Text>
          ) : null}
          <Button label="See recommendation" size="lg" icon="arrow-forward" onPress={submit} />
        </>
      }
    >
      <View style={{ gap: spacing.sm }}>
        <Text variant="h1">How are you today?</Text>
        <Text variant="small" tone="secondary">
          {planned ? `Planned: ${planned.title}` : 'No session planned today.'} · {answeredCount}/9 answered
        </Text>
        <ProgressBar value={answeredCount / 9} height={4} accessibilityLabel="Check-in progress" />
      </View>

      <ScaleSelector label="Sleep quality" value={answers.sleep} onChange={(v) => set('sleep', v)} lowLabel="Very poor" highLabel="Excellent" />
      <ScaleSelector label="Fatigue" value={answers.fatigue} onChange={(v) => set('fatigue', v)} lowLabel="Fresh" highLabel="Exhausted" highIsBad />
      <ScaleSelector label="Muscle soreness" value={answers.soreness} onChange={(v) => set('soreness', v)} lowLabel="None" highLabel="Very sore" highIsBad />
      <ScaleSelector label="Stress" value={answers.stress} onChange={(v) => set('stress', v)} lowLabel="Relaxed" highLabel="Very stressed" highIsBad />
      <ScaleSelector label="Mood" value={answers.mood} onChange={(v) => set('mood', v)} lowLabel="Low" highLabel="Great" />
      <ScaleSelector label="Readiness to train" value={answers.readiness} onChange={(v) => set('readiness', v)} lowLabel="Not ready" highLabel="Raring to go" />

      <Text variant="bodyStrong">Any pain?</Text>
      {PAIN.map((p) => (
        <OptionCard key={p.value} title={p.label} description={p.description} selected={answers.pain === p.value} onPress={() => set('pain', p.value)} />
      ))}

      <Text variant="bodyStrong">Feeling unwell?</Text>
      {ILLNESS.map((p) => (
        <OptionCard key={p.value} title={p.label} description={p.description} selected={answers.illness === p.value} onPress={() => set('illness', p.value)} />
      ))}

      <Text variant="bodyStrong">Yesterday’s workload</Text>
      <Row>
        {LOAD.map((l) => (
          <Chip key={l.value} label={l.label} selected={answers.recentLoad === l.value} onPress={() => set('recentLoad', l.value)} />
        ))}
      </Row>
      <Text variant="caption" tone="muted">
        Include club training, matches and other sport in the last 24–48 hours.
      </Text>
    </Screen>
  );
}
