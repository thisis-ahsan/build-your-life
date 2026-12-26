import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useRoom } from '../context/RoomContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const { refreshRooms } = useRoom();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const invite = params.get('invite');

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(form.email.trim(), form.password);
      await refreshRooms();
      toast(`Welcome back, ${user.fullName || user.email.split('@')[0]}!`, 'success');
      if (invite) navigate(`/join/${invite}`);
      else navigate(user.onboarding.completed ? '/' : '/onboarding');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <h2 className="font-display text-3xl font-bold text-white">Welcome back</h2>
      <p className="text-slate-400 mt-2 text-sm">Sign in to pick up your streak where you left off.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" required autoComplete="email" className="input-field"
            placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <input id="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password"
              className="input-field pr-11" placeholder="••••••••" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Toggle password">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3.5 py-2.5">{error}</p>}
        {invite && <p className="text-xs text-sky-300 bg-sky-500/10 border border-sky-400/20 rounded-xl px-3.5 py-2.5">
          Sign in to accept your room invitation.
        </p>}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Sign in <ArrowRight className="w-4 h-4" /></>}
        </button>
      </form>

      <p className="text-sm text-slate-400 mt-7 text-center">
        New here? <Link to={invite ? `/register?invite=${invite}` : '/register'} className="text-sky-400 hover:text-sky-300 font-semibold">Create an account</Link>
      </p>
    </AuthShell>
  );
}
