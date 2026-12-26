import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Flame, Snowflake, Zap, Trophy, Users, Target, Check, Plus, Trash2,
  ArrowRight, ArrowLeft, Loader2, Sparkles, Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useRoom } from '../context/RoomContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { userApi, goalApi, roomApi } from '../api/client.js';
import { AMBITIONS, COMMON_TIMEZONES, DIFFICULTY_META, GENDERS, previewXp } from '../utils/format.js';

const WALKTHROUGH = [
  {
    icon: Target, accent: 'from-sky-400 to-blue-600',
    title: 'Set daily & weekly goals',
    text: 'Daily goals reset every local midnight and can be crafted during your 10 PM – 5 AM edit window. Weekly goals run Monday to Sunday and can be shaped anytime.',
    demo: 'goals'
  },
  {
    icon: Flame, accent: 'from-orange-400 to-rose-500',
    title: 'Build streaks & earn freezes',
    text: 'Completing at least one daily goal keeps your streak alive. Every 7 consecutive active days earns a streak freeze that automatically shields one missed day.',
    demo: 'streak'
  },
  {
    icon: Zap, accent: 'from-purple-400 to-fuchsia-600',
    title: 'XP that matches your effort',
    text: 'Harder goals and bigger time commitments earn more XP — up to 50 XP per daily goal and 200 XP per weekly goal. All XP is calculated securely on the server.',
    demo: 'xp'
  },
  {
    icon: Users, accent: 'from-emerald-400 to-teal-600',
    title: 'Compete in private rooms',
    text: 'Invite friends with shareable links, switch between rooms, and climb room leaderboards. Your goal descriptions stay private — only completion counts and streaks are shared.',
    demo: 'social'
  }
];

const blankGoal = () => ({ title: '', difficulty: 'medium', estimatedMinutes: 30 });

export default function OnboardingPage() {
  const { user, updateUser } = useAuth();
  const { refreshRooms, selectRoom } = useRoom();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const invite = params.get('invite');

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [slide, setSlide] = useState(0);
  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    gender: user?.gender || 'prefer-not-to-say',
    dateOfBirth: user?.dateOfBirth ? new Date(user.dateOfBirth).toISOString().slice(0, 10) : '',
    ambition: user?.ambition || "I don't know yet",
    timezone: user?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  });
  const [drafts, setDrafts] = useState([blankGoal()]);
  const [existingGoals, setExistingGoals] = useState([]);
  const [personalRoomId, setPersonalRoomId] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { roomId } = await userApi.personalRoom();
        if (!active || !roomId) return;
        setPersonalRoomId(roomId);
        const data = await goalApi.list(roomId, 'daily');
        if (active) setExistingGoals(data.goals);
      } catch { /* ignore */ }
    }
    load();
    return () => { active = false; };
  }, []);

  async function saveProfile() {
    setError('');
    if (profile.fullName.trim().length < 2) return setError('Please enter your full name');
    if (!profile.dateOfBirth) return setError('Please enter your date of birth');
    if (new Date(profile.dateOfBirth) > new Date()) return setError('Date of birth cannot be in the future');
    setBusy(true);
    try {
      const { user: updated } = await userApi.updateProfile({
        ...profile,
        fullName: profile.fullName.trim(),
        dateOfBirth: profile.dateOfBirth
      });
      updateUser(updated);
      setStep(1);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function saveGoals() {
    setError('');
    const existingTitles = new Set(existingGoals.map((g) => g.title.trim().toLowerCase()));
    const valid = drafts
      .map((g) => ({ ...g, title: g.title.trim() }))
      .filter((g) => g.title.length >= 2 && !existingTitles.has(g.title.toLowerCase()));
    if (existingGoals.length === 0 && valid.length === 0) {
      return setError('Add at least one daily goal to get started');
    }
    setBusy(true);
    try {
      if (valid.length) {
        await userApi.addOnboardingGoals(valid);
      }
      const data = await goalApi.list(personalRoomId, 'daily');
      setExistingGoals(data.goals);
      setDrafts([blankGoal()]);
      setStep(2);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function finish() {
    setBusy(true);
    setError('');
    try {
      const { user: updated } = await userApi.completeOnboarding();
      updateUser(updated);
      await refreshRooms();
      toast('You’re in. Let’s build your life!', 'success');
      if (invite) {
        try {
          const { room } = await roomApi.join(invite);
          await refreshRooms();
          selectRoom(room.id);
          navigate('/');
        } catch (err) {
          toast(`Onboarding complete. Could not join room: ${err.message}`, 'error');
          navigate('/rooms');
        }
      } else navigate('/');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen grid-bg flex flex-col items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-neon-gradient flex items-center justify-center shadow-glow"><Flame className="w-5 h-5 text-white" /></div>
            <span className="font-display font-bold text-lg">BUILD<span className="gradient-text">YOUR</span>LIFE</span>
          </div>
          <span className="text-xs uppercase tracking-widest text-slate-500">Step {step + 1} of 3</span>
        </div>

        <div className="flex gap-2 mb-8">
          {['Your profile', 'Daily goals', 'How it works'].map((label, i) => (
            <div key={label} className="flex-1">
              <div className={`h-1 rounded-full transition-all duration-500 ${i <= step ? 'bg-neon-gradient' : 'bg-white/10'}`} />
              <p className={`text-[11px] mt-2 ${i <= step ? 'text-slate-200' : 'text-slate-600'}`}>{label}</p>
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.28 }} className="glass-strong p-6 sm:p-9 shadow-2xl">
            {step === 0 && (
              <div>
                <div className="mb-7">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
                    <Sparkles className="w-3.5 h-3.5" /> Tell us who you’re becoming
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold mt-2">Let’s build your foundation</h1>
                  <p className="text-slate-400 text-sm mt-1.5">This personalizes your experience. Your details are never shown to other room members.</p>
                </div>

                <div className="space-y-5">
                  <div>
                    <label className="label" htmlFor="ob-name">Full name</label>
                    <input id="ob-name" className="input-field" placeholder="Alex Morgan" value={profile.fullName}
                      onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} maxLength={80} />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <span className="label">Gender</span>
                      <div className="grid grid-cols-2 gap-2">
                        {GENDERS.map((g) => (
                          <button key={g.value} type="button" onClick={() => setProfile({ ...profile, gender: g.value })}
                            className={`rounded-xl px-3 py-2.5 text-xs font-medium border transition ${
                              profile.gender === g.value ? 'bg-sky-500/15 border-sky-400/40 text-sky-200' : 'bg-white/[0.03] border-white/10 text-slate-400'
                            }`}>{g.label}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="label" htmlFor="ob-dob">Date of birth</label>
                      <input id="ob-dob" type="date" className="input-field" value={profile.dateOfBirth}
                        max={new Date().toISOString().slice(0, 10)} onChange={(e) => setProfile({ ...profile, dateOfBirth: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <span className="label">What do you want to become?</span>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {AMBITIONS.map((a) => (
                        <button key={a} type="button" onClick={() => setProfile({ ...profile, ambition: a })}
                          className={`rounded-full px-3 py-1.5 text-xs border transition ${
                            profile.ambition === a ? 'bg-purple-500/20 border-purple-400/50 text-purple-200' : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                          }`}>{a}</button>
                      ))}
                    </div>
                    <input className="input-field" placeholder="Or write your own ambition" value={profile.ambition}
                      onChange={(e) => setProfile({ ...profile, ambition: e.target.value })} maxLength={200} />
                  </div>
                  <div>
                    <label className="label" htmlFor="ob-tz">Timezone <span className="normal-case font-normal text-slate-500">(used for daily resets & edit window)</span></label>
                    <select id="ob-tz" className="input-field" value={profile.timezone} onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}>
                      {COMMON_TIMEZONES.map((tz) => <option key={tz} value={tz} className="bg-[#0d1020]">{tz}</option>)}
                    </select>
                  </div>
                </div>

                {error && <p className="text-sm text-rose-400 mt-4">{error}</p>}
                <div className="flex flex-wrap justify-end gap-3 mt-7">
                  <button onClick={saveProfile} disabled={busy} className="btn-primary">
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Continue to goals <ArrowRight className="w-4 h-4" /></>}
                  </button>
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <div className="mb-6">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-400">
                    <Target className="w-3.5 h-3.5" /> Your first daily commitments
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold mt-2">Define your daily goals</h1>
                  <p className="text-slate-400 text-sm mt-1.5">
                    Start with at least one. Pick difficulty and estimated effort — XP is calculated automatically (max 50 XP/goal).
                    Once onboarding ends, daily goals can only be edited between 10 PM and 5 AM local time.
                  </p>
                </div>

                {existingGoals.length > 0 && (
                  <div className="mb-5">
                    <p className="text-xs uppercase tracking-wider text-slate-500 mb-2">Already added ({existingGoals.length})</p>
                    <div className="space-y-2">
                      {existingGoals.map((g) => (
                        <div key={g.id} className="glass px-4 py-2.5 flex items-center justify-between text-sm">
                          <span className="text-slate-200 flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> {g.title}</span>
                          <span className="text-xs text-purple-300 font-semibold">+{g.xp} XP</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {drafts.map((draft, idx) => (
                    <div key={idx} className="glass p-4 space-y-3">
                      <div className="flex gap-2">
                        <input className="input-field flex-1" placeholder="e.g. Read 20 pages, Workout, Deep work 2h"
                          value={draft.title} maxLength={120}
                          onChange={(e) => setDrafts((all) => all.map((g, i) => i === idx ? { ...g, title: e.target.value } : g))} />
                        {drafts.length > 1 && (
                          <button type="button" onClick={() => setDrafts((all) => all.filter((_, i) => i !== idx))}
                            className="btn-ghost text-slate-500 hover:text-rose-400 px-2" aria-label="Remove draft">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex gap-1.5">
                          {Object.entries(DIFFICULTY_META).map(([key, meta]) => (
                            <button key={key} type="button" onClick={() => setDrafts((all) => all.map((g, i) => i === idx ? { ...g, difficulty: key } : g))}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                                draft.difficulty === key ? `${meta.bg} ${meta.color}` : 'bg-white/[0.03] border-white/10 text-slate-500'
                              }`}>{meta.label}</button>
                          ))}
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-400 ml-auto">
                          Effort
                          <input type="number" min="0" max="1440" step="15" value={draft.estimatedMinutes}
                            onChange={(e) => setDrafts((all) => all.map((g, i) => i === idx ? { ...g, estimatedMinutes: Number(e.target.value) } : g))}
                            className="w-20 rounded-lg bg-white/[0.06] border border-white/10 px-2 py-1 text-white text-center" />
                          min
                        </label>
                        <span className="text-xs font-semibold text-purple-300 inline-flex items-center gap-1">
                          <Zap className="w-3.5 h-3.5" /> +{previewXp('daily', draft.difficulty, draft.estimatedMinutes)} XP
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {drafts.length < 15 && (
                  <button type="button" onClick={() => setDrafts((all) => [...all, blankGoal()])}
                    className="btn-secondary mt-3 w-full sm:w-auto">
                    <Plus className="w-4 h-4" /> Add another goal
                  </button>
                )}

                {error && <p className="text-sm text-rose-400 mt-4">{error}</p>}
                <div className="flex flex-wrap justify-between gap-3 mt-7">
                  <button onClick={() => setStep(0)} className="btn-secondary"><ArrowLeft className="w-4 h-4" /> Back</button>
                  <button onClick={saveGoals} disabled={busy} className="btn-primary">
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Continue <ArrowRight className="w-4 h-4" /></>}
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Interactive walkthrough</span>
                  <span className="text-xs text-slate-500">{slide + 1} / {WALKTHROUGH.length}</span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div key={slide} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
                    <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${WALKTHROUGH[slide].accent} flex items-center justify-center shadow-glow mb-5`}>
                      {(() => { const Icon = WALKTHROUGH[slide].icon; return <Icon className="w-8 h-8 text-white" />; })()}
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold">{WALKTHROUGH[slide].title}</h1>
                    <p className="text-slate-400 mt-3 text-sm leading-relaxed max-w-xl">{WALKTHROUGH[slide].text}</p>
                    <WalkthroughDemo kind={WALKTHROUGH[slide].demo} />
                  </motion.div>
                </AnimatePresence>

                <div className="flex gap-1.5 mt-8">
                  {WALKTHROUGH.map((_, i) => (
                    <button key={i} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`}
                      className={`h-1.5 flex-1 rounded-full transition-all ${i === slide ? 'bg-neon-gradient' : 'bg-white/10'}`} />
                  ))}
                </div>

                {error && <p className="text-sm text-rose-400 mt-4">{error}</p>}
                <div className="flex flex-wrap justify-between gap-3 mt-7">
                  <button onClick={() => (slide > 0 ? setSlide(slide - 1) : setStep(1))} className="btn-secondary">
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  {slide < WALKTHROUGH.length - 1
                    ? <button onClick={() => setSlide(slide + 1)} className="btn-primary">Next <ArrowRight className="w-4 h-4" /></button>
                    : <button onClick={finish} disabled={busy} className="btn-primary">
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Sparkles className="w-4 h-4" /> Enter Build Your Life</>}
                      </button>}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function WalkthroughDemo({ kind }) {
  const [checked, setChecked] = useState([true, false, true]);
  const [showFreeze, setShowFreeze] = useState(true);

  if (kind === 'goals') {
    return (
      <div className="glass mt-6 p-4 space-y-2.5 max-w-md">
        {['Read 20 pages', 'Move for 30 minutes', 'Deep work session'].map((title, i) => (
          <button key={title} type="button" onClick={() => setChecked((v) => v.map((x, j) => j === i ? !x : x))}
            className="flex items-center gap-3 w-full text-left">
            <span className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition ${
              checked[i] ? 'bg-emerald-400 border-emerald-300' : 'border-white/25'
            }`}>{checked[i] && <Check className="w-3.5 h-3.5 text-void stroke-[3]" />}</span>
            <span className={`text-sm ${checked[i] ? 'text-slate-400 line-through' : 'text-white'}`}>{title}</span>
          </button>
        ))}
        <p className="text-[11px] text-slate-500 pt-1">Try clicking a checkbox — your progress updates instantly.</p>
      </div>
    );
  }
  if (kind === 'streak') {
    return (
      <div className="glass mt-6 p-5 max-w-md">
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-2 font-display font-bold text-orange-300"><Flame className="w-5 h-5" /> 7-day streak</span>
          <button onClick={() => setShowFreeze((v) => !v)} className="text-xs text-sky-300 hover:text-sky-200 underline">
            {showFreeze ? 'Hide freeze shield' : 'Show freeze shield'}
          </button>
        </div>
        <div className="flex gap-2">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className={`flex-1 h-9 rounded-lg flex items-center justify-center border text-xs ${
              i === 7 && showFreeze ? 'bg-sky-500/20 border-sky-400/40 text-sky-300' :
              i < 7 || i === 8 ? 'bg-orange-500/20 border-orange-400/35 text-orange-300' :
              'bg-white/[0.03] border-white/10 text-slate-600'
            }`}>
              {i === 7 && showFreeze ? <Snowflake className="w-4 h-4" /> : i < 7 || i === 8 ? <Check className="w-3.5 h-3.5" /> : '·'}
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-3">Day 8 is missed — your earned freeze protects the streak automatically.</p>
      </div>
    );
  }
  if (kind === 'xp') {
    return (
      <div className="glass mt-6 p-5 max-w-md space-y-3">
        {[
          { name: 'Easy · 30 min', xp: 13, pct: 26, color: 'from-emerald-400 to-teal-400' },
          { name: 'Medium · 60 min', xp: 32, pct: 64, color: 'from-sky-400 to-indigo-500' },
          { name: 'Hard · 120 min', xp: 50, pct: 100, color: 'from-purple-500 to-fuchsia-500' }
        ].map((row) => (
          <div key={row.name}>
            <div className="flex justify-between text-xs mb-1.5"><span className="text-slate-300">{row.name}</span>
              <span className="text-purple-300 font-semibold">+{row.xp} / 50 XP</span></div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${row.pct}%` }} transition={{ duration: 0.6 }}
                className={`h-full rounded-full bg-gradient-to-r ${row.color}`} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="glass mt-6 p-5 max-w-md space-y-2.5">
      {[
        { name: 'You', xp: 340, streak: 7, crown: true },
        { name: 'Sam', xp: 280, streak: 5 },
        { name: 'Riya', xp: 195, streak: 3 }
      ].map((row, i) => (
        <div key={row.name} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${row.crown ? 'bg-sky-500/10 border border-sky-400/25' : 'bg-white/[0.03]'}`}>
          <span className="w-6 text-sm font-display font-bold text-slate-500">{i + 1}</span>
          <div className="flex-1 text-sm font-semibold text-white flex items-center gap-1.5">
            {row.crown && <Trophy className="w-3.5 h-3.5 text-amber-400" />}{row.name}
          </div>
          <span className="text-xs text-orange-300 inline-flex items-center gap-1"><Flame className="w-3 h-3" />{row.streak}</span>
          <span className="text-xs text-purple-300 font-semibold">{row.xp} XP</span>
        </div>
      ))}
      <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1"><Lock className="w-3 h-3" /> Only counts & streaks are shared, never your goal text.</p>
    </div>
  );
}
