/**
 * SAMPLE DATA — clearly labelled demonstration figures for previewing charts.
 * These are invented for illustration, are never saved as the player's
 * records, and are always shown with a "Demo" label in the app.
 */
import type { TestResult } from '@/types';

const demo = (testId: string, date: string, value: number): TestResult => ({
  id: `demo-${testId}-${date}`,
  testId,
  date,
  value,
  notes: 'Sample data',
  createdAt: `${date}T09:00:00.000Z`,
});

export const DEMO_TEST_RESULTS: TestResult[] = [
  demo('time-trial-1200', '2026-01-05', 292),
  demo('time-trial-1200', '2026-03-02', 284),
  demo('time-trial-1200', '2026-03-26', 276),
  demo('sprint-10m', '2026-01-05', 1.86),
  demo('sprint-10m', '2026-03-24', 1.81),
  demo('sprint-20m', '2026-01-05', 3.18),
  demo('sprint-20m', '2026-03-24', 3.11),
  demo('broad-jump', '2026-01-05', 238),
  demo('broad-jump', '2026-03-24', 247),
  demo('trap-bar-3rm', '2026-01-21', 120),
  demo('trap-bar-3rm', '2026-03-25', 137.5),
];

/** Sample weekly adherence/load for the chart preview (weeks 1–12). */
export const DEMO_WEEKLY = [
  { week: 1, planned: 4, completed: 4, load: 1180 },
  { week: 2, planned: 4, completed: 4, load: 1320 },
  { week: 3, planned: 4, completed: 3, load: 1290 },
  { week: 4, planned: 4, completed: 4, load: 860 },
  { week: 5, planned: 4, completed: 4, load: 1410 },
  { week: 6, planned: 4, completed: 4, load: 1500 },
  { week: 7, planned: 4, completed: 3, load: 1380 },
  { week: 8, planned: 4, completed: 4, load: 940 },
  { week: 9, planned: 4, completed: 4, load: 1450 },
  { week: 10, planned: 4, completed: 4, load: 1530 },
  { week: 11, planned: 4, completed: 4, load: 1240 },
  { week: 12, planned: 4, completed: 4, load: 900 },
];
