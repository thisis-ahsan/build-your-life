import mongoose from 'mongoose';

const { Schema } = mongoose;

const weeklyCompletionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  goalId: { type: Schema.Types.ObjectId, ref: 'Goal', required: true },
  weekKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  xpAwarded: { type: Number, required: true, min: 0 }
}, { timestamps: true });

weeklyCompletionSchema.index({ userId: 1, roomId: 1, goalId: 1, weekKey: 1 }, { unique: true });
weeklyCompletionSchema.index({ userId: 1, weekKey: 1 });
weeklyCompletionSchema.index({ roomId: 1, weekKey: 1, userId: 1 });

export const WeeklyCompletion = mongoose.model('WeeklyCompletion', weeklyCompletionSchema);
