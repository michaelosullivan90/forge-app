/**
 * Onboarding wizard. Also used to edit the profile (?mode=edit).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Wordmark } from '@/components/ui/Brand';
import { Button } from '@/components/ui/Button';
import { Chip, Notice, OptionCard, ProgressBar, Row } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import {
  ALL_EQUIPMENT,
  EQUIPMENT_LABEL,
  EXPERIENCE,
  FITNESS,
  GYM_ACCESS,
  LIMITATION_LABEL,
  PATHWAY,
  POSITION_LABEL,
  RUNNING_BASE,
  WANTS,
  SPORT_LABEL,
} from '@/data/labels';
import { GYM_ACCESS_EQUIPMENT, MIN_TRAINING_DAYS, maxSessionsFor, pathwayReason, recommendedSessions, recommendPathway, structureSummary, weeklyStructure } from '@/engine/pathway';
import { positionProfile } from '@/data/positions';
import { SLOT_SUMMARY } from '@/data/slotLabels';
import { useStore } from '@/state/AppStore';
import { colors, radius, spacing } from '@/theme/tokens';
import type { Equipment, Experience, FitnessLevel, GymAccess, Limitation, Pathway, PlayerWant, Position, Profile, RunningBase, Sport, Weekday } from '@/types';
import { DEFAULT_MAX_SPEED, formatKmh, MAX_SPEED_OPTIONS } from '@/engine/running';
import { positionBlock } from '@/engine/weekPlan';
import { addDays, formatShortDate, mondayOf, WEEKDAY_SHORT } from '@/utils/date';

type Draft = Omit<Profile, 'createdAt'> & { createdAt?: string };

const STEPS = ['welcome', 'about', 'background', 'goal', 'pathway', 'equipment', 'days', 'limitations', 'start'] as const;
type Step = (typeof STEPS)[number];

export default function Onboarding() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isEdit = mode === 'edit';
  const { profile, saveProfile, today } = useStore();
  const thisMonday = mondayOf(today);
  const nextMonday = addDays(thisMonday, 7);

  const [draft, setDraft] = useState<Draft>(
    profile ?? {
      name: '',
      sport: 'football',
      position: 'midfield',
      experience: 'intermediate',
      fitnessLevel: 'solid',
      goal: 'all-round',
      pathway: 'club',
      gymAccess: 'full-gym',
      equipment: GYM_ACCESS_EQUIPMENT['full-gym'],
      trainingDays: [0, 2, 4, 5],
      limitations: [],
      limitationNotes: '',
      startDate: nextMonday,
      runningBase: 'moderate',
      clubTrainingDays: [],
      preferredSessions: 4,
      runningSessions: 2,
      wants: [],
      maxSpeedMps: null,
    },
  );
  const [pathwayTouched, setPathwayTouched] = useState(isEdit);
  const steps = isEdit ? STEPS.filter((s) => s !== 'welcome') : STEPS;
  const [index, setIndex] = useState(0);
  const step: Step = steps[index];

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const recommended = recommendPathway(draft.experience, draft.fitnessLevel);
  const structure = weeklyStructure({ ...draft, createdAt: '' });
  const canContinue = step !== 'days' || draft.trainingDays.length >= MIN_TRAINING_DAYS;

  const next = () => {
    if (step === 'background' && !pathwayTouched) set('pathway', recommended);
    if (index < steps.length - 1) setIndex(index + 1);
    else finish();
  };
  const back = () => {
    if (index > 0) setIndex(index - 1);
    else if (isEdit) router.back();
  };

  const finish = () => {
    const final: Profile = {
      ...draft,
      name: draft.name.trim(),
      limitationNotes: draft.limitationNotes.trim(),
      trainingDays: [...draft.trainingDays].sort((a, b) => a - b),
      createdAt: draft.createdAt ?? new Date().toISOString(),
    };
    saveProfile(final);
    if (isEdit) router.back();
    else router.replace('/');
  };

  if (step === 'welcome') {
    return (
      <Screen scroll footer={<Button label="Get started" size="lg" icon="arrow-forward" onPress={next} />}>
        <View style={styles.hero}>
          <Wordmark size="lg" showTagline />
        </View>
        <Text variant="h2">A 12-week off-season programme for Gaelic footballers and hurlers.</Text>
        <View style={{ gap: spacing.md }}>
          {[
            ['Aerobic engine & repeat efforts', 'Tempo, threshold and game-like conditioning.'],
            ['Speed & power', 'Acceleration and max-speed work with proper recovery.'],
            ['Strength in the gym', 'Progressive lifting organised around your running.'],
            ['Daily check-in', 'Transparent rules suggest when to adjust — and why.'],
          ].map(([t, d]) => (
            <View key={t} style={styles.feature}>
              <View style={styles.dot} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{t}</Text>
                <Text variant="small" tone="secondary">
                  {d}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <Notice tone="info" title="Prototype programme">
          FORGE’s programme is a demonstration and should be reviewed by a qualified GAA strength and conditioning coach before real-world use. It is not medical advice.
        </Notice>
      </Screen>
    );
  }

  const isLast = index === steps.length - 1;
  const stepNumber = isEdit ? index + 1 : index;
  const stepTotal = isEdit ? steps.length : steps.length - 1;

  return (
    <Screen
      title={isEdit ? 'Edit profile' : 'Set up FORGE'}
      onBack={index > 0 || isEdit ? back : undefined}
      backIcon={index === 0 && isEdit ? 'close' : 'back'}
      footer={
        <>
          {step === 'days' && !canContinue ? (
            <Text variant="small" tone="warning" center>
              Choose at least {MIN_TRAINING_DAYS} days.
            </Text>
          ) : null}
          <Button label={isLast ? (isEdit ? 'Save changes' : 'Build my programme') : 'Continue'} size="lg" onPress={next} disabled={!canContinue} icon={isLast ? 'checkmark' : undefined} />
        </>
      }
    >
      <View style={{ gap: spacing.sm }}>
        <Text variant="caption" tone="muted">
          Step {stepNumber} of {stepTotal}
        </Text>
        <ProgressBar value={stepNumber / stepTotal} height={4} accessibilityLabel="Setup progress" />
      </View>

      {step === 'about' && (
        <>
          <Heading title="About you" subtitle="FORGE tailors your sessions to your sport and role." />
          <Label text="First name (optional)" />
          <TextInput
            value={draft.name}
            onChangeText={(t) => set('name', t)}
            placeholder="e.g. Ciarán"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            accessibilityLabel="First name"
            autoCapitalize="words"
            returnKeyType="done"
            maxLength={40}
          />
          <Label text="Sport" />
          <Row>
            {(Object.keys(SPORT_LABEL) as Sport[]).map((s) => (
              <Chip key={s} label={SPORT_LABEL[s]} selected={draft.sport === s} onPress={() => set('sport', s)} />
            ))}
          </Row>
          <Label text="Position" />
          <Row>
            {(Object.keys(POSITION_LABEL) as Position[]).map((p) => (
              <Chip key={p} label={POSITION_LABEL[p]} selected={draft.position === p} onPress={() => set('position', p)} />
            ))}
          </Row>
          <Notice tone="info" title={positionBlock(draft.position, draft.sport).title}>
            {`${positionBlock(draft.position, draft.sport).why} Your speed day gets a short block of these movements; everyone keeps the same core sessions. ${positionProfile(draft.sport, draft.position).evidenceNote}`}
          </Notice>
        </>
      )}

      {step === 'background' && (
        <>
          <Heading title="Training background" subtitle="Be honest — this sets your starting workload." />
          <Label text="Strength training experience" />
          {(Object.keys(EXPERIENCE) as Experience[]).map((e) => (
            <OptionCard key={e} title={EXPERIENCE[e].label} description={EXPERIENCE[e].description} selected={draft.experience === e} onPress={() => set('experience', e)} />
          ))}
          <Label text="Current fitness level" />
          {(Object.keys(FITNESS) as FitnessLevel[]).map((f) => (
            <OptionCard key={f} title={FITNESS[f].label} description={FITNESS[f].description} selected={draft.fitnessLevel === f} onPress={() => set('fitnessLevel', f)} />
          ))}
          <Label text="Running in the last 4–6 weeks" />
          {(Object.keys(RUNNING_BASE) as RunningBase[]).map((r) => (
            <OptionCard key={r} title={RUNNING_BASE[r].label} description={RUNNING_BASE[r].description} selected={draft.runningBase === r} onPress={() => set('runningBase', r)} />
          ))}
          <Text variant="caption" tone="muted">
            With little recent running, FORGE starts with fewer running sets in weeks 1–4.
          </Text>
          <Label text="Max sprint speed (sets your tempo distances)" />
          <Row>
            <Chip label="Not sure" selected={draft.maxSpeedMps === null} onPress={() => set('maxSpeedMps', null)} />
            {MAX_SPEED_OPTIONS.map((v) => (
              <Chip key={v} label={formatKmh(v)} selected={draft.maxSpeedMps === v} onPress={() => set('maxSpeedMps', v)} />
            ))}
          </Row>
          <Text variant="caption" tone="muted">
            {`From a GPS report if you have one. Not sure? FORGE uses ${formatKmh(DEFAULT_MAX_SPEED)} as an estimate — ask your coach.`}
          </Text>
        </>
      )}

      {step === 'goal' && (
        <>
          <Heading title="What do you want most?" subtitle="Pick any. FORGE changes which sessions make your week and how long they are — the core sessions stay the same." />
          {(Object.keys(WANTS) as PlayerWant[]).map((w) => (
            <OptionCard
              key={w}
              title={WANTS[w].label}
              description={WANTS[w].description}
              selected={draft.wants.includes(w)}
              onPress={() => set('wants', toggle(draft.wants, w))}
            />
          ))}
        </>
      )}

      {step === 'pathway' && (
        <>
          <Heading title="Starting pathway" subtitle={pathwayReason(draft.experience, draft.fitnessLevel)} />
          {(Object.keys(PATHWAY) as Pathway[]).map((p) => (
            <OptionCard
              key={p}
              title={`${PATHWAY[p].label}${p === recommended ? ' · Recommended' : ''}`}
              description={PATHWAY[p].description}
              selected={draft.pathway === p}
              onPress={() => {
                setPathwayTouched(true);
                set('pathway', p);
              }}
            />
          ))}
          {draft.pathway === 'performance' && recommended === 'club' ? (
            <Notice tone="warning" title="Higher starting workload">
              Your answers suggest Club Development. Starting too high is a common cause of early setbacks — you can move up later.
            </Notice>
          ) : null}
        </>
      )}

      {step === 'equipment' && (
        <>
          <Heading title="Gym access" subtitle="Exercises are swapped automatically for what you have." />
          {(Object.keys(GYM_ACCESS) as GymAccess[]).map((g) => (
            <OptionCard
              key={g}
              title={GYM_ACCESS[g].label}
              description={GYM_ACCESS[g].description}
              selected={draft.gymAccess === g}
              onPress={() => setDraft((d) => ({ ...d, gymAccess: g, equipment: GYM_ACCESS_EQUIPMENT[g] }))}
            />
          ))}
          <Label text="Fine-tune your equipment" />
          <Row>
            {ALL_EQUIPMENT.map((e: Equipment) => (
              <Chip key={e} label={EQUIPMENT_LABEL[e]} selected={draft.equipment.includes(e)} onPress={() => set('equipment', toggle(draft.equipment, e))} />
            ))}
          </Row>
        </>
      )}

      {step === 'days' && (
        <>
          <Heading title="Training days" subtitle="Pick the days you can train. FORGE spreads the demanding sessions apart." />
          <View style={styles.days}>
            {WEEKDAY_SHORT.map((label, i) => {
              const d = i as Weekday;
              const selected = draft.trainingDays.includes(d);
              return <Chip key={label} label={label} selected={selected} onPress={() => set('trainingDays', toggle(draft.trainingDays, d))} />;
            })}
          </View>
          <Label text="Club training days (if any)" />
          <View style={styles.days}>
            {WEEKDAY_SHORT.map((label, i) => {
              const d = i as Weekday;
              return (
                <Chip
                  key={label}
                  label={label}
                  selected={draft.clubTrainingDays.includes(d)}
                  accessibilityLabel={`Club training on ${label}`}
                  onPress={() => set('clubTrainingDays', toggle(draft.clubTrainingDays, d))}
                />
              );
            })}
          </View>
          <Text variant="caption" tone="muted">
            Club sessions count as demanding days. FORGE plans around them and keeps its own running aerobic if you have two or more.
          </Text>
          <Label text="Gym sessions per week" />
          <Row>
            {[2, 3, 4, 5].filter((n) => n <= maxSessionsFor(draft)).map((n) => (
              <Chip key={n} label={`${n}${n === recommendedSessions(draft) ? ' · rec.' : ''}`} selected={draft.preferredSessions === n} accessibilityLabel={`${n} gym sessions per week`} onPress={() => set('preferredSessions', n)} />
            ))}
          </Row>
          <Text variant="caption" tone="muted">
            Hip mobility on Tuesday and Thursday is extra and doesn’t count here. A gym session can go on those days too.
          </Text>
          <Label text="Running sessions per week" />
          <Row>
            {([1, 2, 3] as const).map((n) => (
              <Chip key={n} label={`${n}${n === (draft.wants.includes('engine') ? 3 : 2) ? ' · rec.' : ''}`} selected={(draft.runningSessions ?? 2) === n} accessibilityLabel={`${n} running sessions per week`} onPress={() => set('runningSessions', n)} />
            ))}
          </Row>
          {draft.trainingDays.length >= MIN_TRAINING_DAYS ? (
            <Notice tone="accent" title="Your week">
              {[structureSummary(structure, (k) => SLOT_SUMMARY[k]), ...structure.notes].join('\n')}
            </Notice>
          ) : null}
        </>
      )}

      {step === 'limitations' && (
        <>
          <Heading title="Training limitations" subtitle="Flag any area that currently limits your training." />
          <Row>
            {(Object.keys(LIMITATION_LABEL) as Limitation[]).map((l) => (
              <Chip key={l} label={LIMITATION_LABEL[l]} selected={draft.limitations.includes(l)} onPress={() => set('limitations', toggle(draft.limitations, l))} />
            ))}
          </Row>
          <Label text="Notes (optional)" />
          <TextInput
            value={draft.limitationNotes}
            onChangeText={(t) => set('limitationNotes', t)}
            placeholder="Anything your coach should know"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
            multiline
            maxLength={300}
            accessibilityLabel="Limitation notes"
          />
          <Notice tone="warning" title="FORGE does not provide rehab">
            Flagged areas are highlighted in sessions that load them, with easier options shown. If you have pain or a current injury, get assessed by a physiotherapist before starting.
          </Notice>
        </>
      )}

      {step === 'start' && (
        <>
          <Heading title="When do you start?" subtitle="Week 1 begins on a Monday and includes your baseline tests." />
          <OptionCard title={`This week — Monday ${formatShortDate(thisMonday)}`} description="Start straight away; earlier days this week count as missed." selected={draft.startDate === thisMonday} onPress={() => set('startDate', thisMonday)} />
          <OptionCard title={`Next week — Monday ${formatShortDate(nextMonday)}`} description="Gives you a few days to get organised." selected={draft.startDate === nextMonday} onPress={() => set('startDate', nextMonday)} />
          {isEdit && profile && profile.startDate !== thisMonday && profile.startDate !== nextMonday ? (
            <OptionCard title={`Keep current start — Monday ${formatShortDate(profile.startDate)}`} selected={draft.startDate === profile.startDate} onPress={() => set('startDate', profile.startDate)} />
          ) : null}
          {isEdit && profile && draft.startDate !== profile.startDate ? (
            <Notice tone="warning" title="This moves your programme">
              Changing the start date changes which week you are on. Completed sessions are kept.
            </Notice>
          ) : null}
          <Summary draft={draft} />
        </>
      )}
    </Screen>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="h1" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" tone="secondary">
        {subtitle}
      </Text>
    </View>
  );
}

function Label({ text }: { text: string }) {
  return (
    <Text variant="label" tone="secondary" style={{ marginTop: spacing.sm }}>
      {text}
    </Text>
  );
}

function Summary({ draft }: { draft: Draft }) {
  const rows: [string, string][] = [
    ['Sport', `${SPORT_LABEL[draft.sport]} · ${POSITION_LABEL[draft.position]}`],
    ['Pathway', PATHWAY[draft.pathway].label],
    ['Wants', draft.wants.length ? draft.wants.map((w) => WANTS[w].label).join(', ') : 'Balanced'],
    ['Equipment', GYM_ACCESS[draft.gymAccess].label],
    ['Running base', RUNNING_BASE[draft.runningBase].label],
    ['Days', [...draft.trainingDays].sort((a, b) => a - b).map((d) => WEEKDAY_SHORT[d]).join(', ')],
    ['Club days', draft.clubTrainingDays.length ? [...draft.clubTrainingDays].sort((a, b) => a - b).map((d) => WEEKDAY_SHORT[d]).join(', ') : 'None'],
    ['Sessions', `${draft.preferredSessions} gym + ${draft.runningSessions ?? 2} running per week`],
  ];
  return (
    <View style={styles.summary}>
      {rows.map(([k, v]) => (
        <View key={k} style={styles.summaryRow}>
          <Text variant="small" tone="muted">
            {k}
          </Text>
          <Text variant="smallStrong" style={{ flex: 1, textAlign: 'right' }}>
            {v}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: spacing.huge, paddingBottom: spacing.xl },
  feature: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginTop: 8 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 16,
    minHeight: 50,
  },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summary: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.sm },
  summaryRow: { flexDirection: 'row', gap: spacing.lg },
});
