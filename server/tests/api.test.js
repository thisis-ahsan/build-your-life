import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, clearDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { getLocalParts, shiftDateKey, localDateKey } from '../src/utils/timezone.js';
import { recomputeStreak } from '../src/services/streakService.js';
import { StreakFreeze } from '../src/models/StreakFreeze.js';
import { DailyCompletion } from '../src/models/DailyCompletion.js';
import { XpTransaction } from '../src/models/XpTransaction.js';
import { Membership } from '../src/models/Membership.js';
import { Room } from '../src/models/Room.js';
import { Goal } from '../src/models/Goal.js';

let mongo;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
  app = createApp();
});

after(async () => {
  await disconnectDatabase();
  await mongo.stop();
});

beforeEach(async () => {
  await clearDatabase();
});

function zoneWithLocalHour(hour) {
  const now = new Date();
  for (const tz of Intl.supportedValuesOf('timeZone')) {
    if (getLocalParts(now, tz).hour === hour) return tz;
  }
  return 'UTC';
}

async function register(name, timezone = 'UTC') {
  const email = `${name.toLowerCase().replace(/[^a-z]/g, '')}@example.com`;
  const res = await request(app).post('/api/auth/register')
    .send({ email, password: 'StrongPassword123!', timezone });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return {
    ...res.body,
    email,
    auth: `Bearer ${res.body.token}`
  };
}

async function completeOnboarding(user, goals = [
  { title: 'Read 20 pages', difficulty: 'easy', estimatedMinutes: 30 },
  { title: 'Workout', difficulty: 'hard', estimatedMinutes: 60 }
]) {
  const profile = await request(app).put('/api/me/profile').set('Authorization', user.auth)
    .send({
      fullName: user.user.email.split('@')[0],
      gender: 'prefer-not-to-say',
      dateOfBirth: '1998-05-15',
      ambition: "I don't know yet"
    });
  assert.equal(profile.status, 200, JSON.stringify(profile.body));

  const goalsRes = await request(app).post('/api/me/onboarding/daily-goals').set('Authorization', user.auth)
    .send({ goals });
  assert.equal(goalsRes.status, 201, JSON.stringify(goalsRes.body));

  const done = await request(app).post('/api/me/onboarding/complete').set('Authorization', user.auth);
  assert.equal(done.status, 200, JSON.stringify(done.body));
  return { profile, goals: goalsRes.body.goals, done };
}

async function getPersonalRoomId(user) {
  const res = await request(app).get('/api/me/personal-room').set('Authorization', user.auth);
  assert.equal(res.status, 200);
  return res.body.roomId;
}

describe('Build Your Life API', () => {
  it('onboards users, creates rooms, isolates room data, and keeps other goal details private', async () => {
    const alice = await register('Alice Wonder', 'UTC');
    const bob = await register('Bob Builder', 'UTC');
    const eve = await register('Eve Outsider', 'UTC');

    await completeOnboarding(alice, [{ title: 'Alice Secret Meditation', difficulty: 'easy', estimatedMinutes: 0 }]);
    await completeOnboarding(bob, [{ title: 'Bob Secret Journal', difficulty: 'easy', estimatedMinutes: 0 }]);
    await completeOnboarding(eve);

    const created = await request(app).post('/api/rooms').set('Authorization', alice.auth)
      .send({ name: 'The Squad', description: 'Level up together' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const roomId = created.body.room.id;

    const rooms = await request(app).get('/api/rooms').set('Authorization', alice.auth);
    const invite = rooms.body.rooms.find((r) => r.id === roomId).inviteCode;
    assert.ok(invite);

    const preview = await request(app).get(`/api/invitations/${invite}`).set('Authorization', bob.auth);
    assert.equal(preview.status, 200);
    assert.equal(preview.body.room.name, 'The Squad');
    assert.equal(preview.body.room.memberCount, 1);

    const joined = await request(app).post(`/api/invitations/${invite}/join`)
      .set('Authorization', bob.auth).send({ code: invite });
    assert.equal(joined.status, 201, JSON.stringify(joined.body));

    const dashboard = await request(app).get(`/api/rooms/${roomId}/dashboard`).set('Authorization', alice.auth);
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.body.members.length, 2);
    assert.equal(dashboard.body.me.userId, alice.user.id);
    assert.ok(dashboard.body.members.every((m) => m.todayCompleted === 0));
    assert.ok(!JSON.stringify(dashboard.body).includes('Alice Secret'));
    assert.ok(!JSON.stringify(dashboard.body).includes('Bob Secret'));

    const bobGoals = await request(app).get(`/api/rooms/${roomId}/goals?type=daily`).set('Authorization', bob.auth);
    assert.equal(bobGoals.status, 200);
    assert.equal(bobGoals.body.goals.length, 0); // personal space goals are not copied into social rooms
    assert.equal(bobGoals.body.editWindow.setupGraceEndsAt, null);

    const bobDashboard = await request(app).get(`/api/rooms/${roomId}/dashboard`).set('Authorization', bob.auth);
    const aliceMember = bobDashboard.body.members.find((m) => m.userId === alice.user.id);
    assert.equal(aliceMember.todayCompleted, 0);

    const aliceRoomGoals = await request(app).get(`/api/rooms/${roomId}/goals?type=daily`).set('Authorization', alice.auth);
    assert.equal(aliceRoomGoals.status, 200);
    assert.equal(aliceRoomGoals.body.goals.length, 0);
    const createdGoal = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', alice.auth)
      .send({ type: 'daily', title: 'Alice Room Pushups', difficulty: 'easy', estimatedMinutes: 0 });
    assert.equal(createdGoal.status, 201, JSON.stringify(createdGoal.body));
    const afterCreateList = await request(app).get(`/api/rooms/${roomId}/goals?type=daily`).set('Authorization', alice.auth);
    assert.ok(afterCreateList.body.editWindow.setupGraceEndsAt); // 4-hour setup window started
    const aliceComplete = await request(app)
      .put(`/api/rooms/${roomId}/goals/${createdGoal.body.goal.id}/completion`)
      .set('Authorization', alice.auth).send({ completed: true });
    assert.equal(aliceComplete.status, 200, JSON.stringify(aliceComplete.body));

    const bobAfter = await request(app).get(`/api/rooms/${roomId}/dashboard`).set('Authorization', bob.auth);
    assert.equal(bobAfter.body.members.find((m) => m.userId === alice.user.id).todayCompleted, 1);
    assert.ok(!JSON.stringify(bobAfter.body).includes('Alice Room Pushups'));

    const blockedPaths = [
      `/api/rooms/${roomId}/dashboard`,
      `/api/rooms/${roomId}/leaderboard`,
      `/api/rooms/${roomId}/goals?type=daily`,
      `/api/rooms/${roomId}/invitations`
    ];
    for (const path of blockedPaths) {
      const res = await request(app).get(path).set('Authorization', eve.auth);
      assert.equal(res.status, 403, `${path} should be forbidden`);
    }
  });

  it('enforces daily editing window by user timezone while weekly goals remain editable anytime', async () => {
    const closedZone = zoneWithLocalHour(12);
    const openZone = zoneWithLocalHour(23);
    const closed = await register('Closed Window', closedZone);
    const open = await register('Open Window', openZone);
    const c = await completeOnboarding(closed);
    const o = await completeOnboarding(open);
    const closedRoom = await getPersonalRoomId(closed);
    const openRoom = await getPersonalRoomId(open);

    if (closedZone !== 'UTC') {
      const dailyBlocked = await request(app).post(`/api/rooms/${closedRoom}/goals`)
        .set('Authorization', closed.auth)
        .send({ type: 'daily', title: 'New daily', difficulty: 'easy', estimatedMinutes: 10 });
      assert.equal(dailyBlocked.status, 400);
      assert.equal(dailyBlocked.body.error.details.code, 'EDIT_WINDOW_CLOSED');

      const updateBlocked = await request(app).patch(`/api/rooms/${closedRoom}/goals/${c.goals[0].id}`)
        .set('Authorization', closed.auth).send({ title: 'Renamed' });
      assert.equal(updateBlocked.status, 400);
    }

    const weeklyAllowed = await request(app).post(`/api/rooms/${closedRoom}/goals`)
      .set('Authorization', closed.auth)
      .send({ type: 'weekly', title: 'Finish course', difficulty: 'hard', estimatedMinutes: 600 });
    assert.equal(weeklyAllowed.status, 201, JSON.stringify(weeklyAllowed.body));
    assert.equal(weeklyAllowed.body.goal.xp, 200);

    const completionAllowed = await request(app)
      .put(`/api/rooms/${closedRoom}/goals/${c.goals[0].id}/completion`)
      .set('Authorization', closed.auth).send({ completed: true });
    assert.equal(completionAllowed.status, 200);

    if (openZone !== 'UTC') {
      const dailyCreated = await request(app).post(`/api/rooms/${openRoom}/goals`)
        .set('Authorization', open.auth)
        .send({ type: 'daily', title: 'Evening stretch', difficulty: 'easy', estimatedMinutes: 0 });
      assert.equal(dailyCreated.status, 201, JSON.stringify(dailyCreated.body));
      const dailyUpdated = await request(app).patch(`/api/rooms/${openRoom}/goals/${dailyCreated.body.goal.id}`)
        .set('Authorization', open.auth).send({ difficulty: 'hard' });
      assert.equal(dailyUpdated.status, 200);
      assert.ok(dailyUpdated.body.goal.xp > dailyCreated.body.goal.xp);
    }
    assert.equal(o.goals.length, 2);

    const afterOnboarding = await request(app).post('/api/me/onboarding/daily-goals')
      .set('Authorization', open.auth)
      .send({ goals: [{ title: 'Bypass attempt', difficulty: 'easy', estimatedMinutes: 0 }] });
    assert.equal(afterOnboarding.status, 400);
    assert.equal(afterOnboarding.body.error.details.code, 'ONBOARDING_COMPLETE');
  });

  it('prevents duplicate XP and completions, rolls back XP on uncheck, and computes freezes', async () => {
    const user = await register('Streak Star', 'UTC');
    const { goals } = await completeOnboarding(user, [
      { title: 'Daily reading', difficulty: 'easy', estimatedMinutes: 0 }
    ]);
    const roomId = await getPersonalRoomId(user);

    const first = await request(app).put(`/api/rooms/${roomId}/goals/${goals[0].id}/completion`)
      .set('Authorization', user.auth).send({ completed: true });
    assert.equal(first.status, 200);
    assert.equal(first.body.totalXp, 20); // 10 goal XP + 10 First Step reward
    assert.ok(first.body.unlockedAchievements.some((a) => a.id === 'first-step'));

    const duplicate = await request(app).put(`/api/rooms/${roomId}/goals/${goals[0].id}/completion`)
      .set('Authorization', user.auth).send({ completed: true });
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.totalXp, 20);
    assert.equal(await DailyCompletion.countDocuments({ userId: user.user.id }), 1);
    assert.equal(await XpTransaction.countDocuments({ userId: user.user.id }), 1);

    const uncheck = await request(app).put(`/api/rooms/${roomId}/goals/${goals[0].id}/completion`)
      .set('Authorization', user.auth).send({ completed: false });
    assert.equal(uncheck.status, 200);
    assert.equal(uncheck.body.totalXp, 10); // achievement reward remains
    assert.equal(uncheck.body.streak.currentStreak, 0);
    assert.equal(await XpTransaction.countDocuments({ userId: user.user.id }), 0);

    const today = localDateKey(new Date(), 'UTC');
    const historicalDates = Array.from({ length: 6 }, (_, i) => shiftDateKey(today, -(6 - i)));
    await DailyCompletion.insertMany(historicalDates.map((dateKey) => ({
      userId: user.user.id,
      roomId,
      goalId: goals[0].id,
      dateKey,
      xpAwarded: 10
    })));
    const rechecked = await request(app).put(`/api/rooms/${roomId}/goals/${goals[0].id}/completion`)
      .set('Authorization', user.auth).send({ completed: true });
    assert.equal(rechecked.status, 200, JSON.stringify(rechecked.body));
    assert.equal(rechecked.body.totalXp, 45); // 10 (today tx) + 10 first-step + 25 streak-maker (7-day streak)
    assert.ok(rechecked.body.unlockedAchievements.some((a) => a.id === 'streak-maker'));

    const state = await recomputeStreak(user.user.id, 'UTC');
    assert.equal(state.currentStreak, 7);
    assert.equal(state.freezeBalance, 1);
    assert.equal(await StreakFreeze.countDocuments({ userId: user.user.id, type: 'earn' }), 1);

    const afterFreeze = await recomputeStreak(user.user.id, 'UTC');
    assert.equal(afterFreeze.freezeBalance, 1);
    assert.equal(await StreakFreeze.countDocuments({ userId: user.user.id }), 1);
  });

  it('limits invitation usage, revokes links, and blocks personal room invites', async () => {
    const owner = await register('Room Owner', 'UTC');
    const friend = await register('First Friend', 'UTC');
    const late = await register('Late Friend', 'UTC');
    await completeOnboarding(owner);
    await completeOnboarding(friend);
    await completeOnboarding(late);

    const personalId = await getPersonalRoomId(owner);
    const personalInvite = await request(app).post(`/api/rooms/${personalId}/invitations`)
      .set('Authorization', owner.auth).send({ maxUses: 5 });
    assert.equal(personalInvite.status, 400);

    const created = await request(app).post('/api/rooms').set('Authorization', owner.auth)
      .send({ name: 'Limited Club' });
    const roomId = created.body.room.id;
    const inviteRes = await request(app).post(`/api/rooms/${roomId}/invitations`)
      .set('Authorization', owner.auth).send({ maxUses: 1, expiresInDays: 2 });
    assert.equal(inviteRes.status, 201);
    const code = inviteRes.body.invitation.code;

    const join = await request(app).post(`/api/invitations/${code}/join`)
      .set('Authorization', friend.auth).send({ code });
    assert.equal(join.status, 201);

    const exhausted = await request(app).post(`/api/invitations/${code}/join`)
      .set('Authorization', late.auth).send({ code });
    assert.equal(exhausted.status, 400);

    const newInvite = await request(app).post(`/api/rooms/${roomId}/invitations`)
      .set('Authorization', owner.auth).send({ maxUses: 3, expiresInDays: 2 });
    assert.equal(newInvite.status, 201);
    const listed = await request(app).get(`/api/rooms/${roomId}/invitations`)
      .set('Authorization', owner.auth);
    assert.equal(listed.status, 200);
    const listedInvite = listed.body.invitations.find((i) => i.code === newInvite.body.invitation.code);
    assert.ok(listedInvite?.id);
    const revoked = await request(app).delete(`/api/rooms/${roomId}/invitations/${listedInvite.id}`)
      .set('Authorization', owner.auth);
    assert.equal(revoked.status, 200, JSON.stringify(revoked.body));
    const preview = await request(app).get(`/api/invitations/${newInvite.body.invitation.code}`)
      .set('Authorization', late.auth);
    assert.equal(preview.status, 404);
  });

  it('keeps XP and leaderboards scoped to each room', async () => {
    const alice = await register('Alice XP', 'UTC');
    const bob = await register('Bob XP', 'UTC');
    const aliceGoals = await completeOnboarding(alice, [{ title: 'Alice Goal', difficulty: 'medium', estimatedMinutes: 30 }]);
    const bobGoals = await completeOnboarding(bob, [{ title: 'Bob Goal', difficulty: 'hard', estimatedMinutes: 120 }]);
    const alicePersonal = await getPersonalRoomId(alice);
    const bobPersonal = await getPersonalRoomId(bob);

    const created = await request(app).post('/api/rooms').set('Authorization', alice.auth)
      .send({ name: 'Competition Room' });
    const roomId = created.body.room.id;
    const rooms = await request(app).get('/api/rooms').set('Authorization', alice.auth);
    const code = rooms.body.rooms.find((r) => r.id === roomId).inviteCode;
    await request(app).post(`/api/invitations/${code}/join`).set('Authorization', bob.auth).send({ code });

    const aliceRoomGoal = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', alice.auth)
      .send({ type: 'daily', title: 'Alice Room Goal', difficulty: 'medium', estimatedMinutes: 30 });
    const bobRoomGoal = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', bob.auth)
      .send({ type: 'daily', title: 'Bob Room Goal', difficulty: 'hard', estimatedMinutes: 120 });
    assert.equal(aliceRoomGoal.status, 201, JSON.stringify(aliceRoomGoal.body));
    assert.equal(bobRoomGoal.status, 201, JSON.stringify(bobRoomGoal.body));

    await request(app).put(`/api/rooms/${alicePersonal}/goals/${aliceGoals.goals[0].id}/completion`)
      .set('Authorization', alice.auth).send({ completed: true });
    let board = await request(app).get(`/api/rooms/${roomId}/leaderboard`).set('Authorization', alice.auth);
    assert.equal(board.status, 200);
    assert.equal(board.body.leaderboard.find((m) => m.userId === alice.user.id).roomXp, 0);

    await request(app).put(`/api/rooms/${roomId}/goals/${aliceRoomGoal.body.goal.id}/completion`)
      .set('Authorization', alice.auth).send({ completed: true });
    await request(app).put(`/api/rooms/${roomId}/goals/${bobRoomGoal.body.goal.id}/completion`)
      .set('Authorization', bob.auth).send({ completed: true });

    board = await request(app).get(`/api/rooms/${roomId}/leaderboard`).set('Authorization', bob.auth);
    const bobRow = board.body.leaderboard.find((m) => m.userId === bob.user.id);
    const aliceRow = board.body.leaderboard.find((m) => m.userId === alice.user.id);
    assert.equal(bobRow.roomXp, 50);
    assert.equal(aliceRow.roomXp, aliceRoomGoal.body.goal.xp);
    assert.equal(bobRow.currentStreak, 1);
    assert.equal(aliceRow.currentStreak, 1);
    assert.ok(!JSON.stringify(board.body).includes('Alice Room Goal'));
    assert.ok(!JSON.stringify(board.body).includes('Bob Room Goal'));
    assert.equal(bobPersonal && bobGoals.goals.length, 1);
  });

  it('consumes earned freezes on missed days and isolates weekly cycles', async () => {
    const user = await register('Cycle Master', 'UTC');
    const { goals } = await completeOnboarding(user, [
      { title: 'Morning run', difficulty: 'medium', estimatedMinutes: 30 }
    ]);
    const roomId = await getPersonalRoomId(user);
    const today = localDateKey(new Date(), 'UTC');

    const activeDates = [
      ...Array.from({ length: 7 }, (_, i) => shiftDateKey(today, -8 + i)),
      today
    ];
    await DailyCompletion.insertMany(activeDates.map((dateKey) => ({
      userId: user.user.id, roomId, goalId: goals[0].id, dateKey, xpAwarded: 23
    })));
    const protectedState = await recomputeStreak(user.user.id, 'UTC');
    assert.equal(protectedState.currentStreak, 8);
    assert.equal(protectedState.freezeBalance, 0);
    assert.deepEqual(protectedState.protectedDates, [shiftDateKey(today, -1)]);
    assert.equal(await StreakFreeze.countDocuments({ userId: user.user.id, type: 'earn' }), 1);
    assert.equal(await StreakFreeze.countDocuments({ userId: user.user.id, type: 'consume' }), 1);

    const weekly = await request(app).post(`/api/rooms/${roomId}/goals`)
      .set('Authorization', user.auth)
      .send({ type: 'weekly', title: 'Ship a project', difficulty: 'medium', estimatedMinutes: 180 });
    assert.equal(weekly.status, 201);
    const weeklyGoal = weekly.body.goal;
    const completed = await request(app)
      .put(`/api/rooms/${roomId}/goals/${weeklyGoal.id}/completion`)
      .set('Authorization', user.auth).send({ completed: true });
    assert.equal(completed.status, 200);
    // weekly base(medium)=80 + 180min effort bonus(min(70,floor(180/60)*10)) = 150
    // total = 150 weekly tx + 10 first-step + 25 streak-maker = 185? Let's compute from actual response in assertion below.
    // Actually use the computed value: weekly XP = calcXp('weekly','medium',180) = 80 + min(70,30) = 110? wait floor(180/60)=3, 3*10=30 => 80+30=110
    // total = 110 + 10 + 25 = 145
    assert.equal(completed.body.totalXp, 145);
    const duplicateWeekly = await request(app)
      .put(`/api/rooms/${roomId}/goals/${weeklyGoal.id}/completion`)
      .set('Authorization', user.auth).send({ completed: true });
    assert.equal(duplicateWeekly.body.totalXp, 145);

    const dashboard = await request(app).get(`/api/rooms/${roomId}/dashboard`).set('Authorization', user.auth);
    assert.equal(dashboard.body.me.weeklyCompleted, 1);
    assert.equal(dashboard.body.me.currentStreak, 8);
    assert.equal(dashboard.body.me.freezeBalance, 0);

    const overview = await request(app).get('/api/me/overview').set('Authorization', user.auth);
    assert.equal(overview.status, 200);
    assert.equal(overview.body.streak.freezeBalance, 0);
    assert.ok(overview.body.achievements.some((a) => a.id === 'streak-maker' && a.unlocked));
    assert.ok(overview.body.achievements.some((a) => a.id === 'first-step' && a.unlocked));
  });

  it('sets an httpOnly session cookie on login/register and authenticates onboarding without a Bearer header', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register')
      .send({ email: 'cookie@example.com', password: 'StrongPassword123!', timezone: 'UTC' });
    assert.equal(reg.status, 201);
    const cookie = reg.headers['set-cookie']?.find((c) => c.startsWith('byl_token='));
    assert.ok(cookie, 'register should set byl_token cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);

    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);

    const profile = await agent.put('/api/me/profile').send({
      fullName: 'Cookie User', gender: 'prefer-not-to-say', dateOfBirth: '1996-04-12', ambition: 'I don\'t know yet'
    });
    assert.equal(profile.status, 200);

    const personal = await agent.get('/api/me/personal-room');
    assert.equal(personal.status, 200);
    const goals = await agent.post('/api/me/onboarding/daily-goals')
      .send({ goals: [{ title: 'Walk 30 minutes', difficulty: 'easy', estimatedMinutes: 30 }] });
    assert.equal(goals.status, 201);
    const finish = await agent.post('/api/me/onboarding/complete');
    assert.equal(finish.status, 200);

    const dashboard = await agent.get(`/api/rooms/${personal.body.roomId}/dashboard`);
    assert.equal(dashboard.status, 200);

    const logout = await agent.post('/api/auth/logout');
    assert.equal(logout.status, 200);
    const afterLogout = await agent.get('/api/auth/me');
    assert.equal(afterLogout.status, 401);
  });

  it('awards achievement XP once and unlocks the requested achievement set', async () => {
    const user = await register('Achiever');
    const roomId = await getPersonalRoomId(user);
    await completeOnboarding(user, [{ title: 'First goal', difficulty: 'easy', estimatedMinutes: 30 }]);

    const daily = await request(app).get(`/api/rooms/${roomId}/goals?type=daily`).set('Authorization', user.auth);
    const goalId = daily.body.goals[0].id;
    const first = await request(app).put(`/api/rooms/${roomId}/goals/${goalId}/completion`)
      .set('Authorization', user.auth).send({ completed: true });
    assert.equal(first.status, 200);
    assert.equal(first.body.totalXp, 26); // 16 goal XP (easy+30min) + 10 First Step
    assert.ok(first.body.unlockedAchievements.some((a) => a.id === 'first-step' && a.xpReward === 10 && a.unlocked === true));

    const undo = await request(app).put(`/api/rooms/${roomId}/goals/${goalId}/completion`)
      .set('Authorization', user.auth).send({ completed: false });
    assert.equal(undo.status, 200);
    assert.equal(undo.body.totalXp, 10); // reward remains unlocked
    const redo = await request(app).put(`/api/rooms/${roomId}/goals/${goalId}/completion`)
      .set('Authorization', user.auth).send({ completed: true });
    assert.equal(redo.status, 200);
    assert.equal(redo.body.totalXp, 26); // no duplicate reward

    await DailyCompletion.deleteMany({ userId: user.user.id });
    const streakKeys = [...Array(7)].map((_, i) => shiftDateKey('2026-05-07', -i));
    for (const dateKey of streakKeys) {
      await DailyCompletion.create({ userId: user.user.id, roomId, goalId, dateKey, xpAwarded: 10 });
    }
    await recomputeStreak(user.user.id, 'UTC', new Date('2026-05-07T12:00:00Z'));
    const ov = await request(app).get('/api/me/overview').set('Authorization', user.auth);
    assert.equal(ov.status, 200);
    assert.ok(ov.body.achievements.some((a) => a.id === 'streak-maker' && a.unlocked && a.xpReward === 25));
    assert.equal(ov.body.totalXp, 51); // 16 goal XP tx (redo only) + 10 first-step + 25 streak-maker
  });

  it('allows listing personal goals during onboarding while blocking mutations until onboarding completes', async () => {
    const user = await register('Onboard List');
    const personal = await getPersonalRoomId(user);

    const listDuring = await request(app).get(`/api/rooms/${personal}/goals?type=daily`)
      .set('Authorization', user.auth);
    assert.equal(listDuring.status, 200, JSON.stringify(listDuring.body));
    assert.deepEqual(listDuring.body.goals, []);

    const blocked = await request(app).post(`/api/rooms/${personal}/goals`)
      .set('Authorization', user.auth)
      .send({ type: 'daily', title: 'Too early', difficulty: 'easy', estimatedMinutes: 10 });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, 'ONBOARDING_REQUIRED');

    const profile = await request(app).put('/api/me/profile').set('Authorization', user.auth)
      .send({ fullName: 'Onboard List', gender: 'prefer-not-to-say', dateOfBirth: '1995-01-01', ambition: 'I don\'t know yet' });
    assert.equal(profile.status, 200);
    const goalsRes = await request(app).post('/api/me/onboarding/daily-goals').set('Authorization', user.auth)
      .send({ goals: [{ title: 'Meditate', difficulty: 'easy', estimatedMinutes: 10 }] });
    assert.equal(goalsRes.status, 201);
    const afterAdd = await request(app).get(`/api/rooms/${personal}/goals?type=daily`)
      .set('Authorization', user.auth);
    assert.equal(afterAdd.status, 200);
    assert.equal(afterAdd.body.goals.length, 1);

    const done = await request(app).post('/api/me/onboarding/complete').set('Authorization', user.auth);
    assert.equal(done.status, 200);
    const createAfter = await request(app).post(`/api/rooms/${personal}/goals`)
      .set('Authorization', user.auth)
      .send({ type: 'weekly', title: 'Weekly walk', difficulty: 'medium', estimatedMinutes: 120 });
    assert.equal(createAfter.status, 201);
  });

  it('gives new social rooms a 4-hour setup grace then seals daily definitions to the local edit window', async () => {
    const closedZone = zoneWithLocalHour(12);
    const owner = await register('Grace Owner', closedZone);
    await completeOnboarding(owner);
    const personal = await getPersonalRoomId(owner);
    const created = await request(app).post('/api/rooms').set('Authorization', owner.auth)
      .send({ name: 'Grace Room' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const roomId = created.body.room.id;

    const goal = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', owner.auth)
      .send({ type: 'daily', title: 'Grace Pushups', difficulty: 'easy', estimatedMinutes: 0 });
    assert.equal(goal.status, 201, JSON.stringify(goal.body));
    const edit = await request(app).patch(`/api/rooms/${roomId}/goals/${goal.body.goal.id}`)
      .set('Authorization', owner.auth).send({ title: 'Grace Squats' });
    assert.equal(edit.status, 200, JSON.stringify(edit.body));

    const list = await request(app).get(`/api/rooms/${roomId}/goals?type=daily`).set('Authorization', owner.auth);
    assert.equal(list.body.editWindow.canEdit, true);
    assert.ok(list.body.editWindow.setupGraceEndsAt);

    await Membership.updateOne(
      { userId: owner.user.id, roomId },
      { $set: { dailySetupStartedAt: new Date(Date.now() - 5 * 60 * 60 * 1000) } }
    );

    const afterGrace = await request(app).get(`/api/rooms/${roomId}/goals?type=daily`).set('Authorization', owner.auth);
    assert.equal(afterGrace.body.editWindow.canEdit, false);
    assert.equal(afterGrace.body.editWindow.setupGraceEndsAt, undefined);

    const blockedCreate = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', owner.auth)
      .send({ type: 'daily', title: 'Blocked Goal', difficulty: 'easy', estimatedMinutes: 0 });
    assert.equal(blockedCreate.status, 400);
    assert.equal(blockedCreate.body.error.details.code, 'EDIT_WINDOW_CLOSED');

    const blockedEdit = await request(app).patch(`/api/rooms/${roomId}/goals/${goal.body.goal.id}`)
      .set('Authorization', owner.auth).send({ title: 'Blocked Edit' });
    assert.equal(blockedEdit.status, 400);
    assert.equal(blockedEdit.body.error.details.code, 'EDIT_WINDOW_CLOSED');

    const blockedArchive = await request(app).delete(`/api/rooms/${roomId}/goals/${goal.body.goal.id}`)
      .set('Authorization', owner.auth);
    assert.equal(blockedArchive.status, 400);
    assert.equal(blockedArchive.body.error.details.code, 'EDIT_WINDOW_CLOSED');

    const weekly = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', owner.auth)
      .send({ type: 'weekly', title: 'Weekly Walk', difficulty: 'easy', estimatedMinutes: 60 });
    assert.equal(weekly.status, 201, JSON.stringify(weekly.body));

    const completion = await request(app)
      .put(`/api/rooms/${roomId}/goals/${goal.body.goal.id}/completion`)
      .set('Authorization', owner.auth).send({ completed: true });
    assert.equal(completion.status, 200, JSON.stringify(completion.body));

    const personalCreate = await request(app).post(`/api/rooms/${personal}/goals`).set('Authorization', owner.auth)
      .send({ type: 'daily', title: 'Personal Still Sealed', difficulty: 'easy', estimatedMinutes: 0 });
    assert.equal(personalCreate.status, 400);
    assert.equal(personalCreate.body.error.details.code, 'EDIT_WINDOW_CLOSED');
  });

  it('supports owner room edit/delete with confirmation and member leave while protecting personal spaces', async () => {
    const owner = await register('Owner One', 'UTC');
    const member = await register('Member Two', 'UTC');
    const outsider = await register('Outsider Three', 'UTC');
    await completeOnboarding(owner);
    await completeOnboarding(member);
    const ownerPersonal = await getPersonalRoomId(owner);

    const created = await request(app).post('/api/rooms').set('Authorization', owner.auth)
      .send({ name: 'Team Alpha', description: 'Original description' });
    const roomId = created.body.room.id;
    const rooms = await request(app).get('/api/rooms').set('Authorization', owner.auth);
    const code = rooms.body.rooms.find((r) => r.id === roomId).inviteCode;
    const joined = await request(app).post(`/api/invitations/${code}/join`)
      .set('Authorization', member.auth).send({ code });
    assert.equal(joined.status, 201, JSON.stringify(joined.body));

    const ownerGoal = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', owner.auth)
      .send({ type: 'daily', title: 'Owner Room Goal', difficulty: 'easy', estimatedMinutes: 0 });
    const memberGoal = await request(app).post(`/api/rooms/${roomId}/goals`).set('Authorization', member.auth)
      .send({ type: 'daily', title: 'Member Room Goal', difficulty: 'easy', estimatedMinutes: 0 });
    assert.equal(ownerGoal.status, 201);
    assert.equal(memberGoal.status, 201);
    await request(app).put(`/api/rooms/${roomId}/goals/${memberGoal.body.goal.id}/completion`)
      .set('Authorization', member.auth).send({ completed: true });

    const edit = await request(app).patch(`/api/rooms/${roomId}`).set('Authorization', owner.auth)
      .send({ name: 'Team Beta', description: 'Updated description' });
    assert.equal(edit.status, 200, JSON.stringify(edit.body));
    assert.equal(edit.body.room.name, 'Team Beta');
    assert.equal(edit.body.room.description, 'Updated description');

    const memberEdit = await request(app).patch(`/api/rooms/${roomId}`).set('Authorization', member.auth)
      .send({ name: 'Hijacked' });
    assert.equal(memberEdit.status, 403);
    assert.equal(memberEdit.body.error.code, 'FORBIDDEN');

    const personalDelete = await request(app).delete(`/api/rooms/${ownerPersonal}`).set('Authorization', owner.auth)
      .send({ confirmName: (await Room.findById(ownerPersonal)).name });
    assert.equal(personalDelete.status, 400);
    assert.equal(personalDelete.body.error.code, 'PERSONAL_ROOM_PROTECTED');

    const personalLeave = await request(app).post(`/api/rooms/${ownerPersonal}/leave`).set('Authorization', owner.auth);
    assert.equal(personalLeave.status, 400);
    assert.equal(personalLeave.body.error.code, 'PERSONAL_ROOM_PROTECTED');

    const wrongConfirm = await request(app).delete(`/api/rooms/${roomId}`).set('Authorization', owner.auth)
      .send({ confirmName: 'wrong name' });
    assert.equal(wrongConfirm.status, 400);
    assert.equal(wrongConfirm.body.error.code, 'CONFIRMATION_REQUIRED');

    const nonOwnerDelete = await request(app).delete(`/api/rooms/${roomId}`).set('Authorization', member.auth)
      .send({ confirmName: 'Team Beta' });
    assert.equal(nonOwnerDelete.status, 403);

    const ownerLeave = await request(app).post(`/api/rooms/${roomId}/leave`).set('Authorization', owner.auth);
    assert.equal(ownerLeave.status, 400);
    assert.equal(ownerLeave.body.error.code, 'OWNER_CANNOT_LEAVE');

    const outsiderLeave = await request(app).post(`/api/rooms/${roomId}/leave`).set('Authorization', outsider.auth);
    assert.equal(outsiderLeave.status, 403);

    const memberLeave = await request(app).post(`/api/rooms/${roomId}/leave`).set('Authorization', member.auth);
    assert.equal(memberLeave.status, 200, JSON.stringify(memberLeave.body));
    assert.equal(await Membership.countDocuments({ roomId }), 1);
    assert.equal(await Goal.countDocuments({ roomId, userId: member.user.id }), 0);
    assert.equal(await DailyCompletion.countDocuments({ roomId, userId: member.user.id }), 0);
    assert.equal(await XpTransaction.countDocuments({ roomId, userId: member.user.id }), 0);

    const deleted = await request(app).delete(`/api/rooms/${roomId}`).set('Authorization', owner.auth)
      .send({ confirmName: '  team beta  ' });
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
    assert.equal(await Room.findById(roomId), null);
    assert.equal(await Membership.countDocuments({ roomId }), 0);
    assert.equal(await Goal.countDocuments({ roomId }), 0);
    assert.equal(await DailyCompletion.countDocuments({ roomId }), 0);
    assert.equal(await XpTransaction.countDocuments({ roomId }), 0);
  });
});
