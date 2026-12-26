import { AchievementUnlock } from '../models/AchievementUnlock.js';
import { XpTransaction } from '../models/XpTransaction.js';
import { DailyCompletion } from '../models/DailyCompletion.js';
import { WeeklyCompletion } from '../models/WeeklyCompletion.js';
import { StreakFreeze } from '../models/StreakFreeze.js';
import { StreakState } from '../models/StreakState.js';
import { ACHIEVEMENT_DEFINITIONS, isAchievementEarned } from '../utils/achievements.js';
import { withUserLock } from '../utils/lock.js';
import { toObjectId } from '../utils/ids.js';

async function getAchievementStats(userId) {
  const uid = toObjectId(userId);
  const [goalXpAgg, rewardAgg, dailyCount, weeklyCount, freezeEarnCount, streakState, unlocks] = await Promise.all([
    XpTransaction.aggregate([{ $match: { userId: uid, source: { $in: ['daily', 'weekly'] } } }, { $group: { _id: null, total: { $sum: '$xp' } } }]),
    AchievementUnlock.aggregate([{ $match: { userId: uid } }, { $group: { _id: null, total: { $sum: '$xpReward' } } }]),
    DailyCompletion.countDocuments({ userId: uid }),
    WeeklyCompletion.countDocuments({ userId: uid }),
    StreakFreeze.countDocuments({ userId: uid, type: 'earn' }),
    StreakState.findOne({ userId: uid }).lean(),
    AchievementUnlock.find({ userId: uid }).lean()
  ]);

  const baseXp = goalXpAgg[0]?.total || 0;
  const rewardXp = rewardAgg[0]?.total || 0;
  return {
    totalXp: baseXp + rewardXp,
    baseXp,
    rewardXp,
    totalCompletions: dailyCount + weeklyCount,
    freezesEarned: freezeEarnCount,
    longestStreak: streakState?.longestStreak || 0,
    currentStreak: streakState?.currentStreak || 0,
    unlocks
  };
}

export async function syncAchievements(userId, { now = new Date() } = {}) {
  return withUserLock(`ach:${userId}`, async () => {
    const stats = await getAchievementStats(userId);
    const unlockedIds = new Set(stats.unlocks.map((u) => u.achievementId));
    const newlyUnlocked = [];

    for (const def of ACHIEVEMENT_DEFINITIONS) {
      if (unlockedIds.has(def.id)) continue;
      if (!isAchievementEarned(def, stats)) continue;
      try {
        const unlock = await AchievementUnlock.create({
          userId,
          achievementId: def.id,
          xpReward: def.xpReward,
          unlockedAt: now
        });
        unlockedIds.add(def.id);
        stats.totalXp += def.xpReward;
        stats.rewardXp += def.xpReward;
        newlyUnlocked.push({
          id: def.id,
          label: def.label,
          description: def.description,
          xpReward: def.xpReward,
          unlocked: true,
          unlockedAt: unlock.unlockedAt
        });
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }

    const achievements = ACHIEVEMENT_DEFINITIONS.map((def) => {
      const unlock = stats.unlocks.find((u) => u.achievementId === def.id)
        || newlyUnlocked.find((u) => u.id === def.id);
      return {
        id: def.id,
        label: def.label,
        description: def.description,
        xpReward: def.xpReward,
        unlocked: unlockedIds.has(def.id),
        unlockedAt: unlock?.unlockedAt || null
      };
    });

    return { achievements, newlyUnlocked, totalXp: stats.totalXp };
  });
}

export async function getAchievementOverview(userId, now = new Date()) {
  return syncAchievements(userId, { now });
}
