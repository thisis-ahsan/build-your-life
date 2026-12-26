import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Flame, Users, ArrowRight, Loader2, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useRoom } from '../context/RoomContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { roomApi } from '../api/client.js';
import { formatDateTime } from '../utils/format.js';
import LoadingScreen from '../components/LoadingScreen.jsx';

export default function JoinRoomPage() {
  const { code } = useParams();
  const { user, loading: authLoading } = useAuth();
  const { refreshRooms, selectRoom } = useRoom();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    setLoading(true);
    roomApi.previewInvitation(code)
      .then(setPreview)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [code, authLoading]);

  async function join() {
    setJoining(true);
    try {
      const { room } = await roomApi.join(code);
      await refreshRooms();
      selectRoom(room.id);
      toast(`Welcome to ${room.name}!`, 'success');
      navigate('/');
    } catch (err) { toast(err.message, 'error'); }
    finally { setJoining(false); }
  }

  if (authLoading || loading) return <LoadingScreen />;

  return (
    <div className="min-h-screen grid-bg flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-strong w-full max-w-lg p-7 sm:p-10 shadow-2xl text-center">
        <div className="w-14 h-14 rounded-2xl bg-neon-gradient flex items-center justify-center shadow-glow mx-auto mb-5">
          <Flame className="w-7 h-7 text-white" />
        </div>
        <p className="text-xs uppercase tracking-[0.22em] text-sky-400 font-semibold">Room invitation</p>

        {error ? (
          <>
            <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto mt-5" />
            <h1 className="font-display text-2xl font-bold mt-3">Invitation unavailable</h1>
            <p className="text-slate-400 text-sm mt-2">{error}</p>
            <Link to={user ? '/' : '/login'} className="btn-primary mt-7">Go to Build Your Life <ArrowRight className="w-4 h-4" /></Link>
          </>
        ) : preview && (
          <>
            <h1 className="font-display text-3xl font-bold mt-3">{preview.room.name}</h1>
            {preview.room.description && <p className="text-slate-400 text-sm mt-2">{preview.room.description}</p>}
            <div className="flex justify-center gap-3 mt-5 flex-wrap">
              <span className="glass px-3.5 py-2 text-xs text-slate-300 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-purple-400" /> {preview.room.memberCount} member{preview.room.memberCount !== 1 ? 's' : ''}
              </span>
              <span className="glass px-3.5 py-2 text-xs text-slate-300">{preview.remainingUses} invite use{preview.remainingUses !== 1 ? 's' : ''} left</span>
              <span className="glass px-3.5 py-2 text-xs text-slate-300">Expires {formatDateTime(preview.expiresAt)}</span>
            </div>
            <p className="text-xs text-slate-500 mt-5 flex items-center justify-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Your goal details stay private in every room</p>

            {preview.alreadyMember ? (
              <button onClick={() => navigate('/')} className="btn-primary w-full mt-7">
                <CheckCircle2 className="w-4 h-4" /> You’re already in — open room
              </button>
            ) : !user ? (
              <div className="mt-7 space-y-3">
                <Link to={`/register?invite=${encodeURIComponent(code)}`} className="btn-primary w-full">Create account to join <ArrowRight className="w-4 h-4" /></Link>
                <Link to={`/login?invite=${encodeURIComponent(code)}`} className="btn-secondary w-full">I already have an account</Link>
              </div>
            ) : !user.onboarding.completed ? (
              <Link to={`/onboarding?invite=${encodeURIComponent(code)}`} className="btn-primary w-full mt-7">
                Finish onboarding & join <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <button onClick={join} disabled={joining} className="btn-primary w-full mt-7">
                {joining ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Join this room <ArrowRight className="w-4 h-4" /></>}
              </button>
            )}
          </>
        )}
      </motion.div>
    </div>
  );
}
