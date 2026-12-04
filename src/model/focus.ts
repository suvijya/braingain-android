import type { FocusSession, InsightsPeriod, ManualShortFormRow, ProgressSnapshot, ShortFormKind } from './contracts';

export const MINUTE_MS = 60_000;
export const DEFAULT_DURATION = 25;
export const MAX_TIMER_MINUTES = 180;
export const MAX_MANUAL_ENTRY = 999;
export const DEFAULT_DAILY_GOAL = 50;
const XP_PER_MINUTE = 2;
const XP_PER_LEVEL = 100;

export interface CompletedSession {
  id: string;
  startedAt: number;
  endedAt: number;
}

export interface ManualEntry {
  date: string;
  kind: ShortFormKind;
  count: number;
}

export interface AppData {
  version: 1;
  durationMinutes: number;
  dailyGoalMinutes: number;
  selectedPackages: string[];
  activeSession: FocusSession | null;
  completed: CompletedSession[];
  manual: ManualEntry[];
}

export const initialData: AppData = {
  version: 1,
  durationMinutes: DEFAULT_DURATION,
  dailyGoalMinutes: DEFAULT_DAILY_GOAL,
  selectedPackages: [],
  activeSession: null,
  completed: [],
  manual: [],
};

export function isIntegerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function packageList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 200 && value.every((entry) => (
    typeof entry === 'string' && /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(entry)
  ));
}

function hasTiming(id: unknown, start: unknown, end: unknown): boolean {
  return typeof id === 'string' && id.length > 0 && id.length <= 100 &&
    isIntegerIn(start, 1, 8_640_000_000_000_000) && isIntegerIn(end, start + MINUTE_MS, start + MAX_TIMER_MINUTES * MINUTE_MS);
}

function isSession(value: unknown): value is FocusSession {
  return isObject(value) && hasTiming(value.id, value.startedAt, value.endsAt) &&
    packageList(value.packages) && typeof value.protected === 'boolean' &&
    (value.protected ? value.packages.length > 0 : value.packages.length === 0);
}

function isCompleted(value: unknown): value is CompletedSession {
  return isObject(value) && hasTiming(value.id, value.startedAt, value.endedAt);
}

function isManual(value: unknown): value is ManualEntry {
  return isObject(value) && typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
    (value.kind === 'reels' || value.kind === 'shorts') && isIntegerIn(value.count, 1, Number.MAX_SAFE_INTEGER);
}

export function decodeData(raw: string | null): AppData {
  if (raw === null) return initialData;
  const value: unknown = JSON.parse(raw);

  if (!isObject(value) || value.version !== 1 ||
    !isIntegerIn(value.durationMinutes, 1, MAX_TIMER_MINUTES) ||
    !isIntegerIn(value.dailyGoalMinutes, 1, 1440) || !packageList(value.selectedPackages) ||
    (value.activeSession !== null && !isSession(value.activeSession)) ||
    !Array.isArray(value.completed) || !value.completed.every(isCompleted) ||
    !Array.isArray(value.manual) || !value.manual.every(isManual)) {
    throw new Error('BrainGain data could not be read.');
  }

  return {
    version: 1,
    durationMinutes: value.durationMinutes,
    dailyGoalMinutes: value.dailyGoalMinutes,
    selectedPackages: [...new Set(value.selectedPackages)],
    activeSession: value.activeSession,
    completed: [...new Map((value.completed as CompletedSession[]).map((record) => [record.id, record])).values()],
    manual: value.manual,
  };
}

export function encodeBackupData(data: AppData): string {
  return JSON.stringify({ ...data, activeSession: null });
}

export function decodeBackupData(raw: string): AppData {
  return { ...decodeData(raw), activeSession: null };
}

export function localDay(timestamp: number, offset = 0): Date {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
}

export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function periodStart(now: number, period: InsightsPeriod): number {
  return localDay(now, period === 'week' ? -6 : 0).getTime();
}

export function settleSession(data: AppData, sessionId: string, now: number): AppData {
  const session = data.activeSession;
  if (!session || session.id !== sessionId) return data;
  if (now < session.endsAt || data.completed.some((record) => record.id === sessionId)) {
    return { ...data, activeSession: null };
  }

  return {
    ...data,
    activeSession: null,
    completed: [...data.completed, { id: session.id, startedAt: session.startedAt, endedAt: session.endsAt }],
  };
}

export function addManualEntry(entries: ManualEntry[], kind: ShortFormKind, count: number, now: number): ManualEntry[] {
  if (!isIntegerIn(count, 1, MAX_MANUAL_ENTRY)) return entries;

  const date = localDateKey(localDay(now));
  const existing = entries.find((entry) => entry.date === date && entry.kind === kind);
  if (!existing) return [...entries, { date, kind, count }];

  return entries.map((entry) => entry === existing
    ? { ...entry, count: Math.min(Number.MAX_SAFE_INTEGER, entry.count + count) }
    : entry);
}

export function manualTotals(entries: ManualEntry[], now: number, period: InsightsPeriod): ManualShortFormRow[] {
  const start = localDateKey(new Date(periodStart(now, period)));
  const end = localDateKey(localDay(now));
  const totals = { reels: 0, shorts: 0 };

  for (const { date, kind, count } of entries) {
    if (date >= start && date <= end) totals[kind] = Math.min(Number.MAX_SAFE_INTEGER, totals[kind] + count);
  }

  return (['reels', 'shorts'] as const).map((kind) => ({ kind, count: totals[kind] }));
}

export function getProgress(records: CompletedSession[], now: number): ProgressSnapshot {
  const minutesByDate = new Map<string, number>();
  let totalMinutes = 0;

  for (const { startedAt, endedAt } of records) {
    const minutes = Math.floor((endedAt - startedAt) / MINUTE_MS);
    const date = localDateKey(localDay(endedAt));
    minutesByDate.set(date, (minutesByDate.get(date) ?? 0) + minutes);
    totalMinutes += minutes;
  }

  const focusMinutesToday = minutesByDate.get(localDateKey(localDay(now))) ?? 0;
  let dayOffset = focusMinutesToday > 0 ? 0 : -1;
  let streakDays = 0;
  while (minutesByDate.has(localDateKey(localDay(now, dayOffset)))) {
    streakDays += 1;
    dayOffset -= 1;
  }

  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = localDay(now, index - 6);
    const date = localDateKey(day);
    return { date, label: weekday.format(day), minutes: minutesByDate.get(date) ?? 0, today: index === 6 };
  });
  const totalXp = totalMinutes * XP_PER_MINUTE;

  return {
    totalXp,
    level: 1 + Math.floor(totalXp / XP_PER_LEVEL),
    levelXp: totalXp % XP_PER_LEVEL,
    levelXpTarget: XP_PER_LEVEL,
    streakDays,
    focusMinutesToday,
    focusMinutesTotal: totalMinutes,
    completedSessions: records.length,
    badges: [
      { id: 'first', title: 'First rep', description: 'Finish your first focus session.', earned: records.length >= 1 },
      { id: 'hour', title: 'Deep work', description: 'Log an hour of completed focus.', earned: totalMinutes >= 60 },
      { id: 'sessions', title: 'In the zone', description: 'Finish five focus sessions.', earned: records.length >= 5 },
      { id: 'streak', title: 'Three-peat', description: 'Focus on three consecutive days.', earned: hasThreeDayRun(minutesByDate, records) },
    ],
    days,
  };
}

function hasThreeDayRun(minutesByDate: Map<string, number>, records: CompletedSession[]): boolean {
  return records.some(({ endedAt }) => (
    minutesByDate.has(localDateKey(localDay(endedAt, -1))) &&
    minutesByDate.has(localDateKey(localDay(endedAt, -2)))
  ));
}
