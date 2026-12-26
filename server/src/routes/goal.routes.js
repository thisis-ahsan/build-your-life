import { Router } from 'express';
import { authenticate, requireOnboarding } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { goalSchema, goalUpdateSchema, toggleCompletionSchema, objectIdSchema } from '../utils/schemas.js';
import {
  listGoals,
  createGoal,
  updateGoal,
  archiveGoal,
  toggleCompletion
} from '../services/goalService.js';
import { badRequest } from '../utils/errors.js';

const router = Router();
router.use(authenticate);

function assertObjectId(id) {
  if (!objectIdSchema.safeParse(id).success) throw badRequest('Invalid identifier');
}

router.get('/rooms/:roomId/goals', async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    const type = req.query.type;
    if (type !== 'daily' && type !== 'weekly') throw badRequest('Query parameter type must be daily or weekly');
    res.json(await listGoals(req.user, req.params.roomId, type));
  } catch (error) { next(error); }
});

router.post('/rooms/:roomId/goals', requireOnboarding, validate(goalSchema), async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    const goal = await createGoal(req.user, req.params.roomId, req.body);
    res.status(201).json({ goal });
  } catch (error) { next(error); }
});

router.patch('/rooms/:roomId/goals/:goalId', requireOnboarding, validate(goalUpdateSchema), async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    assertObjectId(req.params.goalId);
    const goal = await updateGoal(req.user, req.params.roomId, req.params.goalId, req.body);
    res.json({ goal });
  } catch (error) { next(error); }
});

router.delete('/rooms/:roomId/goals/:goalId', requireOnboarding, async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    assertObjectId(req.params.goalId);
    res.json(await archiveGoal(req.user, req.params.roomId, req.params.goalId));
  } catch (error) { next(error); }
});

router.put('/rooms/:roomId/goals/:goalId/completion', requireOnboarding, validate(toggleCompletionSchema), async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    assertObjectId(req.params.goalId);
    res.json(await toggleCompletion(req.user, req.params.roomId, req.params.goalId, req.body.completed));
  } catch (error) { next(error); }
});

export default router;
