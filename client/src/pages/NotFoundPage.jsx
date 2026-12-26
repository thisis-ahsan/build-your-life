import { Link } from 'react-router-dom';
import { Flame, ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen grid-bg flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-neon-gradient flex items-center justify-center shadow-glow mb-6">
        <Flame className="w-8 h-8 text-white" />
      </div>
      <p className="font-display text-7xl font-bold gradient-text">404</p>
      <h1 className="font-display text-2xl font-bold mt-3">This path doesn’t exist yet</h1>
      <p className="text-slate-400 text-sm mt-2">Let’s get you back to building your life.</p>
      <Link to="/" className="btn-primary mt-7"><ArrowLeft className="w-4 h-4" /> Back to dashboard</Link>
    </div>
  );
}
