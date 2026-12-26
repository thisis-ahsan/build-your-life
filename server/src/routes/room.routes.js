import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, optionalAuthenticate, requireOnboarding } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { roomSchema, roomUpdateSchema, deleteRoomSchema, joinRoomSchema, invitationSchema, objectIdSchema } from '../utils/schemas.js';
import {
  listUserRooms,
  createSocialRoom,
  updateRoom,
  deleteRoom,
  leaveRoom,
  getInvitationPreview,
  joinRoomByCode,
  assertMembership,
  createInvitation,
  listInvitations,
  revokeInvitation
} from '../services/roomService.js';
import { getRoomDashboard, getRoomLeaderboard } from '../services/progressService.js';
import { badRequest } from '../utils/errors.js';

const router = Router();
const inviteLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many invitation requests' } }
});

function assertObjectId(id, label = 'room') {
  if (!objectIdSchema.safeParse(id).success) throw badRequest(`Invalid ${label} identifier`);
}

router.get('/invitations/:code', optionalAuthenticate, async (req, res, next) => {
  try {
    res.json(await getInvitationPreview(req.params.code, req.user));
  } catch (error) { next(error); }
});

router.post('/invitations/:code/join', authenticate, requireOnboarding, validate(joinRoomSchema), async (req, res, next) => {
  try {
    const room = await joinRoomByCode(req.user, req.params.code);
    res.status(201).json({ room });
  } catch (error) { next(error); }
});

router.use(authenticate);

router.get('/rooms', requireOnboarding, async (req, res, next) => {
  try {
    res.json({ rooms: await listUserRooms(req.user) });
  } catch (error) { next(error); }
});

router.post('/rooms', requireOnboarding, validate(roomSchema), async (req, res, next) => {
  try {
    const room = await createSocialRoom(req.user, req.body);
    res.status(201).json({ room: {
      id: room._id, name: room.name, description: room.description, type: room.type
    } });
  } catch (error) { next(error); }
});

router.patch('/rooms/:roomId', requireOnboarding, validate(roomUpdateSchema), async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    res.json({ room: await updateRoom(req.user, req.params.roomId, req.body) });
  } catch (error) { next(error); }
});

router.delete('/rooms/:roomId', requireOnboarding, validate(deleteRoomSchema), async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    res.json(await deleteRoom(req.user, req.params.roomId, req.body.confirmName));
  } catch (error) { next(error); }
});

router.post('/rooms/:roomId/leave', requireOnboarding, async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    res.json(await leaveRoom(req.user, req.params.roomId));
  } catch (error) { next(error); }
});

router.get('/rooms/:roomId', requireOnboarding, async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    const { room, membership } = await assertMembership(req.user._id, req.params.roomId);
    res.json({
      room: {
        id: room._id,
        name: room.name,
        description: room.description,
        type: room.type,
        role: membership.role,
        ownerId: room.ownerId,
        settings: room.settings
      }
    });
  } catch (error) { next(error); }
});

router.get('/rooms/:roomId/dashboard', requireOnboarding, async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    res.json(await getRoomDashboard(req.user, req.params.roomId));
  } catch (error) { next(error); }
});

router.get('/rooms/:roomId/leaderboard', requireOnboarding, async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    res.json(await getRoomLeaderboard(req.user, req.params.roomId));
  } catch (error) { next(error); }
});

router.get('/rooms/:roomId/invitations', requireOnboarding, async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    res.json({ invitations: await listInvitations(req.user, req.params.roomId) });
  } catch (error) { next(error); }
});

router.post('/rooms/:roomId/invitations', requireOnboarding, inviteLimiter, validate(invitationSchema), async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId);
    const invitation = await createInvitation(req.user, req.params.roomId, req.body);
    res.status(201).json({ invitation: {
      id: invitation._id,
      code: invitation.code,
      maxUses: invitation.maxUses,
      uses: invitation.uses,
      expiresAt: invitation.expiresAt,
      urlPath: `/join/${invitation.code}`
    } });
  } catch (error) { next(error); }
});

router.delete('/rooms/:roomId/invitations/:invitationId', requireOnboarding, async (req, res, next) => {
  try {
    assertObjectId(req.params.roomId, 'room');
    assertObjectId(req.params.invitationId, 'invitation');
    res.json(await revokeInvitation(req.user, req.params.roomId, req.params.invitationId));
  } catch (error) { next(error); }
});

export default router;
