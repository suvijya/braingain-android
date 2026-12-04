import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addManualEntry, decodeBackupData, decodeData, encodeBackupData, getProgress, initialData, localDateKey, localDay,
  manualTotals, MINUTE_MS, periodStart, settleSession,
} from '../src/model/focus.ts';

const on = (day, hours = 12, minutes = 0) => new Date(2026, 11, day, hours, minutes).getTime();

function withSession(startedAt, minutes, id = 'one') {
  return {
    ...initialData,
    activeSession: { id, startedAt, endsAt: startedAt + minutes * MINUTE_MS, packages: [], protected: false },
  };
}

test('timer cancellation has no reward and completion credits the original deadline once', () => {
  const pending = withSession(on(2), 25);
  const cancelled = settleSession(pending, 'one', on(2, 12, 24));
  assert.equal(cancelled.activeSession, null);
  assert.deepEqual(cancelled.completed, []);

  const finished = settleSession(pending, 'one', on(3));
  assert.equal(finished.activeSession, null);
  assert.deepEqual(finished.completed, [{ id: 'one', startedAt: on(2), endedAt: on(2, 12, 25) }]);
  assert.strictEqual(settleSession(finished, 'one', on(3)), finished);
  assert.strictEqual(settleSession(pending, 'another', on(3)), pending);
});

test('timer and progress survive storage round trips without accepting an unknown schema', () => {
  const pending = withSession(on(2), 25);
  assert.deepEqual(decodeData(JSON.stringify(pending)), pending);
  assert.deepEqual(decodeData(null), initialData);
  assert.throws(() => decodeData('{'));
  assert.throws(() => decodeData(JSON.stringify({ ...pending, version: 2 })));
  assert.throws(() => decodeData(JSON.stringify({ ...pending, durationMinutes: -1 })));
});

test('a reinstall backup restores progress, manual logs and settings without relaunching a session', () => {
  const previouslyFinished = settleSession(withSession(on(1), 25), 'one', on(2)).completed;
  const data = {
    ...withSession(on(2), 25, 'two'),
    dailyGoalMinutes: 45,
    selectedPackages: ['com.instagram.android'],
    completed: previouslyFinished,
    manual: addManualEntry([], 'reels', 7, on(2)),
  };
  assert.deepEqual(decodeBackupData(encodeBackupData(data)), { ...data, activeSession: null });
  assert.equal(decodeBackupData(JSON.stringify(data)).activeSession, null);
  assert.throws(() => decodeBackupData('{'));
  assert.throws(() => decodeBackupData(JSON.stringify({ ...data, version: 999 })));
});

test('completed focus drives XP, level, badges, and local streak with a one-day grace period', () => {
  const records = [1, 2, 3].map((day) => ({ id: String(day), startedAt: on(day), endedAt: on(day, 12, 25) }));
  const result = getProgress(records, on(4));
  assert.equal(result.focusMinutesTotal, 75);
  assert.equal(result.focusMinutesToday, 0);
  assert.equal(result.totalXp, 150);
  assert.equal(result.level, 2);
  assert.equal(result.levelXp, 50);
  assert.equal(result.streakDays, 3);
  assert.deepEqual(result.badges.filter(({ earned }) => earned).map(({ id }) => id), ['first', 'hour', 'streak']);
  assert.equal(getProgress(records, on(5)).streakDays, 0);
  assert.equal(getProgress(records, on(5)).badges.find(({ id }) => id === 'streak').earned, true);
});

test('midnight completion rolls into the new day, and week starts six calendar days back', () => {
  const pending = withSession(on(1, 23, 55), 10);
  const result = getProgress(settleSession(pending, 'one', on(2)).completed, on(2));
  assert.equal(result.focusMinutesToday, 10);
  assert.equal(result.days.at(-1).date, '2026-12-02');
  assert.equal(result.days.at(-2).minutes, 0);
  assert.equal(periodStart(on(7), 'week'), on(1, 0));
  assert.equal(localDateKey(localDay(on(1), -1)), '2026-11-30');
});

test('manual logs stay separated by source and count only dates within the selected period', () => {
  let entries = addManualEntry([], 'reels', 9, on(1));
  entries = addManualEntry(entries, 'shorts', 2, on(2));
  entries = addManualEntry(entries, 'shorts', 3, on(2));
  assert.strictEqual(addManualEntry(entries, 'shorts', 1000, on(2)), entries);
  assert.deepEqual(manualTotals(entries, on(2), 'today'), [{ kind: 'reels', count: 0 }, { kind: 'shorts', count: 5 }]);
  assert.deepEqual(manualTotals(entries, on(2), 'week'), [{ kind: 'reels', count: 9 }, { kind: 'shorts', count: 5 }]);
});
