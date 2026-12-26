import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User, Flame, Zap, Snowflake, Award, LogOut, Save, Loader2, Pencil,
  Clock, History, ShieldCheck, CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAchievements } from '../context/AchievementContext.jsx';
import { userApi } from '../api/client.js';
import { AMBITIONS, COMMON_TIMEZONES, GENDERS, formatDate, formatDateTime } from '../utils/format.js';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const { toast } = useToast();
  const { celebrate, markReady } = useAchievements();
  const navigate = useNavigate();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    gender: user?.gender || 'prefer-not-to-say',
    dateOfBirth: user?.dateOfBirth ? new Date(user.dateOfBirth).toISOString().slice(0, 10) : '',
    ambition: user?.ambition || "I don't know yet",
    timezone: user?.timezone || 'UTC'
  });
  const [overview, setOverview] = useState(null);
  const [xpHistory, setXpHistory] = useState([]);
  const [freezeHistory, setFreezeHistory] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [ov, xp, freezes] = await Promise.all([
        userApi.overview(), userApi.xpHistory(), userApi.streakHistory()
      ]);
      setOverview(ov);
      setXpHistory(xp.history);
      setFreezeHistory(freezes.history);
      celebrate(ov.achievements, { silent: true });
      markReady();
    } catch (err) { setError(err.message); }
  }, [celebrate, markReady]);

  useEffect(() => { load(); }, [load]);

  function startEditing() {
    setForm({
      fullName: user?.fullName || '',
      gender: user?.gender || 'prefer-not-to-say',
      dateOfBirth: user?.dateOfBirth ? String(user.dateOfBirth).slice(0, 10) : '',
      ambition: user?.ambition || "I don't know yet",
      timezone: user?.timezone || 'UTC'
    });
    setError('');
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setError('');
  }

  async function save(e) {
    e.preventDefault();
    setError('');
    if (form.fullName.trim().length < 2) return setError('Enter your full name');
    setSaving(true);
    try {
      const { user: updated } = await userApi.updateProfile({ ...form, fullName: form.fullName.trim() });
      updateUser(updated);
      setEditing(false);
      toast('Profile saved', 'success');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  const display = {
    fullName: user?.fullName || '—',
    dateOfBirth: user?.dateOfBirth ? formatDate(`${String(user.dateOfBirth).slice(0, 10)}T12:00:00Z`) : '—',
    gender: GENDERS.find((g) => g.value === user?.gender)?.label || 'Prefer not to say',
    ambition: user?.ambition || "I don't know yet",
    timezone: user?.timezone || 'UTC'
  };

  return (
    <div className="space-y-7">
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-[0.2em] text-sky-400 font-semibold">Your identity</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Profile & settings</h1>
        <p className="text-slate-400 text-sm mt-1">Your personal details and achievements stay yours.</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 glass p-5 sm:p-7 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h2 className="font-display text-xl font-bold flex items-center gap-2"><User className="w-5 h-5 text-sky-400 shrink-0" /> Profile details</h2>
            {!editing && (
              <button onClick={startEditing} className="btn-secondary py-2 px-3 text-xs">
                <Pencil className="w-3.5 h-3.5" /> Edit profile
              </button>
            )}
          </div>

          {editing ? (
            <form onSubmit={save} className="space-y-5">
              <div>
                <label className="label" htmlFor="p-name">Full name</label>
                <input id="p-name" className="input-field" value={form.fullName} maxLength={80}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })} autoFocus />
              </div>
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="label" htmlFor="p-dob">Date of birth</label>
                  <input id="p-dob" type="date" className="input-field" value={form.dateOfBirth}
                    max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="p-gender">Gender</label>
                  <select id="p-gender" className="input-field" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    {GENDERS.map((g) => <option key={g.value} value={g.value} className="bg-[#0d1020]">{g.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="p-ambition">Ambition</label>
                <input id="p-ambition" className="input-field" value={form.ambition} maxLength={200}
                  onChange={(e) => setForm({ ...form, ambition: e.target.value })} />
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {AMBITIONS.slice(0, 4).map((a) => (
                    <button type="button" key={a} onClick={() => setForm({ ...form, ambition: a })}
                      className="text-[11px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-slate-400 hover:text-white">{a}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label" htmlFor="p-tz">Timezone <span className="normal-case font-normal text-slate-500">(daily reset & 10 PM – 5 AM edit window)</span></label>
                <select id="p-tz" className="input-field" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
                  {COMMON_TIMEZONES.map((tz) => <option key={tz} value={tz} className="bg-[#0d1020]">{tz}</option>)}
                </select>
              </div>
              {error && <p className="text-sm text-rose-400">{error}</p>}
              <div className="flex flex-wrap justify-end gap-3 pt-1">
                <button type="button" onClick={cancelEditing} className="btn-secondary w-full sm:w-auto">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary w-full sm:w-auto">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save changes</>}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-5">
                <Detail label="Full name" value={display.fullName} />
                <Detail label="Date of birth" value={display.dateOfBirth} />
                <Detail label="Gender" value={display.gender} />
                <Detail label="Timezone" value={display.timezone} />
                <div className="sm:col-span-2">
                  <Detail label="Ambition" value={display.ambition} />
                </div>
              </div>
              {error && <p className="text-sm text-rose-400">{error}</p>}
            </div>
          )}

          <div className="glass px-4 py-3 mt-5 flex flex-wrap items-center gap-2.5 text-xs text-slate-400 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="min-w-0 break-all">Email: <span className="text-slate-200 font-medium">{user?.email}</span> · Never shared with room members</span>
          </div>
        </motion.section>

        <div className="space-y-6 min-w-0">
          <section className="glass p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold mb-5">Your stats</h2>
            <div className="space-y-3">
              <StatRow icon={Zap} color="text-purple-400" label="Total XP" value={overview?.totalXp ?? 0} />
              <StatRow icon={Flame} color="text-orange-400" label="Current streak" value={`${overview?.streak?.currentStreak ?? 0} days`} />
              <StatRow icon={Award} color="text-amber-400" label="Longest streak" value={`${overview?.streak?.longestStreak ?? 0} days`} />
              <StatRow icon={Snowflake} color="text-sky-400" label="Streak freezes" value={overview?.streak?.freezeBalance ?? 0} />
              <StatRow icon={CheckCircle2} color="text-emerald-400" label="Active days" value={overview?.streak?.totalActiveDays ?? 0} />
            </div>
          </section>

          <section className="glass p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2"><Award className="w-5 h-5 text-amber-400 shrink-0" /> Achievements</h2>
            <div className="space-y-2.5">
              {(overview?.achievements || []).map((a) => (
                <div key={a.id} className={`flex flex-wrap items-center gap-3 rounded-xl px-3 py-2.5 border ${
                  a.unlocked ? 'bg-emerald-500/[0.07] border-emerald-400/25' : 'bg-white/[0.02] border-white/[0.06] opacity-55'
                }`}>
                  <Award className={`w-4 h-4 shrink-0 ${a.unlocked ? 'text-amber-400' : 'text-slate-600'}`} />
                  <div className="flex-1 min-w-0 basis-[140px]">
                    <p className="text-xs font-semibold text-white break-words">{a.label}</p>
                    <p className="text-[10px] text-slate-400">{a.description}</p>
                    <p className={`text-[10px] font-semibold mt-0.5 ${a.unlocked ? 'text-purple-300' : 'text-slate-500'}`}>+{a.xpReward} XP reward</p>
                  </div>
                  <span className={`text-[10px] font-semibold shrink-0 ${a.unlocked ? 'text-emerald-300' : 'text-slate-600'}`}>
                    {a.unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="glass p-5 sm:p-6 min-w-0">
          <h2 className="font-display text-lg font-bold flex items-center gap-2 mb-4"><History className="w-5 h-5 text-purple-400 shrink-0" /> XP transactions</h2>
          <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
            {xpHistory.length ? xpHistory.map((tx) => (
              <div key={tx._id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-200 capitalize break-words">{tx.source} goal completed</p>
                  <p className="text-slate-500 mt-0.5 flex items-center gap-1 flex-wrap"><Clock className="w-3 h-3 shrink-0" /> {formatDateTime(tx.createdAt)} · period {tx.periodKey}</p>
                </div>
                <span className="font-display font-bold text-purple-300 shrink-0">+{tx.xp} XP</span>
              </div>
            )) : <p className="text-sm text-slate-500 py-6 text-center">Complete goals to see your XP ledger.</p>}
          </div>
        </section>

        <section className="glass p-5 sm:p-6 min-w-0">
          <h2 className="font-display text-lg font-bold flex items-center gap-2 mb-4"><Snowflake className="w-5 h-5 text-sky-400 shrink-0" /> Streak freeze ledger</h2>
          <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
            {freezeHistory.length ? freezeHistory.map((f) => (
              <div key={f._id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className={`font-semibold ${f.type === 'earn' ? 'text-sky-300' : 'text-amber-300'}`}>
                    {f.type === 'earn' ? `Earned at ${f.milestone}-day milestone` : 'Used to protect a missed day'}
                  </p>
                  <p className="text-slate-500 mt-0.5">{formatDate(`${f.dateKey}T12:00:00Z`)}</p>
                </div>
                <span className={`font-display font-bold shrink-0 ${f.type === 'earn' ? 'text-sky-300' : 'text-amber-300'}`}>
                  {f.type === 'earn' ? '+1' : '-1'}
                </span>
              </div>
            )) : <p className="text-sm text-slate-500 py-6 text-center">Reach a 7-day streak to earn your first freeze.</p>}
          </div>
        </section>
      </div>

      <section className="glass p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold flex items-center gap-2"><LogOut className="w-5 h-5 text-rose-400 shrink-0" /> Sign out</h2>
          <p className="text-xs text-slate-400 mt-1">You can log back in anytime. Your progress stays saved.</p>
        </div>
        <button onClick={() => { logout(); navigate('/login'); }}
          className="btn-secondary w-full sm:w-auto text-rose-300 hover:text-rose-200 shrink-0">
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </section>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="label mb-1">{label}</p>
      <p className="text-sm text-white font-medium break-words">{value}</p>
    </div>
  );
}

function StatRow({ icon: Icon, color, label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3.5 py-3">
      <span className="text-xs text-slate-400 flex items-center gap-2 min-w-0"><Icon className={`w-4 h-4 ${color} shrink-0`} /> <span className="truncate">{label}</span></span>
      <span className="font-display font-bold text-white shrink-0">{value}</span>
    </div>
  );
}
