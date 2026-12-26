import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users, Lock, Plus, Link2, Copy, Check, Trash2, ArrowRight,
  ShieldCheck, RefreshCw, QrCode, Clock, UserPlus, Pencil, LogOut, AlertTriangle
} from 'lucide-react';
import { useRoom } from '../context/RoomContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { roomApi } from '../api/client.js';
import Modal from '../components/Modal.jsx';
import Avatar from '../components/Avatar.jsx';
import { StreakBadge, XpBadge } from '../components/Badges.jsx';
import { formatDateTime, invitationUrl } from '../utils/format.js';

export default function RoomsPage() {
  const { user } = useAuth();
  const { rooms, activeRoom, selectRoom, refreshRooms } = useRoom();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [dashboard, setDashboard] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [createOpen, setCreateOpen] = useState(params.get('new') === '1');
  const [joinOpen, setJoinOpen] = useState(params.get('join') === '1');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [leaveTarget, setLeaveTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', description: '' });
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [form, setForm] = useState({ name: '', description: '' });
  const [joinCode, setJoinCode] = useState('');
  const [inviteOptions, setInviteOptions] = useState({ maxUses: 20, expiresInDays: 7 });
  const [busy, setBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    if (params.get('new') === '1') setCreateOpen(true);
    if (params.get('join') === '1') setJoinOpen(true);
  }, [params]);

  function closeParams() {
    if (params.has('new') || params.has('join')) setParams({}, { replace: true });
  }

  const loadRoomDetails = useCallback(async () => {
    if (!activeRoom?.id) { setDashboard(null); setInvitations([]); return; }
    try {
      const [d, inv] = await Promise.all([
        roomApi.dashboard(activeRoom.id),
        activeRoom.type === 'social' ? roomApi.invitations(activeRoom.id) : Promise.resolve({ invitations: [] })
      ]);
      setDashboard(d);
      setInvitations(inv.invitations);
    } catch (err) { toast(err.message, 'error'); }
  }, [activeRoom?.id, activeRoom?.type, toast]);

  useEffect(() => { loadRoomDetails(); }, [loadRoomDetails]);

  async function handleCreate(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { room } = await roomApi.create(form);
      await refreshRooms();
      selectRoom(room.id);
      setForm({ name: '', description: '' });
      setCreateOpen(false);
      closeParams();
      toast(`Room "${room.name}" created!`, 'success');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  async function handleJoin(e) {
    e.preventDefault();
    const code = extractCode(joinCode);
    if (!code) return toast('Paste a valid invite link or code', 'error');
    setBusy(true);
    try {
      const { room } = await roomApi.join(code);
      await refreshRooms();
      selectRoom(room.id);
      setJoinCode('');
      setJoinOpen(false);
      closeParams();
      toast(`Joined "${room.name}"!`, 'success');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  async function handleCreateInvite() {
    setBusy(true);
    try {
      await roomApi.createInvitation(activeRoom.id, inviteOptions);
      await Promise.all([loadRoomDetails(), refreshRooms()]);
      toast('New invite link generated', 'success');
      setInviteModalOpen(false);
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  async function handleRevoke(invitationId) {
    try {
      await roomApi.revokeInvitation(activeRoom.id, invitationId);
      await Promise.all([loadRoomDetails(), refreshRooms()]);
      toast('Invitation revoked', 'info');
    } catch (err) { toast(err.message, 'error'); }
  }

  function openEdit() {
    setEditTarget({ id: activeRoom.id, name: activeRoom.name, description: activeRoom.description || '' });
    setEditForm({ name: activeRoom.name, description: activeRoom.description || '' });
    setEditOpen(true);
  }

  function closeEdit() { setEditOpen(false); setEditTarget(null); }

  async function handleEdit(e) {
    e.preventDefault();
    if (!editTarget) return;
    setBusy(true);
    try {
      await roomApi.update(editTarget.id, editForm);
      await refreshRooms();
      closeEdit();
      toast('Room details updated', 'success');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  function openDelete() {
    setDeleteTarget({ id: activeRoom.id, name: activeRoom.name });
    setDeleteConfirm('');
    setDeleteOpen(true);
  }

  function closeDelete() { setDeleteOpen(false); setDeleteTarget(null); setDeleteConfirm(''); }

  async function handleDelete() {
    if (!deleteTarget || !deleteMatches) return;
    setBusy(true);
    try {
      await roomApi.delete(deleteTarget.id, deleteConfirm.trim());
      closeDelete();
      await refreshRooms();
      toast('Room deleted', 'success');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  function openLeave() {
    setLeaveTarget({ id: activeRoom.id, name: activeRoom.name });
    setLeaveOpen(true);
  }

  function closeLeave() { setLeaveOpen(false); setLeaveTarget(null); }

  async function handleLeave() {
    if (!leaveTarget) return;
    setBusy(true);
    try {
      await roomApi.leave(leaveTarget.id);
      closeLeave();
      await refreshRooms();
      toast('You left the room', 'info');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  const deleteMatches = Boolean(
    deleteTarget && deleteConfirm.trim() &&
    deleteConfirm.trim().toLowerCase() === deleteTarget.name.trim().toLowerCase()
  );

  async function copyLink(code) {
    const url = invitationUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(code);
      toast('Invite link copied to clipboard', 'success');
      setTimeout(() => setCopiedLink(''), 2200);
    } catch {
      toast('Copy failed — select the link and copy manually', 'error');
    }
  }

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast('Join code copied to clipboard', 'success');
      setTimeout(() => setCopiedCode(''), 2200);
    } catch {
      toast('Copy failed — select the code and copy manually', 'error');
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-purple-400 font-semibold">Your circles</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Rooms</h1>
          <p className="text-slate-400 text-sm mt-1">Each room has its own goals, progress, and leaderboard.</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <button onClick={() => { setJoinOpen(true); closeParams(); }} className="btn-secondary flex-1 sm:flex-none"><Link2 className="w-4 h-4" /> Join</button>
          <button onClick={() => { setCreateOpen(true); closeParams(); }} className="btn-primary flex-1 sm:flex-none"><Plus className="w-4 h-4" /> Create room</button>
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {rooms.map((room) => (
          <motion.button key={room.id} onClick={() => { selectRoom(room.id); navigate('/'); }}
            className={`glass card-hover p-5 text-left relative overflow-hidden min-w-0 ${room.id === activeRoom?.id ? 'border-sky-400/40 shadow-glow' : ''
              }`}>
            <div className="flex items-start justify-between gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${room.type === 'personal' ? 'bg-sky-500/15 text-sky-400' : 'bg-purple-500/15 text-purple-400'
                }`}>
                {room.type === 'personal' ? <Lock className="w-5 h-5" /> : <Users className="w-5 h-5" />}
              </div>
              <span className="text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/[0.06] text-slate-400 shrink-0">
                {room.type === 'personal' ? 'Private' : room.role === 'owner' ? 'Owner' : 'Member'}
              </span>
            </div>
            <h3 className="font-display text-lg font-bold text-white mt-4 break-words">{room.name}</h3>
            <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[2rem]">{room.description || (room.type === 'personal' ? 'Your personal goals & streak home' : 'Compete and grow together')}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mt-4 pt-3 border-t border-white/[0.07]">
              <span className="inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> {room.memberCount} member{room.memberCount !== 1 ? 's' : ''}</span>
              <span className="text-sky-400 inline-flex items-center gap-1">{room.todayCompleted} today <ArrowRight className="w-3 h-3" /></span>
            </div>
          </motion.button>
        ))}
      </section>

      {activeRoom && (
        <div className="grid lg:grid-cols-5 gap-6">
          <section className="lg:col-span-3 glass p-5 sm:p-6 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold break-words">{activeRoom.name} · Members</h2>
                <p className="text-xs text-slate-500 mt-1 flex items-start gap-1.5 leading-relaxed">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  Only today’s counts and streaks are visible; goal text stays private
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
                {activeRoom.role === 'owner' && (
                  <button onClick={openEdit} className="btn-secondary py-2 px-3 text-xs flex-1 sm:flex-none" title="Edit room details">
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                {activeRoom.type === 'social' && activeRoom.role === 'owner' && (
                  <>
                    <button onClick={() => setInviteModalOpen(true)} className="btn-primary py-2 px-3 text-xs flex-1 sm:flex-none">
                      <UserPlus className="w-4 h-4" /> Invite
                    </button>
                    <button onClick={openDelete}
                      className="btn-secondary py-2 px-3 text-xs text-rose-300 hover:text-rose-200 flex-1 sm:flex-none" title="Delete room">
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </>
                )}
                {activeRoom.type === 'social' && activeRoom.role !== 'owner' && (
                  <button onClick={openLeave}
                    className="btn-secondary py-2 px-3 text-xs text-rose-300 hover:text-rose-200 w-full sm:w-auto" title="Leave room">
                    <LogOut className="w-3.5 h-3.5" /> Leave room
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {dashboard?.members?.map((member) => (
                <div key={member.userId} className={`flex flex-wrap items-center gap-3 rounded-xl p-3.5 border ${member.userId === user.id ? 'bg-sky-500/[0.07] border-sky-400/25' : 'bg-white/[0.03] border-white/[0.06]'
                  }`}>
                  <Avatar name={member.fullName} color={member.avatarColor} />
                  <div className="min-w-0 flex-1 basis-[150px]">
                    <p className="font-semibold text-sm text-white break-words">{member.fullName} {member.userId === user.id && <span className="text-xs text-sky-400 font-normal">(you)</span>}</p>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{member.todayCompleted}/{member.dailyTotal} daily goals today · {member.weeklyCompleted}/{member.weeklyTotal} weekly</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                    <StreakBadge value={member.currentStreak} size="sm" />
                    <XpBadge value={member.roomXp} size="sm" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className={`lg:col-span-2 glass p-5 sm:p-6 min-w-0 ${activeRoom.type === 'social' ? 'block' : 'hidden'}`}>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2"><Link2 className="w-5 h-5 text-sky-400 shrink-0" /> Shareable invites</h2>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              {activeRoom.type === 'personal'
                ? 'Personal spaces are private and cannot be shared.'
                : activeRoom.role === 'owner'
                  ? 'Generate limited-use links, copy them to friends, or revoke them anytime.'
                  : 'Only the room owner can create or revoke invite links.'}
            </p>

            {activeRoom.type === 'social' && (
              <div className="space-y-3">
                {invitations.length ? invitations.map((inv) => (
                  <div key={inv.id} className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-slate-200">{inv.remainingUses} of {inv.maxUses} uses left</span>
                      {inv.canRevoke && (
                        <button onClick={() => handleRevoke(inv.id)} className="btn-ghost text-slate-500 hover:text-rose-400 px-1.5 py-1" title="Revoke link">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input readOnly value={invitationUrl(inv.code)} className="input-field min-w-0 flex-1 py-2 text-xs font-mono text-slate-300" />
                      <button onClick={() => copyLink(inv.code)} className="btn-secondary p-2.5 shrink-0" title="Copy invite link">
                        {copiedLink === inv.code ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 text-center my-2">OR</p>
                    <div className="flex items-center gap-2">
                    <input readOnly value={inv.code} className="input-field min-w-0 w-fit py-2 text-lg text-center font-bold font-mono text-slate-300" />
                      <button onClick={() => copyCode(inv.code)} className="btn-secondary p-2.5 shrink-0" title="Copy Join Code">
                        {copiedCode === inv.code ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Expires {formatDateTime(inv.expiresAt)}
                    </p>
                  </div>
                )) : <p className="text-xs text-slate-500 py-4">No active invitations.</p>}
              </div>
            )}
          </section>
        </div>
      )}

      <Modal open={createOpen} onClose={() => { setCreateOpen(false); closeParams(); }}
        title="Create a room" subtitle="Bring friends together around shared goals and a room leaderboard.">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label" htmlFor="room-name">Room name</label>
            <input id="room-name" className="input-field" placeholder="e.g. The 5 AM Club" required minLength={2} maxLength={60}
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </div>
          <div>
            <label className="label" htmlFor="room-desc">Description (optional)</label>
            <textarea id="room-desc" className="input-field resize-none" rows={3} maxLength={240}
              placeholder="What are you building together?" value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <p className="text-xs text-slate-500">Goals belong to each room separately. You can add new goals right away after creating it.</p>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button type="button" onClick={() => { setCreateOpen(false); closeParams(); }} className="btn-secondary w-full sm:w-auto">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">{busy ? 'Creating…' : 'Create room'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={joinOpen} onClose={() => { setJoinOpen(false); closeParams(); }}
        title="Join a room" subtitle="Paste a friend’s invitation link or enter the invite code.">
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="label" htmlFor="join-code">Invite link or code</label>
            <input id="join-code" className="input-field" placeholder="https://…/join/abc123 or abc123"
              value={joinCode} onChange={(e) => setJoinCode(e.target.value)} autoFocus />
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => { setJoinOpen(false); closeParams(); }} className="btn-secondary w-full sm:w-auto">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto"><QrCode className="w-4 h-4" /> {busy ? 'Joining…' : 'Join room'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={inviteModalOpen} onClose={() => setInviteModalOpen(false)}
        title="Generate invite link" subtitle="Limit how many friends can use this link and when it expires.">
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="max-uses">Maximum uses</label>
            <input id="max-uses" type="number" min="1" max="100" className="input-field"
              value={inviteOptions.maxUses} onChange={(e) => setInviteOptions({ ...inviteOptions, maxUses: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label" htmlFor="expiry-days">Expires in (days)</label>
            <input id="expiry-days" type="number" min="1" max="30" className="input-field"
              value={inviteOptions.expiresInDays} onChange={(e) => setInviteOptions({ ...inviteOptions, expiresInDays: Number(e.target.value) })} />
          </div>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button onClick={() => setInviteModalOpen(false)} className="btn-secondary w-full sm:w-auto">Cancel</button>
            <button onClick={handleCreateInvite} disabled={busy} className="btn-primary w-full sm:w-auto"><RefreshCw className="w-4 h-4" /> {busy ? 'Generating…' : 'Generate link'}</button>
          </div>
        </div>
      </Modal>

      <Modal open={editOpen} onClose={closeEdit}
        title={`Edit "${editTarget?.name || ''}"`}
        subtitle="Update the name and description for everyone in this room.">
        <form onSubmit={handleEdit} className="space-y-4">
          <div>
            <label className="label" htmlFor="edit-room-name">Room name</label>
            <input id="edit-room-name" className="input-field" required minLength={2} maxLength={60}
              value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} autoFocus />
          </div>
          <div>
            <label className="label" htmlFor="edit-room-desc">Description</label>
            <textarea id="edit-room-desc" className="input-field resize-none" rows={3} maxLength={240}
              placeholder="What are you building together?" value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
          </div>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button type="button" onClick={closeEdit} className="btn-secondary w-full sm:w-auto">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">{busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteOpen} onClose={closeDelete}
        title={`Delete "${deleteTarget?.name || ''}"?`}
        subtitle="This permanently destroys the room for every member.">
        <div className="space-y-4">
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 flex gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-200 leading-relaxed min-w-0 break-words">
              <p className="font-semibold">All members’ progress in this room will be deleted.</p>
              <p className="mt-1 text-rose-200/80">Goals, daily check-ins, weekly check-ins, XP, and invite links for everyone in this room will be erased. This cannot be undone. Your overall streak and achievements are not affected.</p>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="delete-confirm">
              Type <span className="font-semibold text-white break-words">{deleteTarget?.name}</span> to confirm
            </label>
            <input id="delete-confirm" className="input-field" value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)} placeholder={deleteTarget?.name} autoComplete="off" autoFocus />
            <p className={`text-[11px] mt-2 ${deleteMatches ? 'text-emerald-400' : 'text-slate-500'}`}>
              {deleteMatches ? 'Name matches — deletion is ready.' : 'Type the exact room name (capitalization and extra spaces are ignored).'}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button onClick={closeDelete} className="btn-secondary w-full sm:w-auto">Cancel</button>
            <button onClick={handleDelete} disabled={busy || !deleteMatches}
              className="btn-secondary w-full sm:w-auto text-rose-300 border-rose-400/40 hover:bg-rose-500/15 disabled:opacity-40">
              <Trash2 className="w-4 h-4" /> {busy ? 'Deleting…' : 'Delete room permanently'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={leaveOpen} onClose={closeLeave}
        title={`Leave "${leaveTarget?.name || ''}"?`}
        subtitle="You will stop sharing progress with the other members.">
        <div className="space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            Your goals, check-ins, and XP in this room will be removed. Your overall streak and achievements stay with you. You can rejoin later with a new invite link if you change your mind.
          </p>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button onClick={closeLeave} className="btn-secondary w-full sm:w-auto">Cancel</button>
            <button onClick={handleLeave} disabled={busy}
              className="btn-secondary w-full sm:w-auto text-rose-300 border-rose-400/40 hover:bg-rose-500/15">
              <LogOut className="w-4 h-4" /> {busy ? 'Leaving…' : 'Leave room'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function extractCode(value) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] === 'join' ? parts[parts.length - 2] || '' : parts[parts.length - 1] || '';
  } catch {
    return trimmed.split('/').filter(Boolean).pop() || '';
  }
}
