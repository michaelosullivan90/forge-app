/**
 * Fitness and strength assessments.
 *
 * Results are entered manually. FORGE compares a player only against their
 * own previous results — it does not claim official or intercounty norms.
 */
export type TestUnit = 'time' | 'seconds' | 'kg' | 'reps' | 'cm';
export type TestCategory = 'aerobic' | 'speed' | 'repeat-effort' | 'power' | 'strength';

export interface FitnessTest {
  id: string;
  name: string;
  shortName: string;
  category: TestCategory;
  unit: TestUnit;
  /** Which direction counts as improvement. */
  better: 'lower' | 'higher';
  purpose: string;
  protocol: string[];
  recording: string;
  equipment: string;
  caution?: string;
  decimals: number;
}

export const TESTS: FitnessTest[] = [
  {
    id: 'time-trial-1200',
    name: '1200 m Time Trial',
    shortName: '1200 m',
    category: 'aerobic',
    unit: 'time',
    better: 'lower',
    purpose:
      'Sets your maximal aerobic speed (MAS = 1200 m ÷ your time). FORGE uses it to set every interval and aerobic capacity distance for you.',
    protocol: [
      'Warm up well, including a few build-up runs.',
      'Run 1200 m as fast as you can at an even pace — 3 laps of a 400 m track, or an accurately measured loop.',
      'Retest on the same course in week 12.',
    ],
    recording: 'Enter your time as minutes:seconds, e.g. 4:35.',
    equipment: 'Track or measured 1200 m route, stopwatch',
    caution: 'Maximal effort. Only test when fresh and free of pain.',
    decimals: 0,
  },
  {
    id: 'bronco',
    name: 'Bronco Test',
    shortName: 'Bronco',
    category: 'aerobic',
    unit: 'time',
    better: 'lower',
    purpose:
      'A shuttle run widely used in field sports to track aerobic running capacity over time. Use it to compare yourself with your own earlier results.',
    protocol: [
      'Mark cones at 0 m, 20 m, 40 m and 60 m on a flat grass or turf surface.',
      'One set = run 0→20→0, 0→40→0, 0→60→0 (240 m).',
      'Complete 5 sets continuously (1,200 m) as fast as you can.',
      'Same surface, footwear and warm-up each time you test.',
    ],
    recording: 'Enter total time as minutes:seconds, e.g. 5:12.',
    equipment: 'Cones, stopwatch, measuring tape',
    caution: 'Maximal effort. Only test when fresh and free of pain.',
    decimals: 0,
  },
  {
    id: 'time-trial-2km',
    name: '2 km Time Trial',
    shortName: '2 km TT',
    category: 'aerobic',
    unit: 'time',
    better: 'lower',
    purpose: 'A simple continuous running assessment of aerobic capacity that you can repeat on a track or measured loop.',
    protocol: [
      'Use a 400 m track (5 laps) or an accurately measured flat route.',
      'Run 2 km as fast as you can at an even pace.',
      'Repeat on the same course and in similar weather when you retest.',
    ],
    recording: 'Enter total time as minutes:seconds, e.g. 7:45.',
    equipment: 'Track or measured route, stopwatch',
    decimals: 0,
  },
  {
    id: 'sprint-10m',
    name: '10 m Sprint',
    shortName: '10 m',
    category: 'speed',
    unit: 'seconds',
    better: 'lower',
    purpose: 'Measures acceleration — winning the first few steps to the ball or into space.',
    protocol: [
      'Complete a full warm-up including build-up runs.',
      'Start still from a split stance, front foot on the line.',
      '3 trials with at least 2–3 minutes recovery. Record the best.',
    ],
    recording:
      'Enter the best time in seconds, e.g. 1.82. Timing gates are most reliable; hand timing is less precise, so compare like with like.',
    equipment: 'Cones, timing gates or a partner with a stopwatch',
    caution: 'Stop if you feel any tightness — do not chase a time.',
    decimals: 2,
  },
  {
    id: 'sprint-20m',
    name: '20 m Sprint',
    shortName: '20 m',
    category: 'speed',
    unit: 'seconds',
    better: 'lower',
    purpose: 'Combines acceleration with the transition towards higher running speed.',
    protocol: [
      'Same set-up and start as the 10 m sprint.',
      '3 trials with full recovery. Record the best.',
    ],
    recording: 'Enter the best time in seconds, e.g. 3.10. Use the same timing method each time.',
    equipment: 'Cones, timing gates or stopwatch',
    decimals: 2,
  },
  {
    id: 'rsa-6x30',
    name: 'Repeat Sprint: 6 × 30 m',
    shortName: 'RSA 6×30',
    category: 'repeat-effort',
    unit: 'seconds',
    better: 'lower',
    purpose: 'Looks at how well you repeat high-speed efforts with short recovery — a common demand in Gaelic games.',
    protocol: [
      'Six maximal 30 m sprints, one starting every 25 seconds.',
      'Jog or walk back to the start between sprints.',
      'Add up all six times.',
    ],
    recording: 'Enter the total of all six sprint times in seconds, e.g. 27.40.',
    equipment: 'Cones, stopwatch, a partner',
    caution: 'Highly demanding. Only attempt after several weeks of sprint exposure.',
    decimals: 2,
  },
  {
    id: 'broad-jump',
    name: 'Standing Broad Jump',
    shortName: 'Broad jump',
    category: 'power',
    unit: 'cm',
    better: 'higher',
    purpose: 'A simple field measure of lower-body power.',
    protocol: [
      'Toes behind the line, two-footed take-off.',
      'Jump as far as possible and stick the landing.',
      'Measure from the line to the back of the nearest heel. Best of 3.',
    ],
    recording: 'Enter the best distance in centimetres, e.g. 245.',
    equipment: 'Measuring tape',
    decimals: 0,
  },
  {
    id: 'trap-bar-3rm',
    name: 'Trap-Bar Deadlift (3RM)',
    shortName: 'Trap-bar 3RM',
    category: 'strength',
    unit: 'kg',
    better: 'higher',
    purpose: 'Tracks lower-body strength. Only test with good technique and a coach or experienced partner present.',
    protocol: [
      'Warm up with progressively heavier sets of 5, 3 and 2 reps.',
      'Work up to the heaviest load you can lift for 3 clean reps, leaving no technical breakdown.',
      'Novices: record a solid set of 3 at about 8/10 effort instead of a true maximum.',
    ],
    recording: 'Enter the load in kg for the best set of 3.',
    equipment: 'Trap bar, plates',
    caution: 'Stop the test if technique breaks down. Do not test through pain.',
    decimals: 1,
  },
  {
    id: 'back-squat-3rm',
    name: 'Back Squat (3RM)',
    shortName: 'Squat 3RM',
    category: 'strength',
    unit: 'kg',
    better: 'higher',
    purpose: 'Tracks lower-body strength for players who squat regularly with sound technique.',
    protocol: [
      'Use safety pins or spotters at all times.',
      'Work up gradually to the heaviest 3 reps to a consistent depth.',
      'Novices: record a set of 3 at about 8/10 effort instead.',
    ],
    recording: 'Enter the load in kg for the best set of 3.',
    equipment: 'Barbell, rack with safeties',
    caution: 'Never test without safeties or a spotter.',
    decimals: 1,
  },
  {
    id: 'front-squat-3rm',
    name: 'Front Squat (3RM)',
    shortName: 'Front squat 3RM',
    category: 'strength',
    unit: 'kg',
    better: 'higher',
    purpose: 'Tracks lower-body strength (or use your squat of choice — record which).',
    protocol: ['Use safety pins or spotters.', 'Work up gradually to the heaviest 3 clean reps to a consistent depth.'],
    recording: 'Enter the load in kg for the best set of 3.',
    equipment: 'Barbell, rack with safeties',
    caution: 'Never test without safeties or a spotter.',
    decimals: 1,
  },
  {
    id: 'weighted-chin-up-3rm',
    name: 'Weighted Chin-Up (3RM)',
    shortName: 'Chin-up 3RM',
    category: 'strength',
    unit: 'kg',
    better: 'higher',
    purpose: 'Tracks upper-body pulling strength. Record the ADDED weight only.',
    protocol: ['Dead hang start, chin clearly over the bar, no kipping.', 'Add weight with a belt until 3 clean reps is your limit.'],
    recording: 'Enter the added load in kg for the best set of 3.',
    equipment: 'Pull-up bar, dip belt',
    decimals: 1,
  },
  {
    id: 'bench-3rm',
    name: 'Bench Press (3RM)',
    shortName: 'Bench 3RM',
    category: 'strength',
    unit: 'kg',
    better: 'higher',
    purpose: 'Tracks upper-body pressing strength.',
    protocol: ['Always use a spotter.', 'Work up to the heaviest 3 clean reps with the bar touching the chest.'],
    recording: 'Enter the load in kg for the best set of 3.',
    equipment: 'Barbell, bench, spotter',
    decimals: 1,
  },
  {
    id: 'chin-up-max',
    name: 'Max Chin-Ups',
    shortName: 'Chin-ups',
    category: 'strength',
    unit: 'reps',
    better: 'higher',
    purpose: 'Tracks upper-body pulling strength relative to body mass.',
    protocol: ['Start from a dead hang, palms facing you.', 'Chin clearly over the bar each rep; no kipping.', 'One set to technical failure.'],
    recording: 'Enter the number of full reps.',
    equipment: 'Pull-up bar',
    decimals: 0,
  },
];

export const TESTS_BY_ID: Record<string, FitnessTest> = Object.fromEntries(TESTS.map((t) => [t.id, t]));

export function formatTestValue(test: FitnessTest, value: number): string {
  switch (test.unit) {
    case 'time': {
      const m = Math.floor(value / 60);
      const s = Math.round(value % 60);
      return `${m}:${String(s).padStart(2, '0')}`;
    }
    case 'seconds':
      return `${value.toFixed(test.decimals)} s`;
    case 'kg':
      return `${Number.isInteger(value) ? value : value.toFixed(1)} kg`;
    case 'cm':
      return `${Math.round(value)} cm`;
    case 'reps':
      return `${Math.round(value)} reps`;
  }
}

/** Positive = improvement, negative = decline, in the test's natural unit. */
export function improvement(test: FitnessTest, previous: number, latest: number): number {
  return test.better === 'lower' ? previous - latest : latest - previous;
}

export function formatChange(test: FitnessTest, previous: number, latest: number): string {
  const diff = latest - previous;
  const abs = Math.abs(diff);
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  switch (test.unit) {
    case 'time':
      return `${sign}${Math.floor(abs / 60) > 0 ? `${Math.floor(abs / 60)}:${String(Math.round(abs % 60)).padStart(2, '0')}` : `${Math.round(abs)} s`}`;
    case 'seconds':
      return `${sign}${abs.toFixed(test.decimals)} s`;
    case 'kg':
      return `${sign}${Number.isInteger(abs) ? abs : abs.toFixed(1)} kg`;
    case 'cm':
      return `${sign}${Math.round(abs)} cm`;
    case 'reps':
      return `${sign}${Math.round(abs)} reps`;
  }
}
