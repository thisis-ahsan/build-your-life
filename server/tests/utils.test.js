import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLocalParts,
  localDateKey,
  shiftDateKey,
  weekStartKey,
  isWithinDailyEditWindow,
  localWallTimeToUtc
} from '../src/utils/timezone.js';
import { calculateGoalXp, XP_LIMITS } from '../src/utils/xp.js';
import { computeStreakState } from '../src/utils/streak.js';

test('timezone date keys follow user local timezone across day boundaries', () => {
  const instant = new Date('2026-03-10T03:30:00Z');
  assert.equal(localDateKey(instant, 'UTC'), '2026-03-10');
  assert.equal(localDateKey(instant, 'America/New_York'), '2026-03-09');
  assert.equal(localDateKey(instant, 'Asia/Tokyo'), '2026-03-10');
  assert.equal(getLocalParts(instant, 'Asia/Tokyo').hour, 12);
});

test('daily edit window is 10 PM to 5 AM in user local time', () => {
  const zones = ['UTC', 'America/New_York', 'Asia/Tokyo', 'Asia/Kolkata', 'Europe/Berlin'];
  for (const zone of zones) {
    assert.equal(isWithinDailyEditWindow(localWallTimeToUtc(2026, 6, 15, 21, zone, 59), zone), false);
    assert.equal(isWithinDailyEditWindow(localWallTimeToUtc(2026, 6, 15, 22, zone), zone), true);
    assert.equal(isWithinDailyEditWindow(localWallTimeToUtc(2026, 6, 15, 2, zone), zone), true);
    assert.equal(isWithinDailyEditWindow(localWallTimeToUtc(2026, 6, 15, 5, zone), zone), false);
  }
});

test('weekStartKey returns Monday of local week and date shift handles month/year rollover', () => {
  assert.equal(weekStartKey('2026-12-25'), '2026-12-21');
  assert.equal(weekStartKey('2026-12-21'), '2026-12-21');
  assert.equal(weekStartKey('2026-12-20'), '2026-12-14');
  assert.equal(shiftDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDateKey('2024-03-01', -1), '2024-02-29');
});

test('XP is derived from difficulty and effort and respects caps', () => {
  assert.equal(calculateGoalXp({ type: 'daily', difficulty: 'easy', estimatedMinutes: 0 }), 10);
  assert.equal(calculateGoalXp({ type: 'daily', difficulty: 'hard', estimatedMinutes: 120 }), 50);
  assert.equal(calculateGoalXp({ type: 'weekly', difficulty: 'hard', estimatedMinutes: 600 }), 200);
  assert.ok(calculateGoalXp({ type: 'daily', difficulty: 'medium', estimatedMinutes: 60 }) >
    calculateGoalXp({ type: 'daily', difficulty: 'medium', estimatedMinutes: 10 }));
  for (const difficulty of ['easy', 'medium', 'hard']) {
    assert.ok(calculateGoalXp({ type: 'daily', difficulty, estimatedMinutes: 1440 }) <= XP_LIMITS.daily);
    assert.ok(calculateGoalXp({ type: 'weekly', difficulty, estimatedMinutes: 1440 }) <= XP_LIMITS.weekly);
  }
});

test('streak awards one freeze every 7 consecutive active days without upper limit', () => {
  const days = Array.from({ length: 28 }, (_, i) => shiftDateKey('2026-01-01', i));
  const result = computeStreakState(days, '2026-01-28');
  assert.equal(result.currentStreak, 28);
  assert.equal(result.longestStreak, 28);
  assert.equal(result.freezeBalance, 4);
  assert.equal(result.totalActiveDays, 28);
});

test('freeze protects one missed day; consecutive misses break after freezes run out', () => {
  const active = [
    ...Array.from({ length: 7 }, (_, i) => shiftDateKey('2026-01-01', i)),
    '2026-01-09',
    '2026-01-10',
    '2026-01-11'
  ];
  const result = computeStreakState(active, '2026-01-11');
  assert.equal(result.currentStreak, 10);
  assert.equal(result.freezeBalance, 0);
  assert.deepEqual(result.protectedDates, ['2026-01-08']);

  const withTwoMisses = computeStreakState(
    [...Array.from({ length: 7 }, (_, i) => shiftDateKey('2026-01-01', i)), '2026-01-10'],
    '2026-01-10'
  );
  assert.equal(withTwoMisses.currentStreak, 1);
  assert.equal(withTwoMisses.longestStreak, 7);
  assert.equal(withTwoMisses.freezeBalance, 0);
  assert.deepEqual(withTwoMisses.protectedDates, ['2026-01-08']);
});

test('streak reflects missed days up to today even after last completion', () => {
  const active = Array.from({ length: 7 }, (_, i) => shiftDateKey('2026-01-01', i));
  const result = computeStreakState(active, '2026-01-10');
  assert.equal(result.currentStreak, 0);
  assert.equal(result.longestStreak, 7);
  assert.equal(result.freezeBalance, 0);
  assert.deepEqual(result.protectedDates, ['2026-01-08']);
});

test('empty history produces zeroed streak state', () => {
  assert.deepEqual(computeStreakState([], '2026-01-10'), {
    currentStreak: 0,
    longestStreak: 0,
    freezeBalance: 0,
    totalActiveDays: 0,
    lastActiveDate: null,
    events: [],
    protectedDates: []
  });
});
