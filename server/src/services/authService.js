import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { createPersonalRoom } from './roomService.js';
import { signToken } from '../middleware/auth.js';
import { conflict, unauthorized } from '../utils/errors.js';

export function serializeUser(user) {
  return {
    id: user._id,
    email: user.email,
    fullName: user.fullName || '',
    gender: user.gender || '',
    dateOfBirth: user.dateOfBirth || null,
    ambition: user.ambition || '',
    timezone: user.timezone || 'UTC',
    onboarding: {
      profileCompleted: Boolean(user.onboarding?.profileCompleted),
      walkthroughCompleted: Boolean(user.onboarding?.walkthroughCompleted),
      completed: Boolean(user.onboarding?.completed)
    },
    createdAt: user.createdAt
  };
}

export async function register({ email, password, timezone }) {
  const existing = await User.exists({ email });
  if (existing) throw conflict('An account with this email already exists', 'EMAIL_EXISTS');

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email, passwordHash, timezone });
  await createPersonalRoom(user);
  return { token: signToken(user), user: serializeUser(user) };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw unauthorized('Invalid email or password');
  }
  return { token: signToken(user), user: serializeUser(user) };
}
