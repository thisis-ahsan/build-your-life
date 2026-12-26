import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { profileSchema, bulkGoalsSchema } from '../utils/schemas.js';
import { serializeUser } from '../services/authService.js';
import { createBulkDailyGoals } from '../services/goalService.js';
import { getMyOverview } from '../services/progressService.js';
import { getStreakHistory } from '../services/streakService.js';
import { getXpHistory, getTotalXp } from '../services/xpService.js';
import { Membership } from '../models/Membership.js';
import { Goal } from '../models/Goal.js';
import { badRequest } from '../utils/errors.js';

const router = Router();
router.use(authenticate);

router.put('/me/profile', validate(profileSchema), async (req, res, next) => {
  try {
    const { fullName, gender, dateOfBirth, ambition, timezone } = req.body;
    req.user.fullName = fullName;
    req.user.gender = gender;
    req.user.dateOfBirth = new Date(dateOfBirth);
    req.user.ambition = ambition;
    if (timezone) req.user.timezone = timezone;
    req.user.onboarding.profileCompleted = true;
    await req.user.save();
    res.json({ user: serializeUser(req.user) });
  } catch (error) { next(error); }
});

router.patch('/me/timezone', async (req, res, next) => {
  try {
    const { timezone } = req.body;
    if (!timezone) throw badRequest('Timezone is required');
    try { new Intl.DateTimeFormat('en-US', { timeZone: timezone }); }
    catch { throw badRequest('Invalid IANA timezone'); }
    req.user.timezone = timezone;
    await req.user.save();
    res.json({ timezone: req.user.timezone });
  } catch (error) { next(error); }
});

router.get('/me/personal-room', async (req, res, next) => {
  try {
    const membership = await Membership.findOne({ userId: req.user._id }).populate('room').lean();
    const personal = (await Membership.find({ userId: req.user._id }).populate('room').lean())
      .map((m) => m.room).find((r) => r?.type === 'personal');
    res.json({ roomId: personal?._id || membership?.room?._id || null });
  } catch (error) { next(error); }
});

router.post('/me/onboarding/daily-goals', validate(bulkGoalsSchema), async (req, res, next) => {
  try {
    if (req.user.onboarding.completed) {
      throw badRequest('Onboarding is complete; use the room goals endpoint', { code: 'ONBOARDING_COMPLETE' });
    }
    const personal = (await Membership.find({ userId: req.user._id }).populate('room').lean()).map((m) => m.room).find((r) => r?.type === 'personal');
    if (!personal) throw badRequest('Personal space not found');
    const goals = await createBulkDailyGoals(req.user, personal._id, req.body.goals);
    res.status(201).json({ goals });
  } catch (error) { next(error); }
});

router.post('/me/onboarding/complete', async (req, res, next) => {
  try {
    if (!req.user.onboarding.profileCompleted) {
      throw badRequest('Complete your profile before finishing onboarding');
    }
    const personal = (await Membership.find({ userId: req.user._id }).populate('room').lean())
      .map((m) => m.room).find((r) => r?.type === 'personal');
    const goalCount = personal
      ? await Goal.countDocuments({ userId: req.user._id, roomId: personal._id, type: 'daily', isActive: true })
      : 0;
    if (goalCount < 1) throw badRequest('Define at least one daily goal before finishing onboarding');
    req.user.onboarding.walkthroughCompleted = true;
    req.user.onboarding.completed = true;
    await req.user.save();
    res.json({ user: serializeUser(req.user) });
  } catch (error) { next(error); }
});

router.get('/me/overview', async (req, res, next) => {
  try {
    res.json(await getMyOverview(req.user));
  } catch (error) { next(error); }
});

router.get('/me/streak-history', async (req, res, next) => {
  try {
    res.json({ history: await getStreakHistory(req.user._id) });
  } catch (error) { next(error); }
});

router.get('/me/xp-history', async (req, res, next) => {
  try {
    const [history, totalXp] = await Promise.all([
      getXpHistory(req.user._id, { roomId: req.query.roomId || null }),
      getTotalXp(req.user._id, req.query.roomId || null)
    ]);
    res.json({ totalXp, history });
  } catch (error) { next(error); }
});

export default router;
