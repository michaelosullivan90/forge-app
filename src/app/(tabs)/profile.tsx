import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Wordmark } from '@/components/ui/Brand';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Card, Notice, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EQUIPMENT_LABEL, EXPERIENCE, FITNESS, GYM_ACCESS, WANTS, LIMITATION_LABEL, PATHWAY, POSITION_LABEL, RUNNING_BASE, SPORT_LABEL } from '@/data/labels';
import { CAPACITY_LABEL, capacityFor } from '@/engine/pathway';
import { positionProfile } from '@/data/positions';
import { DEFAULT_MAX_SPEED, formatKmh } from '@/engine/running';
import { positionBlock } from '@/engine/weekPlan';
import { useStore } from '@/state/AppStore';
import { colors, spacing } from '@/theme/tokens';
import { formatShortDate, WEEKDAY_SHORT } from '@/utils/date';

export default function ProfileScreen() {
  const { profile, programme, resetAll, completions, checkIns, testResults } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);
  if (!profile) return null;

  const rows: [string, string][] = [
    ['Sport', SPORT_LABEL[profile.sport]],
    ['Position', POSITION_LABEL[profile.position]],
    ['Experience', EXPERIENCE[profile.experience].label],
    ['Fitness level', FITNESS[profile.fitnessLevel].label],
    ['Wants', profile.wants.length ? profile.wants.map((w) => WANTS[w].label).join(', ') : 'Balanced'],
    ['Max sprint speed', profile.maxSpeedMps ? formatKmh(profile.maxSpeedMps) : `Not set (using ${formatKmh(DEFAULT_MAX_SPEED)})`],
    ['Pathway', PATHWAY[profile.pathway].label],
    ['Gym access', GYM_ACCESS[profile.gymAccess].label],
    ['Running base', `${RUNNING_BASE[profile.runningBase].label} → ${CAPACITY_LABEL[capacityFor(profile)]}`],
    ['Training days', profile.trainingDays.map((d) => WEEKDAY_SHORT[d]).join(', ')],
    ['Club days', profile.clubTrainingDays.length ? profile.clubTrainingDays.map((d) => WEEKDAY_SHORT[d]).join(', ') : 'None'],
    ['FORGE sessions', `${programme?.weeks[0].sessions.length ?? profile.preferredSessions} per week`],
    ['Programme start', `Monday ${formatShortDate(profile.startDate)}`],
  ];

  const counts = `${Object.keys(completions).length} sessions, ${Object.keys(checkIns).length} check-ins and ${testResults.length} test results`;

  return (
    <Screen>
      <Text variant="h1">{profile.name || 'Your profile'}</Text>

      <Card>
        {rows.map(([k, v], i) => (
          <View key={k} style={[styles.row, i > 0 && styles.border]}>
            <Text variant="small" tone="muted" style={{ width: 120 }}>
              {k}
            </Text>
            <Text variant="smallStrong" style={{ flex: 1, textAlign: 'right' }}>
              {v}
            </Text>
          </View>
        ))}
      </Card>
      <Button label="Edit profile" icon="create-outline" variant="secondary" onPress={() => router.push({ pathname: '/onboarding', params: { mode: 'edit' } })} />

      <SectionHeader title="Position emphasis" />
      <Card>
        <Text variant="bodyStrong">{positionBlock(profile.position, profile.sport).title}</Text>
        <Text variant="small" tone="secondary">
          {positionBlock(profile.position, profile.sport).why}
        </Text>
        <Text variant="small" tone="secondary">
          {positionBlock(profile.position, profile.sport).exercises.map((e) => e.name).join(' · ')}
        </Text>
        <Text variant="caption" tone="muted">
          {positionProfile(profile.sport, profile.position).evidenceNote}
        </Text>
      </Card>

      <SectionHeader title="Equipment" />
      <Card>
        <Text variant="small" tone="secondary">
          {profile.equipment.length ? profile.equipment.map((e) => EQUIPMENT_LABEL[e]).join(' · ') : 'Bodyweight only — exercises use no-equipment alternatives.'}
        </Text>
      </Card>

      <SectionHeader title="Training limitations" />
      <Card>
        <Text variant="small" tone="secondary">
          {profile.limitations.length ? profile.limitations.map((l) => LIMITATION_LABEL[l]).join(', ') : 'None flagged.'}
        </Text>
        {profile.limitationNotes ? (
          <Text variant="small" tone="muted">
            “{profile.limitationNotes}”
          </Text>
        ) : null}
      </Card>

      <SectionHeader title="About this prototype" />
      <Notice tone="info" title="Demonstration programme">
        The 12-week programme and the check-in rules are a credible example built for this prototype. They must be reviewed by a qualified GAA strength and conditioning coach before real-world use. Check-in thresholds are provisional and not clinically validated. FORGE does not diagnose injuries or give medical clearance.
      </Notice>
      <Notice tone="accent" title="Your data stays on this device" icon="phone-portrait-outline">
        No account, no cloud. Everything works offline.
      </Notice>

      <Button label="Evidence behind the programme" variant="secondary" icon="library-outline" onPress={() => router.push('/evidence')} />

      <SectionHeader title="Data" />
      <Button label="Reset all data" variant="danger" icon="trash-outline" onPress={() => setConfirmReset(true)} />

      <View style={{ alignItems: 'center', paddingTop: spacing.xl }}>
        <Wordmark size="sm" showTagline />
        <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
          Version 1.0 · prototype
        </Text>
      </View>

      <ConfirmModal
        visible={confirmReset}
        title="Reset all data?"
        message={`This permanently deletes your profile, ${counts} from this device. You’ll go back to onboarding.`}
        onDismiss={() => setConfirmReset(false)}
        actions={[
          {
            label: 'Delete everything',
            variant: 'danger',
            onPress: async () => {
              setConfirmReset(false);
              await resetAll();
              router.replace('/onboarding');
            },
          },
          { label: 'Cancel', variant: 'secondary', onPress: () => setConfirmReset(false) },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, alignItems: 'center' },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
