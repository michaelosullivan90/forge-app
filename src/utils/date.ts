/**
 * Date helpers. FORGE works with local calendar dates as "YYYY-MM-DD"
 * strings so records are stable across time zones and easy to store.
 */
import type { Weekday } from '@/types';

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Whole days from a to b (b - a). Uses noon to avoid daylight-saving drift. */
export function daysBetween(a: string, b: string): number {
  const da = parseISODate(a);
  const db = parseISODate(b);
  da.setHours(12);
  db.setHours(12);
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

/** Monday = 0 … Sunday = 6 */
export function weekdayOf(iso: string): Weekday {
  const js = parseISODate(iso).getDay(); // Sunday = 0
  return ((js + 6) % 7) as Weekday;
}

export function mondayOf(iso: string): string {
  return addDays(iso, -weekdayOf(iso));
}

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAY_LONG = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatShortDate(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatLongDate(iso: string): string {
  const d = parseISODate(iso);
  return `${WEEKDAY_LONG[weekdayOf(iso)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Programme position for a given date. Week can be < 1 (not started) or > 12 (finished). */
export function programmePosition(startDate: string, iso: string): { week: number; weekday: Weekday } {
  const diff = daysBetween(startDate, iso);
  return { week: Math.floor(diff / 7) + 1, weekday: weekdayOf(iso) };
}

export function dateForSession(startDate: string, week: number, weekday: Weekday): string {
  return addDays(startDate, (week - 1) * 7 + weekday);
}

/** "m:ss" for timers and test results. */
export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** Parses "4:52", "4.52" (as m.ss is ambiguous we only accept colon) or plain seconds "292". */
export function parseDuration(input: string): number | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const match = /^(\d{1,3}):([0-5]\d)(\.\d+)?$/.exec(trimmed);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]) + (match[3] ? Number(match[3]) : 0);
}
