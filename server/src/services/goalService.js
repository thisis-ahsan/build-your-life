import { Goal } from '../models/Goal.js';
import { Membership } from '../models/Membership.js';
import { DailyCompletion } from '../models/DailyCompletion.js';
import { WeeklyCompletion } from '../models/WeeklyCompletion.js';
import { XpTransaction } from '../models/XpTransaction.js';
import { assertMembership } from './roomService.js';
import { recomputeStreak } from './streakService.js';
import { syncAchievements } from './achievementService.js';
import { getTotalXp } from './xpService.js';
import { badRequest, notFound } from '../utils/errors.js';
import { getEditWindowInfo, localDateKey, weekStartKey } from '../utils/timezone.js';
import { calculateGoalXp } from '../utils/xp.js';
import { withUserLock } from '../utils/lock.js';

const MAX_ACTIVE = { daily: 15, weekly: 10 };
const SETUP_GRACE_MS = 4 * 60 * 60 * 1000;

function periodKeyFor(type, user, now) {
  const dateKey = localDateKey(now, user.timezone);
  return type === 'daily' ? dateKey : weekStartKey(dateKey);
}

function dailyEditWindow(user, room, membership, now) {
  const base = getEditWindowInfo(now, user.timezone);
  if (room.type === 'social') {
    if (!membership.dailySetupStartedAt) {
      return {
        canEdit: true,
        localTime: base.localTime,
        timezone: base.timezone,
        nextChangeAt: null,
        setupGraceEndsAt: null,
        message: 'New room setup window — add your first daily goal to start the 4-hour editing period'
      };
    }
    const graceEnd = new Date(new Date(membership.dailySetupStartedAt).getTime() + SETUP_GRACE_MS);
    if (now < graceEnd) {
      return {
        canEdit: true,
        localTime: base.localTime,
        timezone: base.timezone,
        nextChangeAt: graceEnd.toISOString(),
        setupGraceEndsAt: graceEnd.toISOString(),
        message: 'New room setup window — daily goals can be edited freely for 4 hours'
      };
    }
  }
  return base;
}

function assertDailyEditAllowed(user, room, membership, now) {
  const window = dailyEditWindow(user, room, membership, now);
  if (!window.canEdit) {
    throw badRequest('Daily goals can only be created or edited between 10 PM and 5 AM local time', {
      code: 'EDIT_WINDOW_CLOSED',
      nextChangeAt: window.nextChangeAt,
      localTime: window.localTime,
      timezone: window.timezone
    });
  }
  return window;
}

export async function listGoals(user, roomId, type, now = new Date()) {
  const { room, membership } = await assertMembership(user._id, roomId);
  const goals = await Goal.find({ userId: user._id, roomId, type, isActive: true })
    .sort({ createdAt: 1 }).lean();
  const periodKey = periodKeyFor(type, user, now);
  const CompletionModel = type === 'daily' ? DailyCompletion : WeeklyCompletion;
  const periodField = type === 'daily' ? 'dateKey' : 'weekKey';

  const completions = await CompletionModel.find({
    userId: user._id,
    roomId,
    [periodField]: periodKey
  }).select('goalId xpAwarded').lean();
  const completedMap = new Map(completions.map((c) => [String(c.goalId), c.xpAwarded]));

  const items = goals.map((goal) => ({
    id: goal._id,
    type: goal.type,
    title: goal.title,
    difficulty: goal.difficulty,
    estimatedMinutes: goal.estimatedMinutes,
    xp: goal.xp,
    isCompleted: completedMap.has(String(goal._id)),
    xpAwarded: completedMap.get(String(goal._id)) || 0,
    createdAt: goal.createdAt
  }));

  const completedCount = items.filter((g) => g.isCompleted).length;
  const totalXp = items.reduce((sum, g) => sum + g.xp, 0);
  const earnedXp = items.reduce((sum, g) => sum + (g.isCompleted ? g.xpAwarded : 0), 0);

  return {
    type,
    periodKey,
    editWindow: type === 'daily' ? dailyEditWindow(user, room, membership, now) : null,
    goals: items,
    stats: {
      total: items.length,
      completed: completedCount,
      percent: items.length ? Math.round((completedCount / items.length) * 100) : 0,
      totalXp,
      earnedXp
    }
  };
}

export async function createGoal(user, roomId, payload, { bypassEditWindow = false, now = new Date() } = {}) {
  const { room, membership } = await assertMembership(user._id, roomId);
  if (payload.type === 'daily' && !bypassEditWindow) assertDailyEditAllowed(user, room, membership, now);

  const activeCount = await Goal.countDocuments({ userId: user._id, roomId, type: payload.type, isActive: true });
  if (activeCount >= MAX_ACTIVE[payload.type]) {
    throw badRequest(`Maximum ${MAX_ACTIVE[payload.type]} active ${payload.type} goals per room`);
  }

  const xp = calculateGoalXp(payload);
  const goal = await Goal.create({
    userId: user._id,
    roomId,
    type: payload.type,
    title: payload.title,
    difficulty: payload.difficulty,
    estimatedMinutes: payload.estimatedMinutes,
    xp
  });
  if (payload.type === 'daily' && room.type === 'social' && !membership.dailySetupStartedAt) {
    await Membership.updateOne(
      { _id: membership._id, dailySetupStartedAt: null },
      { $set: { dailySetupStartedAt: now } }
    );
  }
  return formatGoal(goal, false);
}

export async function createBulkDailyGoals(user, roomId, goals, now = new Date()) {
  await assertMembership(user._id, roomId);
  const activeCount = await Goal.countDocuments({ userId: user._id, roomId, type: 'daily', isActive: true });
  if (activeCount + goals.length > MAX_ACTIVE.daily) {
    throw badRequest(`Maximum ${MAX_ACTIVE.daily} active daily goals per room`);
  }
  const uniqueTitles = new Set(goals.map((g) => g.title.toLowerCase()));
  if (uniqueTitles.size !== goals.length) throw badRequest('Duplicate daily goal titles are not allowed');

  const docs = goals.map((g) => ({
    userId: user._id,
    roomId,
    type: 'daily',
    title: g.title,
    difficulty: g.difficulty,
    estimatedMinutes: g.estimatedMinutes,
    xp: calculateGoalXp({ type: 'daily', ...g })
  }));
  const created = await Goal.insertMany(docs, { ordered: true });
  return created.map((g) => formatGoal(g, false));
}

export async function updateGoal(user, roomId, goalId, updates, now = new Date()) {
  const { room, membership } = await assertMembership(user._id, roomId);
  const goal = await Goal.findOne({ _id: goalId, userId: user._id, roomId, isActive: true });
  if (!goal) throw notFound('Goal not found');
  if (goal.type === 'daily') assertDailyEditAllowed(user, room, membership, now);

  Object.assign(goal, updates);
  goal.xp = calculateGoalXp({ type: goal.type, difficulty: goal.difficulty, estimatedMinutes: goal.estimatedMinutes });
  await goal.save();
  return formatGoal(goal, false);
}

export async function archiveGoal(user, roomId, goalId, now = new Date()) {
  const { room, membership } = await assertMembership(user._id, roomId);
  const goal = await Goal.findOne({ _id: goalId, userId: user._id, roomId, isActive: true });
  if (!goal) throw notFound('Goal not found');
  if (goal.type === 'daily') assertDailyEditAllowed(user, room, membership, now);

  goal.isActive = false;
  goal.archivedAt = now;
  await goal.save();
  return { archived: true, id: goalId };
}

export async function toggleCompletion(user, roomId, goalId, completed, now = new Date()) {
  await assertMembership(user._id, roomId);
  const goal = await Goal.findOne({ _id: goalId, userId: user._id, roomId, isActive: true }).lean();
  if (!goal) throw notFound('Goal not found');

  const periodKey = periodKeyFor(goal.type, user, now);
  const CompletionModel = goal.type === 'daily' ? DailyCompletion : WeeklyCompletion;
  const periodField = goal.type === 'daily' ? 'dateKey' : 'weekKey';

  await withUserLock(user._id, async () => {
    if (completed) {
      const existing = await CompletionModel.findOne({ userId: user._id, roomId, goalId, [periodField]: periodKey });
      if (existing) return;
      await CompletionModel.create({
        userId: user._id,
        roomId,
        goalId,
        [periodField]: periodKey,
        xpAwarded: goal.xp
      });
      await XpTransaction.create({
        userId: user._id,
        roomId,
        goalId,
        source: goal.type,
        periodKey,
        xp: goal.xp
      });
    } else {
      await CompletionModel.deleteOne({ userId: user._id, roomId, goalId, [periodField]: periodKey });
      await XpTransaction.deleteOne({ userId: user._id, roomId, goalId, source: goal.type, periodKey });
    }
  });

  const streak = goal.type === 'daily' ? await recomputeStreak(user._id, user.timezone, now) : null;
  const achievementState = await syncAchievements(user._id, { now });
  const roomTotalXp = await getTotalXp(user._id, roomId);
  return {
    goalId,
    isCompleted: completed,
    xp: goal.xp,
    streak,
    totalXp: achievementState.totalXp,
    roomTotalXp,
    achievements: achievementState.achievements,
    unlockedAchievements: achievementState.newlyUnlocked
  };
}

export function formatGoal(goal, isCompleted = false) {
  return {
    id: goal._id,
    type: goal.type,
    title: goal.title,
    difficulty: goal.difficulty,
    estimatedMinutes: goal.estimatedMinutes,
    xp: goal.xp,
    isCompleted
  };
}

export { assertDailyEditAllowed };
