export const DIFFICULTY_META = {
  easy: { label: 'Easy', color: 'text-emerald-300', bg: 'bg-emerald-500/10 border-emerald-400/25', base: { daily: 10, weekly: 40 } },
  medium: { label: 'Medium', color: 'text-sky-300', bg: 'bg-sky-500/10 border-sky-400/25', base: { daily: 20, weekly: 80 } },
  hard: { label: 'Hard', color: 'text-purple-300', bg: 'bg-purple-500/10 border-purple-400/25', base: { daily: 35, weekly: 130 } }
};

export const AMBITIONS = [
  'Become a software engineer',
  'Build my own company',
  'Get fit and stay healthy',
  'Master a new skill',
  'Excel in my career',
  'Become a creator',
  "I don't know yet"
];

export const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non-binary', label: 'Non-binary' },
  { value: 'prefer-not-to-say', label: 'Prefer not to say' }
];

export const COMMON_TIMEZONES = Intl.supportedValuesOf?.('timeZone') || ['UTC'];

export function previewXp(type, difficulty, estimatedMinutes) {
  const meta = DIFFICULTY_META[difficulty] || DIFFICULTY_META.medium;
  const minutes = Number(estimatedMinutes) || 0;
  if (type === 'daily') {
    const bonus = Math.min(15, Math.floor(minutes / 15) * 3);
    return Math.min(50, meta.base.daily + bonus);
  }
  const bonus = Math.min(70, Math.floor(minutes / 60) * 10);
  return Math.min(200, meta.base.weekly + bonus);
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
}

export function greet() {
  const hour = new Date().getHours();
  if (hour < 5) return 'Still up, builder';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function countdownLabel(targetIso) {
  if (!targetIso) return '';
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return 'Opening now';
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return `${Math.max(1, minutes)}m`;
}

export function invitationUrl(code) {
  return `${window.location.origin}/join/${code}`;
}
