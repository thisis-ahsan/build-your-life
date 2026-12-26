import mongoose from 'mongoose';

const { Schema } = mongoose;

const invitationSchema = new Schema({
  roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  code: { type: String, required: true, unique: true, trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  maxUses: { type: Number, default: 20, min: 1, max: 100 },
  uses: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, required: true },
  revoked: { type: Boolean, default: false }
}, { timestamps: true });

invitationSchema.index({ roomId: 1, createdAt: -1 });
invitationSchema.virtual('room', { ref: 'Room', localField: 'roomId', foreignField: '_id', justOne: true });

export const Invitation = mongoose.model('Invitation', invitationSchema);
