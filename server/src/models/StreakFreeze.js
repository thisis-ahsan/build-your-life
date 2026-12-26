import mongoose from 'mongoose';

const { Schema } = mongoose;

const streakFreezeSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['earn', 'consume'], required: true },
  dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  source: { type: String, enum: ['weekly_milestone', 'automatic'], required: true },
  milestone: { type: Number, default: null }
}, { timestamps: true });

streakFreezeSchema.index({ userId: 1, type: 1, dateKey: 1 }, { unique: true });
streakFreezeSchema.index({ userId: 1, createdAt: -1 });

export const StreakFreeze = mongoose.model('StreakFreeze', streakFreezeSchema);
