import { DailyCompletion } from '../models/DailyCompletion.js';
import { StreakState } from '../models/StreakState.js';
import { StreakFreeze } from '../models/StreakFreeze.js';
import { computeStreakState } from '../utils/streak.js';
import { localDateKey } from '../utils/timezone.js';
import { withUserLock } from '../utils/lock.js';
import { toObjectId } from '../utils/ids.js';

export async function recomputeStreak(userId, timezone = 'UTC', now = new Date()) {
  return withUserLock(userId, async () => {
    const todayKey = localDateKey(now, timezone);
    const dates = await DailyCompletion.aggregate([
      { $match: { userId: toObjectId(userId) } },
      { $group: { _id: '$dateKey' } },
      { $sort: { _id: 1 } }
    ]);
    const computed = computeStreakState(dates.map((d) => d._id), todayKey);

    const desiredFreezes = computed.events.map((event) => ({
      userId,
      type: event.type === 'earn_freeze' ? 'earn' : 'consume',
      dateKey: event.dateKey,
      source: event.source,
      milestone: event.milestone ?? null
    }));
    const desiredKeys = new Set(desiredFreezes.map((e) => `${e.type}:${e.dateKey}`));
    const existing = await StreakFreeze.find({ userId }).lean();
    const stale = existing.filter((e) => !desiredKeys.has(`${e.type}:${e.dateKey}`));
    if (stale.length) {
      await StreakFreeze.deleteMany({
        userId,
        _id: { $in: stale.map((e) => e._id) }
      });
    }
    if (desiredFreezes.length) {
      await StreakFreeze.bulkWrite(desiredFreezes.map((entry) => ({
        updateOne: {
          filter: { userId, type: entry.type, dateKey: entry.dateKey },
          update: { $setOnInsert: entry },
          upsert: true
        }
      })), { ordered: false });
    }

    const state = await StreakState.findOneAndUpdate(
      { userId },
      {
        $set: {
          currentStreak: computed.currentStreak,
          longestStreak: computed.longestStreak,
          freezeBalance: computed.freezeBalance,
          totalActiveDays: computed.totalActiveDays,
          lastActiveDate: computed.lastActiveDate,
          lastComputedDate: todayKey
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return {
      currentStreak: state.currentStreak,
      longestStreak: state.longestStreak,
      freezeBalance: state.freezeBalance,
      totalActiveDays: state.totalActiveDays,
      lastActiveDate: state.lastActiveDate,
      protectedDates: computed.protectedDates
    };
  });
}

export async function getStreakState(user, now = new Date()) {
  const todayKey = localDateKey(now, user.timezone);
  const cached = await StreakState.findOne({ userId: user._id }).lean();
  if (cached && cached.lastComputedDate === todayKey) {
    const protectedDates = (await StreakFreeze.find({ userId: user._id, type: 'consume' })
      .sort({ dateKey: -1 }).limit(10).select('dateKey').lean()).map((f) => f.dateKey);
    return {
      currentStreak: cached.currentStreak,
      longestStreak: cached.longestStreak,
      freezeBalance: cached.freezeBalance,
      totalActiveDays: cached.totalActiveDays,
      lastActiveDate: cached.lastActiveDate,
      protectedDates
    };
  }
  return recomputeStreak(user._id, user.timezone, now);
}

export async function getStreakHistory(userId, limit = 30) {
  return StreakFreeze.find({ userId }).sort({ dateKey: -1 }).limit(limit).lean();
}
