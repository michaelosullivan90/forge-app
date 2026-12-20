/**
 * Weekly planner for one day: swap it with another day, replace it with a
 * session from the Session bank, or make it a rest day. A rest day can only
 * take a session moved from another day — the bank swaps sessions, it does
 * not add extra ones.
 */
import { router, useLocalSearchParams } from 'expo-router';

import { Button } from '@/components/ui/Button';
import { OptionRow } from '@/components/ui/OptionRow';
import { Notice, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useStore } from '@/state/AppStore';
import type { PlanChoice } from '@/types';
import { WEEKDAY_SHORT } from '@/utils/date';

export default function PlannerScreen() {
  const params = useLocalSearchParams<{ week: string; day: string }>();
  const { programme, planEdits, completions, setDayChoice, setDayChoices } = useStore();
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
  const swapWith = (otherDay: number) => {
    setDayChoices(week, { [day]: choiceAt(otherDay), [otherDay]: choiceAt(day) });
    router.back();
  };
  const others = wk.sessions.filter((s) => s.weekday !== day && !done(s.session.id));

  return (
    <Screen title={`Week ${week} · ${WEEKDAY_SHORT[day]}`} backIcon="close">
      <Text variant="h2">{current ? current.session.title : 'Rest day'}</Text>
      {current && done(current.session.id) ? (
        <Notice tone="info">This session is already done, so it can’t be changed.</Notice>
      ) : (
        <>
          {edits[String(day)] ? (
            <Button
              label="Back to the plan for this day"
              variant="ghost"
              icon="refresh"
              onPress={() => {
                setDayChoice(week, day, null);
                router.back();
              }}
            />
          ) : null}

          {current ? (
            <>
              <SectionHeader title="Replace it" />
              <OptionRow title="Choose from the Session bank" sub="Coach sessions, running, the bike, or one you built" onPress={() => router.push({ pathname: '/bank', params: { week: String(week), day: String(day) } })} />
            </>
          ) : null}

          {others.length > 0 ? (
            <>
              <SectionHeader title={current ? 'Swap with another day' : 'Move a session here'} />
              {others.map((s) => (
                <OptionRow
                  key={s.weekday}
                  title={`${WEEKDAY_SHORT[s.weekday]} · ${s.session.title}`}
                  sub={current ? `${current.session.title} moves to ${WEEKDAY_SHORT[s.weekday]}` : `${WEEKDAY_SHORT[s.weekday]} becomes a rest day`}
                  onPress={() => swapWith(s.weekday)}
                />
              ))}
            </>
          ) : null}

          {current ? (
            <>
              <SectionHeader title="Rest" />
              <OptionRow
                title="Make it a rest day"
                onPress={() => {
                  setDayChoice(week, day, { kind: 'rest' });
                  router.back();
                }}
              />
            </>
          ) : (
            <Text variant="caption" tone="muted">
              Rest days stay rest days unless you move a session here. To try a different session, replace one from the Session bank.
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}
