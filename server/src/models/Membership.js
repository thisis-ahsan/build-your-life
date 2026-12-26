import mongoose from 'mongoose';

const { Schema } = mongoose;

const membershipSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  role: { type: String, enum: ['owner', 'member'], default: 'member' },
  dailySetupStartedAt: { type: Date, default: null }
}, { timestamps: true });

membershipSchema.index({ userId: 1, roomId: 1 }, { unique: true });
membershipSchema.index({ roomId: 1 });
membershipSchema.virtual('room', { ref: 'Room', localField: 'roomId', foreignField: '_id', justOne: true });
membershipSchema.virtual('user', { ref: 'User', localField: 'userId', foreignField: '_id', justOne: true });

export const Membership = mongoose.model('Membership', membershipSchema);
