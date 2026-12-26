import crypto from 'node:crypto';
import { Room } from '../models/Room.js';
import { Membership } from '../models/Membership.js';
import { Invitation } from '../models/Invitation.js';
import { Goal } from '../models/Goal.js';
import { DailyCompletion } from '../models/DailyCompletion.js';
import { WeeklyCompletion } from '../models/WeeklyCompletion.js';
import { XpTransaction } from '../models/XpTransaction.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { localDateKey } from '../utils/timezone.js';

function generateCode(bytes = 9) {
  return crypto.randomBytes(bytes).toString('base64url');
}

async function createInvitationRecord(room, userId, maxUses, expiresInDays) {
  return Invitation.create({
    roomId: room._id,
    code: generateCode(),
    createdBy: userId,
    maxUses,
    expiresAt: new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
  });
}

export async function createPersonalRoom(user) {
  const room = await Room.create({
    name: 'My Space',
    description: 'Your private space for personal daily goals',
    type: 'personal',
    ownerId: user._id
  });
  await Membership.create({ userId: user._id, roomId: room._id, role: 'owner' });
  return room;
}

export async function createSocialRoom(user, { name, description }) {
  const room = await Room.create({
    name,
    description,
    type: 'social',
    ownerId: user._id
  });
  await Membership.create({ userId: user._id, roomId: room._id, role: 'owner' });
  await createInvitationRecord(room, user._id, room.settings.maxMembers - 1, room.settings.inviteExpiryDays);
  return room;
}

export async function updateRoom(user, roomId, updates) {
  const { membership } = await assertMembership(user._id, roomId);
  if (membership.role !== 'owner') throw forbidden('Only the room owner can edit this room');
  const updated = await Room.findByIdAndUpdate(roomId, { $set: updates }, { new: true, runValidators: true }).lean();
  return { id: updated._id, name: updated.name, description: updated.description, type: updated.type };
}

export async function deleteRoom(user, roomId, confirmName) {
  const { room, membership } = await assertMembership(user._id, roomId);
  if (room.type === 'personal') throw new AppError(400, 'Personal spaces cannot be deleted', 'PERSONAL_ROOM_PROTECTED');
  if (membership.role !== 'owner') throw forbidden('Only the room owner can delete this room');
  if (String(confirmName || '').trim().toLowerCase() !== String(room.name || '').trim().toLowerCase()) {
    throw new AppError(400, 'Type the exact room name to confirm deletion', 'CONFIRMATION_REQUIRED');
  }

  await Promise.all([
    Membership.deleteMany({ roomId }),
    Invitation.deleteMany({ roomId }),
    Goal.deleteMany({ roomId }),
    DailyCompletion.deleteMany({ roomId }),
    WeeklyCompletion.deleteMany({ roomId }),
    XpTransaction.deleteMany({ roomId })
  ]);
  await Room.deleteOne({ _id: roomId });
  return { deleted: true, id: roomId };
}

export async function leaveRoom(user, roomId) {
  const { room, membership } = await assertMembership(user._id, roomId);
  if (room.type === 'personal') throw new AppError(400, 'Personal spaces cannot be left', 'PERSONAL_ROOM_PROTECTED');
  if (membership.role === 'owner') throw new AppError(400, 'Room owners cannot leave their room; delete it instead', 'OWNER_CANNOT_LEAVE');

  await Promise.all([
    Membership.deleteOne({ _id: membership._id }),
    Goal.deleteMany({ userId: user._id, roomId }),
    DailyCompletion.deleteMany({ userId: user._id, roomId }),
    WeeklyCompletion.deleteMany({ userId: user._id, roomId }),
    XpTransaction.deleteMany({ userId: user._id, roomId })
  ]);
  return { left: true, id: roomId };
}

export async function assertMembership(userId, roomId) {
  const room = await Room.findById(roomId).lean();
  if (!room) throw notFound('Room not found');
  const membership = await Membership.findOne({ userId, roomId }).lean();
  if (!membership) throw forbidden('You are not a member of this room');
  return { room, membership };
}

export async function listUserRooms(user) {
  const now = new Date();
  const memberships = await Membership.find({ userId: user._id })
    .sort({ createdAt: 1 })
    .populate('room')
    .lean();
  const rooms = memberships.filter((m) => m.room).map((m) => m.room);
  const roomIds = rooms.map((r) => r._id);

  const [counts, todayCompletions, invitations] = await Promise.all([
    Membership.aggregate([
      { $match: { roomId: { $in: roomIds } } },
      { $group: { _id: '$roomId', count: { $sum: 1 } } }
    ]),
    DailyCompletion.aggregate([
      { $match: { userId: user._id, roomId: { $in: roomIds }, dateKey: localDateKey(now, user.timezone) } },
      { $group: { _id: '$roomId', count: { $sum: 1 } } }
    ]),
    Invitation.find({ roomId: { $in: roomIds }, revoked: false, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 })
      .select('roomId code').lean()
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  const completionMap = Object.fromEntries(todayCompletions.map((c) => [String(c._id), c.count]));
  const inviteMap = Object.fromEntries(invitations.map((i) => [String(i.roomId), i.code]));

  return rooms.map((room) => ({
    id: room._id,
    name: room.name,
    description: room.description,
    type: room.type,
    role: memberships.find((m) => String(m.roomId) === String(room._id))?.role || 'member',
    memberCount: countMap[String(room._id)] || 1,
    todayCompleted: completionMap[String(room._id)] || 0,
    inviteCode: inviteMap[String(room._id)] || undefined,
    createdAt: room.createdAt
  }));
}

export async function createInvitation(user, roomId, { maxUses, expiresInDays }) {
  const { room, membership } = await assertMembership(user._id, roomId);
  if (room.type !== 'social') throw badRequest('Personal spaces cannot be shared');
  if (membership.role !== 'owner') throw forbidden('Only the room owner can create invitations');

  const memberCount = await Membership.countDocuments({ roomId });
  if (memberCount >= room.settings.maxMembers) throw conflict('Room is full');

  return createInvitationRecord(
    room,
    user._id,
    Math.min(maxUses, room.settings.maxMembers - memberCount),
    Math.min(expiresInDays, room.settings.inviteExpiryDays)
  );
}

export async function listInvitations(user, roomId) {
  const { room, membership } = await assertMembership(user._id, roomId);
  if (room.type !== 'social') return [];
  const rows = await Invitation.find({ roomId, revoked: false, expiresAt: { $gt: new Date() } })
    .sort({ createdAt: -1 })
    .select('code maxUses uses expiresAt createdAt')
    .lean();
  return rows.map((row) => ({
    id: row._id,
    code: row.code,
    maxUses: row.maxUses,
    uses: row.uses,
    remainingUses: row.maxUses - row.uses,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    canRevoke: membership.role === 'owner',
    urlPath: `/join/${row.code}`
  }));
}

export async function revokeInvitation(user, roomId, invitationId) {
  const { membership } = await assertMembership(user._id, roomId);
  if (membership.role !== 'owner') throw forbidden('Only the room owner can revoke invitations');
  const result = await Invitation.findOneAndUpdate(
    { _id: invitationId, roomId, revoked: false },
    { $set: { revoked: true } },
    { new: true }
  );
  if (!result) throw notFound('Invitation not found');
  return { revoked: true };
}

export async function getInvitationPreview(code, user = null) {
  const invitation = await Invitation.findOne({ code, revoked: false, expiresAt: { $gt: new Date() } })
    .populate('room')
    .lean();
  if (!invitation || !invitation.room || invitation.room.type !== 'social') {
    throw notFound('Invitation is invalid or has expired');
  }
  const [memberCount, alreadyMember] = await Promise.all([
    Membership.countDocuments({ roomId: invitation.roomId }),
    user ? Membership.exists({ userId: user._id, roomId: invitation.roomId }) : null
  ]);
  return {
    room: {
      id: invitation.room._id,
      name: invitation.room.name,
      description: invitation.room.description,
      memberCount
    },
    remainingUses: invitation.maxUses - invitation.uses,
    expiresAt: invitation.expiresAt,
    alreadyMember: Boolean(alreadyMember)
  };
}

export async function joinRoomByCode(user, code) {
  const invitation = await Invitation.findOne({ code, revoked: false })
    .populate('room')
    .lean();
  if (!invitation || !invitation.room || invitation.room.type !== 'social') {
    throw notFound('Invitation is invalid or has expired');
  }
  if (invitation.expiresAt <= new Date()) throw badRequest('Invitation has expired');
  if (invitation.uses >= invitation.maxUses) throw badRequest('Invitation has reached its usage limit');
  if (await Membership.exists({ userId: user._id, roomId: invitation.roomId })) {
    throw conflict('You are already a member of this room', 'ALREADY_MEMBER');
  }

  const memberCount = await Membership.countDocuments({ roomId: invitation.roomId });
  if (memberCount >= invitation.room.settings.maxMembers) throw conflict('Room is full');

  const updated = await Invitation.findOneAndUpdate(
    { _id: invitation._id, revoked: false, expiresAt: { $gt: new Date() }, $expr: { $lt: ['$uses', '$maxUses'] } },
    { $inc: { uses: 1 } },
    { new: true }
  );
  if (!updated) throw badRequest('Invitation is no longer available');

  try {
    await Membership.create({ userId: user._id, roomId: invitation.roomId, role: 'member' });
  } catch (error) {
    if (error.code === 11000) throw conflict('You are already a member of this room', 'ALREADY_MEMBER');
    throw error;
  }

  return {
    id: invitation.room._id,
    name: invitation.room.name,
    description: invitation.room.description,
    type: invitation.room.type
  };
}
