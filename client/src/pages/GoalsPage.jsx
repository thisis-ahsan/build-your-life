import { useCallback, useEffect, useState } from 'react';
import { Clock, Plus, Target, Sparkles, Zap, RefreshCw, Lock, CheckCircle2 } from 'lucide-react';
import { useRoom } from '../context/RoomContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { goalApi } from '../api/client.js';
import { useAchievements } from '../context/AchievementContext.jsx';
import GoalCard from '../components/GoalCard.jsx';
import GoalFormModal from '../components/GoalFormModal.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { countdownLabel } from '../utils/format.js';

export default function GoalsPage() {
  const { activeRoom } = useRoom();
  const { toast } = useToast();
  const { celebrate } = useAchievements();
  const [type, setType] = useState('daily');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyGoal, setBusyGoal] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeRoom?.id) return;
    setLoading(true);
    setError('');
    try {
      setData(await goalApi.list(activeRoom.id, type));
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [activeRoom?.id, type]);

  useEffect(() => { load(); }, [load]);

  async function toggle(goal, completed) {
    const previous = data;
    setBusyGoal(goal.id);
    setData((curr) => {
      if (!curr?.goals) return curr;
      const goals = curr.goals.map((g) => (g.id === goal.id ? { ...g, isCompleted: completed, completedAt: completed ? new Date().toISOString() : null } : g));
      const completedCount = goals.filter((g) => g.isCompleted).length;
      return { ...curr, goals, stats: { ...curr.stats, total: goals.length, completed: completedCount, remaining: Math.max(0, goals.length - completedCount) } };
    });
    try {
      const result = await goalApi.setCompletion(activeRoom.id, goal.id, completed);
      if (completed) {
        toast(`+${goal.xp} XP earned!`, 'success');
        if (result?.unlockedAchievements?.length) celebrate(result.unlockedAchievements);
      }
      if (result?.goal) {
        setData((curr) => curr?.goals ? ({ ...curr, goals: curr.goals.map((g) => (g.id === goal.id ? { ...g, ...result.goal } : g)) }) : curr);
      }
    } catch (err) {
      setData(previous);
      toast(err.message, 'error');
    } finally { setBusyGoal(null); }
  }

  async function save(payload) {
    setSaving(true);
    try {
      if (editingGoal) await goalApi.update(activeRoom.id, editingGoal.id, payload);
      else await goalApi.create(activeRoom.id, payload);
      toast(editingGoal ? 'Goal updated' : 'Goal created', 'success');
      await load();
    } finally { setSaving(false); }
  }

  async function remove(goal) {
    try {
      await goalApi.archive(activeRoom.id, goal.id);
      toast('Goal removed', 'info');
      await load();
    } catch (err) { toast(err.message, 'error'); }
  }

  const canEditDefinition = type === 'weekly' || Boolean(data?.editWindow?.canEdit);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-sky-400 font-semibold">{activeRoom?.name}</p>
          <h1 className="font-display text-3xl font-bold mt-1">Your goals</h1>
          <p className="text-slate-400 text-sm mt-1">Craft your routines, check them off, and watch the XP stack up.</p>
        </div>
        <button onClick={() => { setEditingGoal(null); setModalOpen(true); }} disabled={!canEditDefinition}
          className="btn-primary self-start sm:self-auto" title={canEditDefinition ? undefined : 'Daily edit window closed'}>
          <Plus className="w-4 h-4" /> New {type} goal
        </button>
      </div>

      <div className="flex items-center gap-2 border-b border-white/10 pb-1">
        {[
          { key: 'daily', label: 'Daily goals', icon: Target },
          { key: 'weekly', label: 'Weekly goals', icon: Sparkles }
        ].map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setType(key)}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all -mb-px whitespace-nowrap ${
              type === key ? 'border-sky-400 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {type === 'daily' && data?.editWindow && (
        <div className={`flex flex-wrap items-center gap-2.5 rounded-xl border px-4 py-3 text-xs ${
          data.editWindow.canEdit
            ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-300'
            : 'bg-amber-500/10 border-amber-400/25 text-amber-300'
        }`}>
          <Clock className="w-4 h-4 shrink-0" />
          <span className="font-medium">{data.editWindow.message}</span>
          <span className="text-slate-400 ml-auto">Local time {data.editWindow.localTime} · {data.editWindow.timezone}{data.editWindow.nextChangeAt ? ` · ${countdownLabel(data.editWindow.nextChangeAt)}` : ''}</span>
        </div>
      )}

      {type === 'weekly' && (
        <div className="flex items-center gap-2.5 rounded-xl border bg-purple-500/10 border-purple-400/25 text-purple-200 px-4 py-3 text-xs">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Weekly goals follow a Monday–Sunday cycle ({data?.periodKey || 'current week'}) and can be created, edited, or completed anytime.</span>
        </div>
      )}

      {error && (
        <div className="glass p-6 flex items-center justify-between text-rose-400"><span>{error}</span>
          <button onClick={load} className="btn-secondary text-xs"><RefreshCw className="w-4 h-4" /> Retry</button>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat label="Goals" value={data?.stats?.total ?? 0} />
        <MiniStat label="Completed" value={`${data?.stats?.completed ?? 0}/${data?.stats?.total ?? 0}`} />
        <MiniStat label="Progress" value={`${data?.stats?.percent ?? 0}%`} />
        <MiniStat label="Earned XP" value={`${data?.stats?.earnedXp ?? 0} / ${data?.stats?.totalXp ?? 0}`} icon />
      </div>

      <div className="glass p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold">{type === 'daily' ? 'Today’s checklist' : 'This week’s checklist'}</h2>
          {data?.stats?.total > 0 && data?.stats?.completed === data?.stats?.total && (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-lg px-3 py-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> All done!
            </span>
          )}
        </div>
        <div className="mb-5"><ProgressBar value={data?.stats?.completed || 0} max={data?.stats?.total || 0} showLabel /></div>

        <div className="space-y-2.5">
          {data?.goals?.length ? data.goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} busy={busyGoal === goal.id}
              onToggle={(completed) => toggle(goal, completed)}
              onEdit={(g) => { setEditingGoal(g); setModalOpen(true); }}
              onArchive={remove} canEditDefinition={canEditDefinition} />
          )) : !loading && (
            <div className="text-center py-12 text-slate-500">
              <Target className="w-10 h-10 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No {type} goals yet in this room.</p>
              <button onClick={() => { setEditingGoal(null); setModalOpen(true); }} disabled={!canEditDefinition}
                className="btn-secondary mt-4 text-xs"><Plus className="w-4 h-4" /> Create one</button>
            </div>
          )}
        </div>
      </div>

      <GoalFormModal open={modalOpen} onClose={() => { setModalOpen(false); setEditingGoal(null); }}
        goal={editingGoal} type={type} onSubmit={save} saving={saving} />
    </div>
  );
}

function MiniStat({ label, value, icon = false }) {
  return (
    <div className="glass px-4 py-3.5">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`font-display text-xl font-bold mt-1 flex items-center gap-1 ${icon ? 'text-purple-300' : 'text-white'}`}>
        {icon && <Zap className="w-4 h-4 text-purple-400" />}{value}
      </p>
    </div>
  );
}
