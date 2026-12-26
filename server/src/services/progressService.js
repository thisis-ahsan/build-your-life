import { Membership } from '../models/Membership.js';
import { Goal } from '../models/Goal.js';
import { DailyCompletion } from '../models/DailyCompletion.js';
import { WeeklyCompletion } from '../models/WeeklyCompletion.js';
import { XpTransaction } from '../models/XpTransaction.js';
import { StreakState } from '../models/StreakState.js';
import { assertMembership } from './roomService.js';
import { getStreakState } from './streakService.js';
import { getTotalXp } from './xpService.js';
import { getAchievementOverview } from './achievementService.js';
import { localDateKey, weekStartKey } from '../utils/timezone.js';
import { toObjectId } from '../utils/ids.js';

function avatarColor(seed) {
  const palette = ['blue', 'purple', 'emerald', 'pink', 'amber', 'cyan', 'indigo', 'rose'];
  let hash = 0;
  for (const ch of String(seed)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length];
}

async function buildRoomStats(roomId, now) {
  const roomObjectId = toObjectId(roomId);
  const memberships = await Membership.find({ roomId: roomObjectId }).populate('user').lean();
  const users = memberships.filter((m) => m.user).map((m) => ({ ...m.user, role: m.role }));
  const userIds = users.map((u) => u._id);
  const dateKeys = users.map((u) => localDateKey(now, u.timezone || 'UTC'));
  const weekKeys = users.map((u) => weekStartKey(localDateKey(now, u.timezone || 'UTC')));
  const dateKeySet = [...new Set(dateKeys)];
  const weekKeySet = [...new Set(weekKeys)];

  const [goalCounts, dailyCompletions, weeklyCompletions, roomXp, todayXp, streaks] = await Promise.all([
    Goal.aggregate([
      { $match: { roomId: roomObjectId, userId: { $in: userIds }, isActive: true } },
      { $group: { _id: { userId: '$userId', type: '$type' }, count: { $sum: 1 } } }
    ]),
    DailyCompletion.aggregate([
      { $match: { roomId: roomObjectId, userId: { $in: userIds }, dateKey: { $in: dateKeySet } } },
      { $group: { _id: { userId: '$userId', dateKey: '$dateKey' }, count: { $sum: 1 } } }
    ]),
    WeeklyCompletion.aggregate([
      { $match: { roomId: roomObjectId, userId: { $in: userIds }, weekKey: { $in: weekKeySet } } },
      { $group: { _id: { userId: '$userId', weekKey: '$weekKey' }, count: { $sum: 1 } } }
    ]),
    XpTransaction.aggregate([
      { $match: { roomId: roomObjectId, userId: { $in: userIds } } },
      { $group: { _id: '$userId', xp: { $sum: '$xp' } } }
    ]),
    XpTransaction.aggregate([
      { $match: { roomId: roomObjectId, userId: { $in: userIds }, source: 'daily', periodKey: { $in: dateKeySet } } },
      { $group: { _id: '$userId', xp: { $sum: '$xp' } } }
    ]),
    StreakState.find({ userId: { $in: userIds } }).lean()
  ]);

  const goalMap = Object.fromEntries(goalCounts.map((g) => [`${g._id.userId}:${g._id.type}`, g.count]));
  const dailyMap = Object.fromEntries(dailyCompletions.map((c) => [`${c._id.userId}:${c._id.dateKey}`, c.count]));
  const weeklyMap = Object.fromEntries(weeklyCompletions.map((c) => [`${c._id.userId}:${c._id.weekKey}`, c.count]));
  const xpMap = Object.fromEntries(roomXp.map((x) => [String(x._id), x.xp]));
  const todayXpMap = Object.fromEntries(todayXp.map((x) => [String(x._id), x.xp]));
  const streakMap = Object.fromEntries(streaks.map((s) => [String(s.userId), s]));

  const members = users.map((user, index) => {
    const uid = String(user._id);
    const dk = dateKeys[index];
    const wk = weekKeys[index];
    const streak = streakMap[uid] || { currentStreak: 0, longestStreak: 0, freezeBalance: 0, totalActiveDays: 0 };
    const dailyTotal = goalMap[`${uid}:daily`] || 0;
    const dailyCompleted = dailyMap[`${uid}:${dk}`] || 0;
    const weeklyTotal = goalMap[`${uid}:weekly`] || 0;
    const weeklyCompleted = weeklyMap[`${uid}:${wk}`] || 0;
    return {
      userId: uid,
      fullName: user.fullName || 'Member',
      gender: user.gender || '',
      avatarColor: avatarColor(user._id),
      role: user.role,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      freezeBalance: streak.freezeBalance,
      totalActiveDays: streak.totalActiveDays,
      todayCompleted: dailyCompleted,
      dailyTotal,
      todayPercent: dailyTotal ? Math.round((dailyCompleted / dailyTotal) * 100) : 0,
      weeklyCompleted,
      weeklyTotal,
      roomXp: xpMap[uid] || 0,
      todayXp: todayXpMap[uid] || 0,
      localDate: dk,
      localWeekStart: wk
    };
  });

  return { users, members };
}

export async function getRoomDashboard(user, roomId, now = new Date()) {
  const { room } = await assertMembership(user._id, roomId);
  const { members } = await buildRoomStats(roomId, now);
  const sorted = [...members].sort((a, b) => b.roomXp - a.roomXp || b.currentStreak - a.currentStreak);
  const me = members.find((m) => m.userId === String(user._id));
  const totalXp = await getTotalXp(user._id);

  return {
    room: {
      id: room._id,
      name: room.name,
      description: room.description,
      type: room.type,
      ownerId: room.ownerId,
      memberCount: members.length
    },
    me: { ...me, totalXp },
    members: sorted,
    updatedAt: now.toISOString()
  };
}

export async function getRoomLeaderboard(user, roomId, now = new Date()) {
  const { room } = await assertMembership(user._id, roomId);
  const { members } = await buildRoomStats(roomId, now);
  const sorted = [...members].sort((a, b) => b.roomXp - a.roomXp || b.currentStreak - a.currentStreak || b.todayCompleted - a.todayCompleted);
  return {
    room: { id: room._id, name: room.name, type: room.type },
    leaderboard: sorted.map((m, index) => ({
      rank: index + 1,
      userId: m.userId,
      fullName: m.fullName,
      avatarColor: m.avatarColor,
      role: m.role,
      roomXp: m.roomXp,
      todayXp: m.todayXp,
      currentStreak: m.currentStreak,
      longestStreak: m.longestStreak,
      freezeBalance: m.freezeBalance,
      todayCompleted: m.todayCompleted,
      dailyTotal: m.dailyTotal,
      todayPercent: m.todayPercent
    }))
  };
}

export async function getMyOverview(user, now = new Date()) {
  const [streak, achievementState] = await Promise.all([
    getStreakState(user, now),
    getAchievementOverview(user._id, now)
  ]);
  return {
    totalXp: achievementState.totalXp,
    streak,
    achievements: achievementState.achievements
  };
}
