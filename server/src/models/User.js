import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  fullName: { type: String, default: '', trim: true, maxlength: 80 },
  gender: {
    type: String,
    enum: ['male', 'female', 'non-binary', 'prefer-not-to-say', ''],
    default: ''
  },
  dateOfBirth: { type: Date, default: null },
  ambition: { type: String, default: '', trim: true, maxlength: 200 },
  timezone: { type: String, default: 'UTC' },
  onboarding: {
    profileCompleted: { type: Boolean, default: false },
    walkthroughCompleted: { type: Boolean, default: false },
    completed: { type: Boolean, default: false }
  }
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);
