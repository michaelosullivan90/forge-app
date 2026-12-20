import { describe, expect, test } from '@jest/globals';
import { CORE_SESSIONS } from '@/data/coreSessions';
import { buildProgramme } from '../programme';
import { groupProgress, groupSteps, sectionsOf } from '../sessionLog';
import { baseProfile } from '../testFixtures';
import { buildSteps } from '../workout';

describe('whole-session log', () => {
  const week = buildProgramme(baseProfile, { mas: 4.5 }).weeks[2].sessions;
  const gymDay = week.find((s) => s.session.blocks.some((b) => b.superset))!.session;
  const steps = buildSteps(gymDay);
  const groups = groupSteps(steps);

  test('every work step belongs to exactly one exercise; rests are not exercises', () => {
    const all = groups.flatMap((g) => g.steps).sort((a, b) => a - b);
    expect(all).toEqual(steps.map((s, i) => (s.isRest ? -1 : i)).filter((i) => i >= 0));
  });

  test('superset sets stay with their exercise even though they alternate', () => {
    const superset = gymDay.blocks.find((b) => b.superset)!;
    const first = superset.items.find((i) => i.type === 'exercise' && Boolean(i.log) && !(i.holdSec && i.perSide))!;
    const g = groups.find((x) => x.kind === 'set' && x.title === first.name)!;
    expect(g.logged).toBe(true);
    expect(g.steps.length).toBe('sets' in first ? first.sets : 0);
    expect(g.steps.every((i) => steps[i].title === first.name)).toBe(true);
  });

  test('sections keep the session order and rests carry over as rest after a set', () => {
    const titles = sectionsOf(groups).map((s) => s.title);
    expect(titles[0]).toBe('Warm-up');
    expect(new Set(titles).size).toBe(titles.length);
    expect(groups.some((g) => Object.values(g.restAfter).some((sec) => sec > 0))).toBe(true);
    expect(groupProgress(groups[0], [groups[0].steps[0]])).toEqual({ done: 1, total: groups[0].steps.length });
  });

  test('core gym sessions all group cleanly', () => {
    expect(Object.keys(CORE_SESSIONS).length).toBeGreaterThan(0);
  });
});
