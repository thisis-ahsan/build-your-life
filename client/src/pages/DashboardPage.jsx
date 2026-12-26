import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Flame, Zap, Snowflake, Trophy, Target, Plus, Lock, Users,
  ArrowRight, Clock, Award, Sparkles, RefreshCw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useRoom } from '../context/RoomContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAchievements } from '../context/AchievementContext.jsx';
import { goalApi, roomApi, userApi } from '../api/client.js';
import ProgressBar from '../components/ProgressBar.jsx';
import Avatar from '../components/Avatar.jsx';
import GoalCard from '../components/GoalCard.jsx';
import GoalFormModal from '../components/GoalFormModal.jsx';
import { StreakBadge } from '../components/Badges.jsx';
import { countdownLabel, greet } from '../utils/format.js';

export default function DashboardPage() {
  const { user } = useAuth();
  const { activeRoom, loading: roomLoading, refreshRooms } = useRoom();
  const { toast } = useToast();
  const { celebrate, markReady } = useAchievements();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [daily, setDaily] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyGoal, setBusyGoal] = useState(null);
  const [modalType, setModalType] = useState(null);
  const [editingGoal, setEditingGoal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeRoom?.id) { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const [d, day, week, ov] = await Promise.all([
        roomApi.dashboard(activeRoom.id),
        goalApi.list(activeRoom.id, 'daily'),
        goalApi.list(activeRoom.id, 'weekly'),
        userApi.overview()
      ]);
      setDashboard(d);
      setDaily(day);
      setWeekly(week);
      setOverview(ov);
      celebrate(ov.achievements, { silent: true });
      markReady();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeRoom?.id, celebrate, markReady]);

  useEffect(() => { load(); }, [load]);

  async function toggleGoal(goal, completed) {
    const prev = { daily, weekly };
    setBusyGoal(goal.id);
    const apply = (setter) => setter((curr) => {
      if (!curr?.goals) return curr;
      const goals = curr.goals.map((g) => (g.id === goal.id ? { ...g, isCompleted: completed, completedAt: completed ? new Date().toISOString() : null } : g));
      const completedCount = goals.filter((g) => g.isCompleted).length;
      return { ...curr, goals, stats: { ...curr.stats, total: goals.length, completed: completedCount, remaining: Math.max(0, goals.length - completedCount) } };
    });
    if (goal.type === 'daily') apply(setDaily); else apply(setWeekly);
    try {
      const result = await goalApi.setCompletion(activeRoom.id, goal.id, completed);
      if (completed) {
        toast(`+${goal.xp} XP earned!`, 'success');
        if (result?.unlockedAchievements?.length) celebrate(result.unlockedAchievements);
      }
      const patch = (setter) => setter((curr) => {
        if (!curr?.goals || !result?.goal) return curr;
        return { ...curr, goals: curr.goals.map((g) => (g.id === goal.id ? { ...g, ...result.goal } : g)) };
      });
      if (goal.type === 'daily') patch(setDaily); else patch(setWeekly);
      Promise.all([refreshRooms(), load()]).catch(() => {});
    } catch (err) {
      setDaily(prev.daily);
      setWeekly(prev.weekly);
      toast(err.message, 'error');
    } finally {
      setBusyGoal(null);
    }
  }

  async function saveGoal(payload) {
    setSaving(true);
    try {
      if (editingGoal) await goalApi.update(activeRoom.id, editingGoal.id, payload);
      else await goalApi.create(activeRoom.id, payload);
      toast(editingGoal ? 'Goal updated' : 'Goal created', 'success');
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function removeGoal(goal) {
    try {
      await goalApi.archive(activeRoom.id, goal.id);
      toast('Goal removed', 'info');
      await load();
    } catch (err) { toast(err.message, 'error'); }
  }

  if (!roomLoading && !activeRoom) {
    return (
      <div className="glass-strong p-10 text-center max-w-lg mx-auto mt-16">
        <Users className="w-12 h-12 text-sky-400 mx-auto mb-4" />
        <h1 className="font-display text-2xl font-bold">No rooms yet</h1>
        <p className="text-slate-400 mt-2 text-sm">Create a room to start tracking goals or join your friends.</p>
        <button onClick={() => navigate('/rooms')} className="btn-primary mt-6">Go to Rooms <ArrowRight className="w-4 h-4" /></button>
      </div>
    );
  }

  if (loading && !dashboard) {
    return <div className="space-y-6 animate-pulse">
      <div className="h-32 rounded-2xl bg-white/[0.04]" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[1,2,3,4].map((i) => <div key={i} className="h-28 rounded-2xl bg-white/[0.04]" />)}</div>
      <div className="grid lg:grid-cols-3 gap-6"><div className="lg:col-span-2 h-96 rounded-2xl bg-white/[0.04]" /><div className="h-96 rounded-2xl bg-white/[0.04]" /></div>
    </div>;
  }

  if (error) {
    return (
      <div className="glass-strong p-8 text-center max-w-lg mx-auto mt-12">
        <p className="text-rose-400">{error}</p>
        <button onClick={load} className="btn-secondary mt-5"><RefreshCw className="w-4 h-4" /> Retry</button>
      </div>
    );
  }

  const me = dashboard?.me;
  const streak = overview?.streak;
  const canEditDaily = daily?.editWindow?.canEdit;
  const unlockedAchievements = (overview?.achievements || []).filter((a) => a.unlocked).length;

  return (
    <div className="space-y-6 sm:space-y-8">
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden glass-strong p-6 sm:p-8">
        <div className="absolute -right-20 -top-24 w-72 h-72 rounded-full bg-sky-500/20 blur-[90px] pointer-events-none" />
        <div className="absolute right-24 -bottom-32 w-64 h-64 rounded-full bg-purple-600/20 blur-[90px] pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-sky-400 font-semibold">
              {activeRoom?.type === 'personal' ? 'Personal space' : 'Room dashboard'} · {dashboard?.room?.name}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold mt-2">{greet()}, <span className="gradient-text">{user?.fullName?.split(' ')[0] || 'Builder'}</span></h1>
            <p className="text-slate-400 text-sm mt-2">
              {daily?.stats?.completed === daily?.stats?.total && daily?.stats?.total > 0
                ? 'All daily goals complete. Streak secured — unstoppable!'
                : `${daily?.stats?.completed || 0} of ${daily?.stats?.total || 0} daily goals done today. Every check counts.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="glass px-3 py-2 text-xs text-slate-300 inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-purple-400" /> {dashboard?.room?.memberCount || 1} member{dashboard?.room?.memberCount !== 1 ? 's' : ''}
            </span>
            <Link to="/goals" className="btn-primary py-2.5 text-sm">Manage goals <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </div>
      </motion.section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={Zap} color="text-purple-400" bg="bg-purple-500/10" label="Total XP" value={overview?.totalXp ?? me?.totalXp ?? 0}
          sub={`${me?.roomXp ?? 0} XP in this room`} />
        <StatCard icon={Flame} color="text-orange-400" bg="bg-orange-500/10" label="Current streak" value={streak?.currentStreak ?? me?.currentStreak ?? 0}
          sub={`Best: ${streak?.longestStreak ?? me?.longestStreak ?? 0} days`} />
        <StatCard icon={Snowflake} color="text-sky-400" bg="bg-sky-500/10" label="Streak freezes" value={streak?.freezeBalance ?? me?.freezeBalance ?? 0}
          sub="1 earned per 7 active days" />
        <StatCard icon={Award} color="text-emerald-400" bg="bg-emerald-500/10" label="Achievements" value={`${unlockedAchievements}/${overview?.achievements?.length || 7}`}
          sub={`${streak?.totalActiveDays ?? 0} total active days`} />
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
          className="lg:col-span-2 glass p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-xl font-bold flex items-center gap-2"><Target className="w-5 h-5 text-sky-400" /> Today&apos;s daily goals</h2>
              <p className="text-xs text-slate-500 mt-1">Resets at local midnight · {daily?.editWindow?.timezone}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => { setEditingGoal(null); setModalType('daily'); }} disabled={!canEditDaily}
                className="btn-primary py-2 px-3.5 text-xs disabled:opacity-40" title={canEditDaily ? 'Add daily goal' : 'Edit window closed'}>
                <Plus className="w-4 h-4" /> Add goal
              </button>
              <Link to="/goals" className="btn-secondary py-2 px-3 text-xs">All goals</Link>
            </div>
          </div>

          <div className="mb-5">
            <ProgressBar value={daily?.stats?.completed || 0} max={daily?.stats?.total || 0} showLabel />
          </div>

          {!canEditDaily && (
            <div className="mb-4 flex items-center gap-2 text-xs text-amber-300/90 bg-amber-500/10 border border-amber-400/20 rounded-xl px-3.5 py-2.5">
              <Clock className="w-4 h-4 shrink-0" />
              <span>Daily editing opens between 10 PM and 5 AM ({countdownLabel(daily?.editWindow?.nextChangeAt)}). Checkboxes stay available anytime.</span>
            </div>
          )}

          <div className="space-y-2.5">
            {daily?.goals?.length ? daily.goals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} busy={busyGoal === goal.id}
                onToggle={(completed) => toggleGoal(goal, completed)}
                onEdit={(g) => { setEditingGoal(g); setModalType('daily'); }}
                onArchive={removeGoal} canEditDefinition={canEditDaily} />
            )) : (
              <div className="text-center py-10 text-slate-500">
                <Target className="w-9 h-9 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No daily goals in this room yet.</p>
                <button onClick={() => { setEditingGoal(null); setModalType('daily'); }} disabled={!canEditDaily}
                  className="btn-secondary mt-4 text-xs">Add your first goal</button>
              </div>
            )}
          </div>
        </motion.section>

        <div className="space-y-6">
          <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14 }}
            className="glass p-5 sm:p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display text-xl font-bold flex items-center gap-2"><Users className="w-5 h-5 text-purple-400" /> Room progress</h2>
              <Link to="/leaderboard" className="text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1">Leaderboard <ArrowRight className="w-3 h-3" /></Link>
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mb-5"><Lock className="w-3 h-3" /> Goal details stay private — only counts & streaks are shared</p>

            <div className="space-y-4">
              {dashboard?.members?.map((member) => (
                <div key={member.userId} className={`rounded-xl p-3.5 border transition ${
                  member.userId === user.id ? 'bg-sky-500/[0.08] border-sky-400/25' : 'bg-white/[0.03] border-white/[0.06]'
                }`}>
                  <div className="flex items-center gap-3">
                    <Avatar name={member.fullName} color={member.avatarColor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{member.fullName} {member.userId === user.id && <span className="text-[11px] text-sky-400 font-normal">(you)</span>}</p>
                      <p className="text-[11px] text-slate-400">{member.todayCompleted}/{member.dailyTotal} today · {member.roomXp} XP</p>
                    </div>
                    <StreakBadge value={member.currentStreak} size="sm" />
                  </div>
                  <div className="mt-2.5"><ProgressBar value={member.todayCompleted} max={member.dailyTotal} height="h-1.5"
                    color={member.userId === user.id ? 'gradient' : 'purple'} /></div>
                </div>
              ))}
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="glass p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold flex items-center gap-2"><Sparkles className="w-5 h-5 text-emerald-400" /> Weekly goals</h2>
              <button onClick={() => { setEditingGoal(null); setModalType('weekly'); }} className="btn-ghost text-sky-400 text-xs">
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
            <ProgressBar value={weekly?.stats?.completed || 0} max={weekly?.stats?.total || 0} color="green" height="h-1.5" />
            <div className="space-y-2 mt-4">
              {weekly?.goals?.length ? weekly.goals.slice(0, 3).map((goal) => (
                <GoalCard key={goal.id} goal={goal} busy={busyGoal === goal.id}
                  onToggle={(completed) => toggleGoal(goal, completed)}
                  onEdit={(g) => { setEditingGoal(g); setModalType('weekly'); }}
                  onArchive={removeGoal} />
              )) : <p className="text-xs text-slate-500 py-2">Set a big weekly mission and claim up to 200 XP.</p>}
            </div>
          </motion.section>
        </div>
      </div>

      <section className="glass p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-400" /> Achievements</h2>
          <span className="text-xs text-slate-500">{unlockedAchievements} unlocked</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {(overview?.achievements || []).map((achievement) => (
            <div key={achievement.id} className={`rounded-xl border p-3.5 transition ${
              achievement.unlocked
                ? 'bg-gradient-to-br from-sky-500/10 to-purple-500/10 border-sky-400/25'
                : 'bg-white/[0.02] border-white/[0.06] opacity-55'
            }`}>
              <Award className={`w-5 h-5 mb-2 ${achievement.unlocked ? 'text-amber-400' : 'text-slate-600'}`} />
              <p className="text-xs font-semibold text-white">{achievement.label}</p>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{achievement.description}</p>
              <p className={`text-[10px] font-semibold mt-2 ${achievement.unlocked ? 'text-purple-300' : 'text-slate-500'}`}>+{achievement.xpReward} XP</p>
            </div>
          ))}
        </div>
      </section>

      <GoalFormModal open={Boolean(modalType)} onClose={() => { setModalType(null); setEditingGoal(null); }}
        goal={editingGoal} type={modalType || 'daily'} onSubmit={saveGoal} saving={saving} />
    </div>
  );
}

function StatCard({ icon: Icon, color, bg, label, value, sub }) {
  return (
    <motion.div whileHover={{ y: -3 }} className="glass card-hover p-4 sm:p-5">
      <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center mb-3`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">{label}</p>
      <p className="font-display text-2xl sm:text-3xl font-bold text-white mt-1 flex items-center gap-1.5">
        {value}
        {label === 'Total XP' && <span className="text-xs text-purple-400 font-semibold">XP</span>}
      </p>
      <p className="text-[11px] text-slate-500 mt-1 truncate">{sub}</p>
    </motion.div>
  );
}
