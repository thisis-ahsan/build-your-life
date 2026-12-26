import mongoose from 'mongoose';

const { Schema } = mongoose;

const roomSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  description: { type: String, default: '', trim: true, maxlength: 240 },
  type: { type: String, enum: ['personal', 'social'], default: 'social' },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  settings: {
    maxMembers: { type: Number, default: 25, min: 2, max: 100 },
    inviteExpiryDays: { type: Number, default: 7, min: 1, max: 30 }
  }
}, { timestamps: true });

roomSchema.index({ ownerId: 1 });

export const Room = mongoose.model('Room', roomSchema);
