import mongoose from 'mongoose';
import { DIFFICULTIES, GOAL_TYPES, calculateGoalXp } from '../utils/xp.js';

const { Schema } = mongoose;

const goalSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  type: { type: String, enum: GOAL_TYPES, required: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  difficulty: { type: String, enum: DIFFICULTIES, required: true },
  estimatedMinutes: { type: Number, required: true, min: 0, max: 1440 },
  xp: { type: Number, required: true, min: 1 },
  isActive: { type: Boolean, default: true },
  archivedAt: { type: Date, default: null }
}, { timestamps: true });

goalSchema.index({ userId: 1, roomId: 1, type: 1, isActive: 1 });
goalSchema.index(
  { userId: 1, roomId: 1, type: 1, title: 1 },
  { unique: true, partialFilterExpression: { isActive: true }, collation: { locale: 'en', strength: 2 } }
);

goalSchema.pre('validate', function setComputedXp() {
  if (this.difficulty && Number.isFinite(this.estimatedMinutes) && this.type) {
    this.xp = calculateGoalXp({
      type: this.type,
      difficulty: this.difficulty,
      estimatedMinutes: this.estimatedMinutes
    });
  }
});

export const Goal = mongoose.model('Goal', goalSchema);
