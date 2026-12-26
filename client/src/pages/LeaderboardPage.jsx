import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Crown, Flame, Zap, Snowflake, Target, RefreshCw, Users, ArrowRight } from 'lucide-react';
import { useRoom } from '../context/RoomContext.jsx';
import { roomApi } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { StreakBadge, FreezeBadge, XpBadge } from '../components/Badges.jsx';

const PODIUM_STYLE = {
  1: { ring: 'border-amber-400/50 shadow-[0_0_35px_-10px_rgba(251,191,36,0.6)]', badge: 'text-amber-300', label: 'Champion', height: 'pt-8' },
  2: { ring: 'border-slate-300/30', badge: 'text-slate-300', label: 'Runner-up', height: 'pt-4' },
  3: { ring: 'border-orange-400/30', badge: 'text-orange-300', label: 'Contender', height: 'pt-1' }
};

export default function LeaderboardPage() {
  const { activeRoom } = useRoom();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeRoom?.id) return;
    setLoading(true);
    setError('');
    try { setData(await roomApi.leaderboard(activeRoom.id)); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [activeRoom?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <div className="h-96 rounded-2xl bg-white/[0.04] animate-pulse" />;
  if (error) return <div className="glass p-8 text-center text-rose-400">{error} <button onClick={load} className="btn-secondary ml-4"><RefreshCw className="w-4 h-4" /></button></div>;

  const rows = data?.leaderboard || [];
  const podium = [rows[1], rows[0], rows[2]].filter(Boolean);

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-amber-400 font-semibold">{activeRoom?.name}</p>
          <h1 className="font-display text-3xl font-bold mt-1 flex items-center gap-3"><Trophy className="w-8 h-8 text-amber-400" /> Room leaderboard</h1>
          <p className="text-slate-400 text-sm mt-1">XP earned in this room only. Streaks reflect your personal consistency.</p>
        </div>
        <Link to="/rooms" className="btn-secondary self-start sm:self-auto"><Users className="w-4 h-4" /> Switch room <ArrowRight className="w-4 h-4" /></Link>
      </div>

      {podium.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:gap-5 items-end max-w-3xl mx-auto pt-4">
          {podium.map((member) => {
            const style = PODIUM_STYLE[member.rank];
            return (
              <motion.div key={member.userId} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: member.rank * 0.08 }} className={`glass ${style.height} p-3 sm:p-6 text-center border ${style.ring} min-w-0`}>
                <div className="flex justify-center relative mb-3">
                  <Avatar name={member.fullName} color={member.avatarColor} size={member.rank === 1 ? 'lg' : 'md'} ring={member.rank === 1} />
                  {member.rank === 1 && <Crown className="w-5 h-5 text-amber-400 absolute -top-3 right-1/4" />}
                </div>
                <p className={`font-display text-2xl font-bold ${style.badge}`}>#{member.rank}</p>
                <p className="text-[10px] uppercase tracking-widest text-slate-500">{style.label}</p>
                <p className="font-display text-sm sm:text-base font-semibold text-white truncate mt-2">{member.fullName}</p>
                <p className="font-display text-lg sm:text-xl font-bold text-purple-300 mt-2 inline-flex items-center gap-1">
                  <Zap className="w-4 h-4 text-purple-400" /> {member.roomXp}
                </p>
                <div className="flex justify-center mt-2"><StreakBadge value={member.currentStreak} size="sm" /></div>
              </motion.div>
            );
          })}
        </div>
      )}

      <div className="glass overflow-hidden">
        <div className="hidden sm:grid grid-cols-12 gap-3 px-6 py-3.5 border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
          <span className="col-span-1">Rank</span>
          <span className="col-span-4">Member</span>
          <span className="col-span-2">Today</span>
          <span className="col-span-2">Streak</span>
          <span className="col-span-1">Freezes</span>
          <span className="col-span-2 text-right">Room XP</span>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {rows.map((member) => (
            <div key={member.userId} className="flex flex-wrap sm:grid sm:grid-cols-12 gap-3 items-center px-4 sm:px-6 py-4 hover:bg-white/[0.03] transition">
              <div className="w-8 sm:w-auto font-display text-lg font-bold text-slate-400 shrink-0">#{member.rank}</div>
              <div className="flex-1 sm:flex-none sm:col-span-4 flex items-center gap-3">
                <Avatar name={member.fullName} color={member.avatarColor} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{member.fullName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{member.role === 'owner' ? 'Room owner' : 'Member'} · {member.todayXp} XP today</p>
                </div>
                <div className="sm:hidden shrink-0"><XpBadge value={member.roomXp} size="sm" /></div>
              </div>
              <div className="w-full sm:w-auto sm:col-span-2 flex items-center justify-between sm:block gap-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-300 mb-0 sm:mb-1">
                  <Target className="w-3.5 h-3.5 text-sky-400" /> {member.todayCompleted}/{member.dailyTotal}
                </div>
                <div className="flex-1 sm:hidden"><ProgressBar value={member.todayCompleted} max={member.dailyTotal} height="h-1" /></div>
                <div className="hidden sm:block"><ProgressBar value={member.todayCompleted} max={member.dailyTotal} height="h-1" /></div>
              </div>
              <div className="sm:col-span-2 flex items-center gap-2">
                <StreakBadge value={member.currentStreak} size="sm" />
                <span className="text-[11px] text-slate-500 hidden md:inline">best {member.longestStreak}</span>
              </div>
              <div className="sm:col-span-1"><FreezeBadge value={member.freezeBalance} size="sm" /></div>
              <div className="hidden sm:block sm:col-span-2 text-right"><XpBadge value={member.roomXp} size="sm" /></div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 glass px-5 py-4">
        <span className="inline-flex items-center gap-1.5"><Flame className="w-4 h-4 text-orange-400" /> 1 active day = 1 streak day</span>
        <span className="inline-flex items-center gap-1.5"><Snowflake className="w-4 h-4 text-sky-400" /> 7 consecutive active days = 1 freeze</span>
        <span className="inline-flex items-center gap-1.5"><Zap className="w-4 h-4 text-purple-400" /> XP capped at 50/day · 200/week per goal</span>
      </div>
    </div>
  );
}
