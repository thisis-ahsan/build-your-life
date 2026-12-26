import mongoose from 'mongoose';

const { Schema } = mongoose;

const xpTransactionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  goalId: { type: Schema.Types.ObjectId, ref: 'Goal', required: true },
  source: { type: String, enum: ['daily', 'weekly'], required: true },
  periodKey: { type: String, required: true },
  xp: { type: Number, required: true, min: 1 }
}, { timestamps: true });

xpTransactionSchema.index({ userId: 1, roomId: 1, goalId: 1, periodKey: 1 }, { unique: true });
xpTransactionSchema.index({ roomId: 1, userId: 1 });
xpTransactionSchema.index({ userId: 1, createdAt: -1 });

export const XpTransaction = mongoose.model('XpTransaction', xpTransactionSchema);
