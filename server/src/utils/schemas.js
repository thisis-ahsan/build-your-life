import { z } from 'zod';
import { DIFFICULTIES, GOAL_TYPES } from './xp.js';

export const emailSchema = z.string().trim().toLowerCase().email('Invalid email address').max(254);
export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(128);
export const timezoneSchema = z.string().refine((tz) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, 'Invalid IANA timezone');
export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date');
export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  timezone: timezoneSchema.default('UTC')
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required')
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(80),
  gender: z.enum(['male', 'female', 'non-binary', 'prefer-not-to-say']),
  dateOfBirth: z.string().refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v) <= new Date(), 'Invalid date of birth'),
  ambition: z.string().trim().min(1, 'Select or enter your ambition').max(200),
  timezone: timezoneSchema.optional()
});

export const goalSchema = z.object({
  type: z.enum(GOAL_TYPES),
  title: z.string().trim().min(2, 'Goal must be at least 2 characters').max(120),
  difficulty: z.enum(DIFFICULTIES).default('medium'),
  estimatedMinutes: z.coerce.number().int().min(0).max(1440).default(30)
});

export const goalUpdateSchema = goalSchema.partial().pick({ title: true, difficulty: true, estimatedMinutes: true });

export const bulkGoalsSchema = z.object({
  goals: z.array(goalSchema.pick({ title: true, difficulty: true, estimatedMinutes: true }))
    .min(1, 'Add at least one daily goal')
    .max(15, 'Maximum 15 daily goals')
});

export const roomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(60),
  description: z.string().trim().max(240).default('')
});

export const roomUpdateSchema = roomSchema.partial()
  .refine((data) => Object.keys(data).length > 0, 'Provide a room name or description');

export const deleteRoomSchema = z.object({
  confirmName: z.string().min(1, 'Type the room name to confirm deletion')
});

export const joinRoomSchema = z.object({
  code: z.string().trim().min(6).max(64)
});

export const invitationSchema = z.object({
  maxUses: z.coerce.number().int().min(1).max(100).default(20),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7)
});

export const toggleCompletionSchema = z.object({
  completed: z.boolean()
});

export const walkthroughSchema = z.object({
  completed: z.literal(true)
});
