import { shiftDateKey } from './timezone.js';

export const STREAK_MILESTONE_DAYS = 7;
const MAX_ITERATION_DAYS = 3660;

export function computeStreakState(activeDateKeys, todayKey) {
  const unique = [...new Set(activeDateKeys)].filter(Boolean).sort();
  if (unique.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      freezeBalance: 0,
      totalActiveDays: 0,
      lastActiveDate: null,
      events: [],
      protectedDates: []
    };
  }

  const activeSet = new Set(unique);
  let cursor = unique[0];
  let currentStreak = 0;
  let longestStreak = 0;
  let freezeBalance = 0;
  let totalActiveDays = 0;
  const events = [];
  const protectedDates = [];
  let lastActiveDate = null;

  let guard = 0;
  while (cursor <= todayKey && guard < MAX_ITERATION_DAYS) {
    guard += 1;
    if (activeSet.has(cursor)) {
      currentStreak += 1;
      totalActiveDays += 1;
      lastActiveDate = cursor;
      longestStreak = Math.max(longestStreak, currentStreak);
      if (currentStreak % STREAK_MILESTONE_DAYS === 0) {
        freezeBalance += 1;
        events.push({ type: 'earn_freeze', dateKey: cursor, milestone: currentStreak, source: 'weekly_milestone' });
      }
    } else if (currentStreak > 0 && freezeBalance > 0) {
      freezeBalance -= 1;
      protectedDates.push(cursor);
      events.push({ type: 'consume_freeze', dateKey: cursor, consumedForDate: cursor, source: 'automatic' });
    } else {
      currentStreak = 0;
    }
    cursor = shiftDateKey(cursor, 1);
  }

  return {
    currentStreak,
    longestStreak,
    freezeBalance,
    totalActiveDays,
    lastActiveDate,
    events,
    protectedDates
  };
}
