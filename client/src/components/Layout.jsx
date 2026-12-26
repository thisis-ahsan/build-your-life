import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Target, Users, Trophy, User, LogOut, Flame, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useRoom } from '../context/RoomContext.jsx';
import RoomSwitcher from './RoomSwitcher.jsx';
import Avatar from './Avatar.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/rooms', label: 'Rooms', icon: Users },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/profile', label: 'Profile', icon: User }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { activeRoom } = useRoom();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex grid-bg">
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-white/[0.07] bg-[#080a14]/80 backdrop-blur-2xl p-5 sticky top-0 h-screen">
        <button onClick={() => navigate('/')} className="flex items-center gap-3 mb-9 text-left">
          <div className="w-10 h-10 rounded-xl bg-neon-gradient flex items-center justify-center shadow-glow">
            <Flame className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-lg leading-tight tracking-tight">BUILD<span className="gradient-text">YOUR</span>LIFE</p>
            <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Level up together</p>
          </div>
        </button>

        <nav className="space-y-1.5 flex-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-sky-500/20 to-purple-500/10 border border-sky-400/25 text-white shadow-[inset_0_0_20px_rgba(56,189,248,0.08)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}>
              <Icon className="w-5 h-5" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="glass p-4 mb-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Current room</p>
          <p className="font-display font-semibold text-sm text-white truncate mt-1">{activeRoom?.name || 'Personal Space'}</p>
          <p className="text-xs text-slate-400 mt-0.5">{activeRoom?.type === 'personal' ? 'Private' : `${activeRoom?.memberCount || 1} members`}</p>
        </div>

        <div className="flex items-center gap-3 px-1">
          <Avatar name={user?.fullName || user?.email} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{user?.fullName || user?.email}</p>
            <p className="text-[11px] text-slate-500 truncate">{user?.timezone}</p>
          </div>
          <button onClick={handleLogout} className="btn-ghost px-2" title="Log out" aria-label="Log out">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#05060b]/80 backdrop-blur-xl px-4 sm:px-7 py-3.5 flex items-center justify-between gap-3">
          <div className="lg:hidden flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-neon-gradient flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-sm hidden sm:inline truncate">BUILD YOUR LIFE</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <RoomSwitcher />
            <div className="hidden sm:flex items-center gap-2 glass px-3 py-2 text-xs text-slate-300">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} local</span>
            </div>
            <button onClick={() => navigate('/profile')} className="lg:hidden" aria-label="Profile">
              <Avatar name={user?.fullName || user?.email} size="sm" />
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 px-4 sm:px-7 pt-6 sm:pt-8 pb-28 lg:pb-10 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#080a14]/95 backdrop-blur-2xl flex justify-around px-1.5 sm:px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex-1 min-w-0 flex flex-col items-center gap-1 px-1 sm:px-2 py-1.5 rounded-xl text-[9px] sm:text-[10px] font-medium tracking-tight transition ${
              isActive ? 'text-sky-300 bg-sky-500/10' : 'text-slate-500'
            }`}>
            <Icon className="w-5 h-5 shrink-0" />
            <span className="truncate max-w-full">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
