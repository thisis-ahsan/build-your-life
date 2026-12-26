import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useRoom } from '../context/RoomContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const { refreshRooms } = useRoom();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const invite = params.get('invite');

  const [form, setForm] = useState({ email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setError('Passwords do not match');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');
    setBusy(true);
    try {
      await register(form.email.trim(), form.password, Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
      await refreshRooms();
      toast('Account created! Let’s set up your goals.', 'success');
      navigate(invite ? `/onboarding?invite=${encodeURIComponent(invite)}` : '/onboarding');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <h2 className="font-display text-3xl font-bold text-white">Start building</h2>
      <p className="text-slate-400 mt-2 text-sm">Create your account and design the life you want.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label className="label" htmlFor="reg-email">Email</label>
          <input id="reg-email" type="email" required autoComplete="email" className="input-field"
            placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="reg-password">Password</label>
          <div className="relative">
            <input id="reg-password" type={showPassword ? 'text' : 'password'} required minLength={8} autoComplete="new-password"
              className="input-field pr-11" placeholder="At least 8 characters" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Toggle password">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="reg-confirm">Confirm password</label>
          <input id="reg-confirm" type={showPassword ? 'text' : 'password'} required minLength={8} autoComplete="new-password"
            className="input-field" placeholder="Repeat your password" value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        </div>

        {error && <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3.5 py-2.5">{error}</p>}
        {invite && <p className="text-xs text-sky-300 bg-sky-500/10 border border-sky-400/20 rounded-xl px-3.5 py-2.5">
          After onboarding, you’ll join your friend’s room.
        </p>}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Create account <ArrowRight className="w-4 h-4" /></>}
        </button>
      </form>

      <p className="text-sm text-slate-400 mt-7 text-center">
        Already have an account? <Link to={invite ? `/login?invite=${invite}` : '/login'} className="text-sky-400 hover:text-sky-300 font-semibold">Sign in</Link>
      </p>
    </AuthShell>
  );
}
