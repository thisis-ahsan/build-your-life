import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import Modal from './Modal.jsx';
import { DIFFICULTY_META, previewXp } from '../utils/format.js';

const initial = { title: '', difficulty: 'medium', estimatedMinutes: 30 };

export default function GoalFormModal({ open, onClose, onSubmit, goal = null, type = 'daily', saving = false }) {
  const [form, setForm] = useState(() => goal
    ? { title: goal.title, difficulty: goal.difficulty, estimatedMinutes: goal.estimatedMinutes }
    : initial);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(goal
        ? { title: goal.title, difficulty: goal.difficulty, estimatedMinutes: goal.estimatedMinutes }
        : initial);
      setError('');
    }
  }, [open, goal]);

  const xp = previewXp(type, form.difficulty, form.estimatedMinutes);
  const cap = type === 'daily' ? 50 : 200;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.title.trim().length < 2) return setError('Enter a goal with at least 2 characters');
    try {
      await onSubmit({ ...form, title: form.title.trim(), type });
      setForm(initial);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save goal');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={goal ? 'Edit goal' : `New ${type} goal`}
      subtitle={type === 'daily'
        ? 'Daily goals reset each day and can be edited between 10 PM and 5 AM local time.'
        : 'Weekly goals follow a Monday–Sunday cycle and can be edited anytime.'}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="label" htmlFor="goal-title">Goal</label>
          <input id="goal-title" className="input-field" placeholder={type === 'daily' ? 'e.g. Read 20 pages' : 'e.g. Complete the course'}
            value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={120} autoFocus />
        </div>

        <div>
          <span className="label">Difficulty</span>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(DIFFICULTY_META).map(([key, meta]) => (
              <button key={key} type="button" onClick={() => setForm({ ...form, difficulty: key })}
                className={`rounded-xl px-3 py-2.5 border text-sm font-semibold transition-all ${
                  form.difficulty === key
                    ? `${meta.bg} ${meta.color} shadow-glow`
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:border-white/20'
                }`}>
                {meta.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="goal-minutes">Estimated effort</label>
            <span className="text-xs text-slate-400">{form.estimatedMinutes} min</span>
          </div>
          <input id="goal-minutes" type="range" min="0" max={type === 'daily' ? 240 : 1200} step={type === 'daily' ? 15 : 60}
            value={form.estimatedMinutes} onChange={(e) => setForm({ ...form, estimatedMinutes: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer" />
        </div>

        <div className="glass flex items-center justify-between px-4 py-3">
          <span className="text-sm text-slate-300">Automatic XP reward</span>
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-purple-300">
            <Zap className="w-4 h-4 text-purple-400" /> +{xp} XP
            <span className="text-xs text-slate-500 font-normal">(max {cap})</span>
          </span>
        </div>

        {error && <p className="text-sm text-rose-400">{error}</p>}

        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : goal ? 'Save changes' : 'Create goal'}</button>
        </div>
      </form>
    </Modal>
  );
}
