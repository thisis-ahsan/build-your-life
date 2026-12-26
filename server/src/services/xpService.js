import { XpTransaction } from '../models/XpTransaction.js';
import { AchievementUnlock } from '../models/AchievementUnlock.js';
import { toObjectId } from '../utils/ids.js';

export async function getTotalXp(userId, roomId = null) {
  const uid = toObjectId(userId);
  if (roomId) {
    const [result] = await XpTransaction.aggregate([
      { $match: { userId: uid, roomId: toObjectId(roomId) } },
      { $group: { _id: null, total: { $sum: '$xp' } } }
    ]);
    return result?.total || 0;
  }

  const [goalXp, rewardXp] = await Promise.all([
    XpTransaction.aggregate([
      { $match: { userId: uid, source: { $in: ['daily', 'weekly'] } } },
      { $group: { _id: null, total: { $sum: '$xp' } } }
    ]),
    AchievementUnlock.aggregate([
      { $match: { userId: uid } },
      { $group: { _id: null, total: { $sum: '$xpReward' } } }
    ])
  ]);
  return (goalXp[0]?.total || 0) + (rewardXp[0]?.total || 0);
}

export async function getXpByRoom(userId) {
  const rows = await XpTransaction.aggregate([
    { $match: { userId: toObjectId(userId) } },
    { $group: { _id: '$roomId', total: { $sum: '$xp' } } }
  ]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r.total]));
}

export async function getRoomXpTotals(roomId) {
  const rows = await XpTransaction.aggregate([
    { $match: { roomId } },
    { $group: { _id: '$userId', total: { $sum: '$xp' } } }
  ]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r.total]));
}

export async function getXpHistory(userId, { roomId = null, limit = 25 } = {}) {
  const match = roomId ? { userId, roomId } : { userId };
  return XpTransaction.find(match)
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('roomId goalId source periodKey xp createdAt')
    .lean();
}
