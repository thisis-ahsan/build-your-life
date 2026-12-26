import { badRequest } from './errors.js';

export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const GOAL_TYPES = ['daily', 'weekly'];

const DAILY_BASE = { easy: 10, medium: 20, hard: 35 };
const WEEKLY_BASE = { easy: 40, medium: 80, hard: 130 };

export const XP_LIMITS = { daily: 50, weekly: 200 };

export function calculateGoalXp({ type, difficulty, estimatedMinutes }) {
  if (!GOAL_TYPES.includes(type)) throw badRequest('Invalid goal type');
  if (!DIFFICULTIES.includes(difficulty)) throw badRequest('Invalid difficulty');
  if (!Number.isFinite(estimatedMinutes) || estimatedMinutes < 0) {
    throw badRequest('Invalid estimated minutes');
  }

  if (type === 'daily') {
    const bonus = Math.min(15, Math.floor(estimatedMinutes / 15) * 3);
    return Math.min(XP_LIMITS.daily, DAILY_BASE[difficulty] + bonus);
  }
  const bonus = Math.min(70, Math.floor(estimatedMinutes / 60) * 10);
  return Math.min(XP_LIMITS.weekly, WEEKLY_BASE[difficulty] + bonus);
}
