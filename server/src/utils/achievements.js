export const ACHIEVEMENT_DEFINITIONS = [
  { id: 'first-step', label: 'First Step', description: 'Complete your first goal', xpReward: 10, kind: 'totalCompletions', threshold: 1 },
  { id: 'streak-maker', label: 'Streak Maker', description: 'Complete a 7-day streak', xpReward: 25, kind: 'longestStreak', threshold: 7 },
  { id: 'freeze-collector', label: 'Freeze Collector', description: 'Earn 2 streak freezes', xpReward: 50, kind: 'freezesEarned', threshold: 2 },
  { id: 'becoming-a-warrior', label: 'Becoming a Warrior', description: 'Earn 1,000 XP', xpReward: 100, kind: 'totalXp', threshold: 1000 },
  { id: 'noble-warrior', label: 'Noble Warrior', description: 'Complete a 30-day streak', xpReward: 200, kind: 'longestStreak', threshold: 30 },
  { id: 'xp-machine', label: 'XP Machine', description: 'Earn 10,000 XP', xpReward: 200, kind: 'totalXp', threshold: 10000 },
  { id: 'habit-builder', label: 'Habit Builder', description: 'Complete a 60-day streak', xpReward: 500, kind: 'longestStreak', threshold: 60 }
];

export function isAchievementEarned(definition, stats) {
  const value = stats[definition.kind] ?? 0;
  return value >= definition.threshold;
}
