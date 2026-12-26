import { badRequest } from './errors.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatterCache = new Map();

export function isValidTimezone(timezone) {
  if (typeof timezone !== 'string' || !timezone.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

function getFormatter(timezone) {
  if (!isValidTimezone(timezone)) {
    throw badRequest('Invalid IANA timezone');
  }
  if (!formatterCache.has(timezone)) {
    formatterCache.set(timezone, new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short'
    }));
  }
  return formatterCache.get(timezone);
}

export function getLocalParts(date = new Date(), timezone = 'UTC') {
  const parts = getFormatter(timezone).formatToParts(new Date(date));
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    second: Number(map.second),
    weekday: WEEKDAYS.indexOf(map.weekday),
    dateKey: `${map.year}-${map.month}-${map.day}`
  };
}

export function localDateKey(date = new Date(), timezone = 'UTC') {
  return getLocalParts(date, timezone).dateKey;
}

export function isValidDateKey(dateKey) {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function shiftDateKey(dateKey, days) {
  if (!isValidDateKey(dateKey)) throw badRequest('Invalid date key');
  const [y, m, d] = dateKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + days));
  return shifted.toISOString().slice(0, 10);
}

export function weekStartKey(dateKey) {
  const { weekday } = getLocalParts(new Date(`${dateKey}T12:00:00Z`), 'UTC');
  return shiftDateKey(dateKey, -((weekday + 6) % 7));
}

export function isWithinDailyEditWindow(date = new Date(), timezone = 'UTC') {
  const { hour } = getLocalParts(date, timezone);
  return hour >= 22 || hour < 5;
}

export function localWallTimeToUtc(year, month, day, hour, timezone, minute = 0) {
  const target = Date.UTC(year, month - 1, day, hour, minute, 0);
  let guess = target;
  for (let i = 0; i < 4; i += 1) {
    const p = getLocalParts(new Date(guess), timezone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const delta = target - asUtc;
    if (delta === 0) break;
    guess += delta;
  }
  return new Date(guess);
}

export function getEditWindowInfo(date = new Date(), timezone = 'UTC') {
  const local = getLocalParts(date, timezone);
  const canEdit = local.hour >= 22 || local.hour < 5;
  let nextChangeAt;
  if (canEdit && local.hour < 5) {
    nextChangeAt = localWallTimeToUtc(local.year, local.month, local.day, 5, timezone);
  } else if (canEdit) {
    nextChangeAt = localWallTimeToUtc(local.year, local.month, local.day, 22, timezone);
    if (nextChangeAt <= date) {
      nextChangeAt = localWallTimeToUtc(...toYmd(shiftDateKey(local.dateKey, 1)), 5, timezone);
    }
  } else {
    nextChangeAt = localWallTimeToUtc(...toYmd(shiftDateKey(local.dateKey, 1)), 5, timezone);
  }
  return {
    canEdit,
    localTime: `${String(local.hour).padStart(2, '0')}:${String(local.minute).padStart(2, '0')}`,
    timezone,
    nextChangeAt: nextChangeAt.toISOString(),
    message: canEdit
      ? 'Daily goals edit window is open (10 PM – 5 AM local time)'
      : 'Daily goals can only be edited between 10 PM and 5 AM local time'
  };
}

function toYmd(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return [y, m, d];
}

export function getEditWindowForDateKey(dateKey, timezone) {
  const [year, month, day] = toYmd(dateKey);
  return isWithinDailyEditWindow(localWallTimeToUtc(year, month, day, 12, timezone), timezone);
}
