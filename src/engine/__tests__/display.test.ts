import { describe, expect, test } from '@jest/globals';
import { videoQuery, videoUrlFor } from '@/data/videos';
import { CORE_SESSIONS } from '@/data/coreSessions';
import { shortSuggestion } from '../overload';

describe('exercise demo videos', () => {
  test('every gym exercise on the sheets has a working video link', () => {
    const names = CORE_SESSIONS.flatMap((s) => s.groups.flatMap((g) => g.exercises.map((e) => e.name)));
    const missing = names.filter((n) => !/^warm-up flow$/i.test(n) && !videoUrlFor(n));
    expect(missing).toEqual([]);
  });
  test('links are YouTube technique searches with a clean query', () => {
    const url = videoUrlFor('Chin-ups — knees elevated')!;
    expect(url.startsWith('https://www.youtube.com/results?search_query=')).toBe(true);
    expect(decodeURIComponent(url.split('=')[1])).toBe('chin-ups knees elevated exercise technique');
    expect(videoQuery('Depth switches (boom booms)')).toBe('depth switches boom booms');
  });
  test('no video for non-exercises', () => {
    expect(videoUrlFor('Warm-up flow')).toBeNull();
    expect(videoUrlFor('Walk & stretch')).toBeNull();
  });
});

describe('short suggestion for busy screens', () => {
  test.each([
    ['Week 2: 3 × 7 at a weight you could lift about 10 times. Do the Testing Day to get exact kg.', '3 × 7 at a weight you could lift about 10 times'],
    ['Week 2: 3 × 3 — every rep maximal and crisp. Quality, not more reps.', 'Every rep maximal and crisp'],
    ['Week 3: 3 × 6 @ 122.5 kg (+2.5 kg on last week). Keep about 2 reps in reserve — if you can\'t, repeat last week\'s weight.', '3 × 6 @ 122.5 kg (+2.5 kg on last week)'],
    ['Week 2: 3 × 9 at the same weight as last week (about 3 reps in reserve). Next week: one more rep.', '3 × 9 at the same weight as last week'],
    ["Week 2: beat last week's total reps by 1–2.", "Beat last week's total reps by 1–2"],
    ['Week 2: 2 × 5 each side. Slow and controlled — when every rep feels easy, add 1 rep.', 'Slow and controlled'],
  ])('%s', (input, out) => {
    expect(shortSuggestion(input)).toBe(out);
  });
});
