import mongoose from 'mongoose';

const { Schema } = mongoose;

const streakStateSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  currentStreak: { type: Number, default: 0, min: 0 },
  longestStreak: { type: Number, default: 0, min: 0 },
  freezeBalance: { type: Number, default: 0, min: 0 },
  totalActiveDays: { type: Number, default: 0, min: 0 },
  lastActiveDate: { type: String, default: null },
  lastComputedDate: { type: String, default: null }
}, { timestamps: true });

export const StreakState = mongoose.model('StreakState', streakStateSchema);
