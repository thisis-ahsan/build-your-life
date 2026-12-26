import mongoose from 'mongoose';

const { Schema } = mongoose;

const achievementUnlockSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  achievementId: { type: String, required: true },
  xpReward: { type: Number, required: true, min: 0 },
  unlockedAt: { type: Date, default: Date.now }
}, { timestamps: true });

achievementUnlockSchema.index({ userId: 1, achievementId: 1 }, { unique: true });
achievementUnlockSchema.index({ userId: 1, unlockedAt: -1 });

export const AchievementUnlock = mongoose.model('AchievementUnlock', achievementUnlockSchema);
