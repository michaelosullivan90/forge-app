/**
 * Display components for sessions: summary card and full prescription.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { CATEGORY_LABEL, EQUIPMENT_LABEL, LIMITATION_LABEL } from '@/data/labels';
import { RUN_INTENSITY_LABEL } from '@/data/conditioning';
import { videoUrlFor } from '@/data/videos';
import { shortSuggestion } from '@/engine/overload';
import { colors, radius, spacing } from '@/theme/tokens';
import type { BlockItem, Limitation, Session, SessionBlock } from '@/types';
import { formatDuration } from '@/utils/date';
import { Text } from '../ui/Text';
import { Badge, IntensityBadge, MetaItem, Notice, Row } from '../ui/primitives';

export function equipmentText(session: Session): string {
  return session.equipment.length === 0 ? 'No equipment' : session.equipment.map((e) => EQUIPMENT_LABEL[e]).join(', ');
}

export function SessionMeta({ session, compact }: { session: Session; compact?: boolean }) {
  if (compact) {
    return (
      <Row gap={spacing.md}>
        <IntensityBadge intensity={session.intensity} />
        <MetaItem icon="time-outline" label={`~${session.durationMin} min`} />
      </Row>
    );
  }
  return (
    <View style={{ gap: spacing.sm }}>
      <Row>
        <Badge label={CATEGORY_LABEL[session.category]} tone="accent" />
        <IntensityBadge intensity={session.intensity} />
      </Row>
      <MetaItem icon="time-outline" label={`~${session.durationMin} min · effort ${session.targetRpe[0]}–${session.targetRpe[1]}/10`} />
      <MetaItem icon="barbell-outline" label={equipmentText(session)} />
    </View>
  );
}

/** Body areas the athlete flagged that appear in this session. */
export function flaggedAreas(session: Session, limitations: Limitation[]): Limitation[] {
  const areas = new Set<Limitation>();
  for (const b of session.blocks) for (const i of b.items) if (i.type === 'exercise') i.bodyAreas.forEach((a) => limitations.includes(a) && areas.add(a));
  return [...areas];
}

export function LimitationNotice({ session, limitations }: { session: Session; limitations: Limitation[] }) {
  const areas = flaggedAreas(session, limitations);
  if (areas.length === 0) return null;
  return (
    <Notice tone="warning" title="You flagged an area used in this session">
      {`${areas.map((a) => LIMITATION_LABEL[a]).join(', ')}. FORGE does not adapt programmes for injuries. Use the regression options shown, avoid anything painful, and check with a physio if unsure.`}
    </Notice>
  );
}

function itemSummary(item: BlockItem, showRest = true): string {
  if (item.type === 'exercise') return `${item.sets} × ${item.reps}${showRest && item.restSec ? ` · rest ${formatDuration(item.restSec)}` : ''}`;
  if (item.type === 'run') {
    const work = item.distanceM ? `${item.distanceM} m` : item.durationSec ? (item.durationSec >= 60 ? `${Math.round(item.durationSec / 60)} min` : `${item.durationSec} s`) : '';
    const reps = item.sets > 1 ? `${item.sets} sets × ${item.repsPerSet} × ${work}` : item.repsPerSet > 1 ? `${item.repsPerSet} × ${work}` : work;
    const rec = item.recoverySec > 0 ? ` · ${formatDuration(item.recoverySec)} recovery` : '';
    const setRec = item.sets > 1 && item.setRecoverySec > 0 ? ` · ${formatDuration(item.setRecoverySec)} between sets` : '';
    return `${reps}${rec}${setRec}`;
  }
  return item.optional ? 'Optional test' : 'Test';
}

/** Small "Watch demo" button that opens a technique video for the exercise. */
export function VideoLink({ name, compact }: { name: string; compact?: boolean }) {
  const url = videoUrlFor(name);
  if (!url) return null;
  return (
    <Pressable
      onPress={() => Linking.openURL(url)}
      accessibilityRole="link"
      accessibilityLabel={`Watch a demo video of ${name}`}
      hitSlop={8}
      style={({ pressed }) => [styles.video, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name="play-circle" size={compact ? 22 : 18} color={colors.accent} />
      {compact ? null : (
        <Text variant="caption" tone="accent">
          Watch demo
        </Text>
      )}
    </Pressable>
  );
}

function ItemRow({ item, prefix, inSuperset }: { item: BlockItem; prefix?: string; inSuperset?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.item}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${item.name}. ${itemSummary(item)}. ${open ? 'Hide' : 'Show'} details`}
        style={styles.itemHeader}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Row gap={spacing.xs}>
            <Text variant="bodyStrong">{prefix ? `${prefix}  ${item.name}` : item.name}</Text>
            {item.type === 'exercise' && item.substituted ? <Badge label="Equipment swap" tone="info" /> : null}
          </Row>
          <Text variant="small" tone="accent">
            {itemSummary(item, !inSuperset)}
          </Text>
          {item.type === 'exercise' && item.suggestion ? (
            <Text variant="caption" tone="secondary">
              {shortSuggestion(item.suggestion)}
            </Text>
          ) : null}
          {item.type === 'run' && item.target ? (
            <Text variant="caption" tone="secondary">
              {item.target}
            </Text>
          ) : null}
        </View>
        {item.type === 'exercise' ? <VideoLink name={item.name} compact /> : null}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>
      {open ? (
        <View style={styles.itemBody}>
          {item.type === 'exercise' ? (
            <>
              <VideoLink name={item.name} />
              {item.suggestion ? <Detail label="This week" value={item.suggestion.replace(/^Week \d+:\s*/, '')} /> : null}
              {item.effort ? <Detail label={item.suggestion ? 'Notes' : 'Effort'} value={item.effort} /> : null}
              <Cues cues={item.cues} />
              <Detail label="Progression" value={item.progression} />
              <Detail label="Regression" value={item.regression} />
            </>
          ) : item.type === 'run' ? (
            <>
              <Detail label="Intensity" value={`${RUN_INTENSITY_LABEL[item.intensity]} — ${item.effortTarget}`} />
              {item.target ? <Detail label="Your target" value={item.target} /> : null}
              <Detail label="How" value={item.description} />
              {item.totalVolume ? <Detail label="Total volume" value={item.totalVolume} /> : null}
              {item.completionCriteria ? <Detail label="Done well when" value={item.completionCriteria} /> : null}
              {item.lowImpactAlternative ? <Detail label="Low-impact alternative" value={item.lowImpactAlternative} /> : null}
              <Cues cues={item.cues} />
              <Detail label="Progression" value={item.progression} />
              <Detail label="Regression" value={item.regression} />
            </>
          ) : (
            <Cues cues={item.instructions} title="Protocol" />
          )}
        </View>
      ) : null}
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="caption" tone="muted">
        {label.toUpperCase()}
      </Text>
      <Text variant="small" tone="secondary">
        {value}
      </Text>
    </View>
  );
}

function Cues({ cues, title = 'Coaching cues' }: { cues: string[]; title?: string }) {
  if (cues.length === 0) return null;
  return (
    <View style={{ gap: 4 }}>
      <Text variant="caption" tone="muted">
        {title.toUpperCase()}
      </Text>
      {cues.map((c) => (
        <View key={c} style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Text variant="small" tone="accent">
            •
          </Text>
          <Text variant="small" tone="secondary" style={{ flex: 1 }}>
            {c}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function BlockView({ block }: { block: SessionBlock }) {
  return (
    <View style={styles.block}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="label" tone="secondary">
          {block.title}
        </Text>
        {block.superset ? (
          <Text variant="caption" tone="muted">
            One of each, then rest
          </Text>
        ) : null}
      </Row>
      {block.note && block.kind === 'test' ? (
        <Text variant="small" tone="muted">
          {block.note}
        </Text>
      ) : null}
      <View style={{ gap: spacing.sm }}>
        {block.items.map((item, i) => (
          <ItemRow key={`${block.id}-${i}`} item={item} inSuperset={block.superset} prefix={block.label && block.label.length <= 2 ? `${block.label}${i + 1}` : undefined} />
        ))}
      </View>
    </View>
  );
}

export function WarmUpList({ title, items }: { title: string; items: Session['warmUp'] }) {
  if (items.length === 0) return null;
  return (
    <View style={styles.block}>
      <Text variant="label" tone="secondary">
        {title}
      </Text>
      {items.map((w) => (
        <View key={w.name} style={styles.warm}>
          <View style={{ flex: 1 }}>
            <Text variant="smallStrong">{w.name}</Text>
            <Text variant="small" tone="secondary">
              {w.detail}
            </Text>
          </View>
          {w.durationSec ? (
            <Text variant="small" tone="muted">
              {Math.round(w.durationSec / 60)} min
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  item: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  itemHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, minHeight: 56 },
  itemBody: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.md },
  video: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 2 },
  warm: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.xs },
});
