import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus, Link2, Check, Users, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useRoom } from '../context/RoomContext.jsx';

export default function RoomSwitcher() {
  const { rooms, activeRoom, selectRoom } = useRoom();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="glass px-3.5 py-2 flex items-center gap-2.5 text-sm hover:border-white/20 transition">
        {activeRoom?.type === 'personal' ? <Lock className="w-4 h-4 text-sky-400" /> : <Users className="w-4 h-4 text-purple-400" />}
        <span className="font-semibold text-white max-w-[100px] sm:max-w-[200px] truncate">
          {activeRoom?.name || 'Select a room'}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-2rem))] glass-strong p-2 z-50 shadow-2xl">
          <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold px-3 py-2">Your rooms</p>
          <div className="max-h-64 overflow-y-auto space-y-1">
            {rooms.map((room) => (
              <button key={room.id} onClick={() => { selectRoom(room.id); setOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                  room.id === activeRoom?.id ? 'bg-sky-500/15 border border-sky-400/25' : 'hover:bg-white/[0.06]'
                }`}>
                {room.type === 'personal' ? <Lock className="w-4 h-4 text-sky-400 shrink-0" /> : <Users className="w-4 h-4 text-purple-400 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{room.name}</p>
                  <p className="text-[11px] text-slate-400">{room.type === 'personal' ? 'Private space' : `${room.memberCount} members`}</p>
                </div>
                {room.id === activeRoom?.id && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
              </button>
            ))}
          </div>
          <div className="border-t border-white/10 mt-2 pt-2 space-y-1">
            <button onClick={() => { setOpen(false); navigate('/rooms?new=1'); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-slate-200 hover:bg-white/[0.06]">
              <Plus className="w-4 h-4 text-emerald-400" /> Create a room
            </button>
            <button onClick={() => { setOpen(false); navigate('/rooms?join=1'); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-slate-200 hover:bg-white/[0.06]">
              <Link2 className="w-4 h-4 text-sky-400" /> Join with a link
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
