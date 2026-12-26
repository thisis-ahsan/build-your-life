import mongoose from 'mongoose';

const { Schema } = mongoose;

const dailyCompletionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  goalId: { type: Schema.Types.ObjectId, ref: 'Goal', required: true },
  dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  xpAwarded: { type: Number, required: true, min: 0 }
}, { timestamps: true });

dailyCompletionSchema.index({ userId: 1, roomId: 1, goalId: 1, dateKey: 1 }, { unique: true });
dailyCompletionSchema.index({ userId: 1, dateKey: 1 });
dailyCompletionSchema.index({ roomId: 1, dateKey: 1, userId: 1 });

export const DailyCompletion = mongoose.model('DailyCompletion', dailyCompletionSchema);
