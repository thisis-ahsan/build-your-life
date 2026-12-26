const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export const TOKEN_KEY = 'byl_token';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && auth && payload?.error?.code === 'UNAUTHORIZED') setToken(null);
    throw new ApiError(
      payload?.error?.message || `Request failed (${response.status})`,
      response.status,
      payload?.error?.details || payload?.error
    );
  }
  return payload;
}

export const authApi = {
  register: (data) => api('/auth/register', { method: 'POST', body: data, auth: false }),
  login: (data) => api('/auth/login', { method: 'POST', body: data, auth: false }),
  me: () => api('/auth/me'),
  logout: () => api('/auth/logout', { method: 'POST', auth: false })
};

export const userApi = {
  updateProfile: (data) => api('/me/profile', { method: 'PUT', body: data }),
  updateTimezone: (timezone) => api('/me/timezone', { method: 'PATCH', body: { timezone } }),
  personalRoom: () => api('/me/personal-room'),
  addOnboardingGoals: (goals) => api('/me/onboarding/daily-goals', { method: 'POST', body: { goals } }),
  completeOnboarding: () => api('/me/onboarding/complete', { method: 'POST' }),
  overview: () => api('/me/overview'),
  streakHistory: () => api('/me/streak-history'),
  xpHistory: (roomId) => api(`/me/xp-history${roomId ? `?roomId=${roomId}` : ''}`)
};

export const roomApi = {
  list: () => api('/rooms'),
  create: (data) => api('/rooms', { method: 'POST', body: data }),
  get: (roomId) => api(`/rooms/${roomId}`),
  update: (roomId, data) => api(`/rooms/${roomId}`, { method: 'PATCH', body: data }),
  delete: (roomId, confirmName) => api(`/rooms/${roomId}`, { method: 'DELETE', body: { confirmName } }),
  leave: (roomId) => api(`/rooms/${roomId}/leave`, { method: 'POST' }),
  dashboard: (roomId) => api(`/rooms/${roomId}/dashboard`),
  leaderboard: (roomId) => api(`/rooms/${roomId}/leaderboard`),
  invitations: (roomId) => api(`/rooms/${roomId}/invitations`),
  createInvitation: (roomId, data) => api(`/rooms/${roomId}/invitations`, { method: 'POST', body: data }),
  revokeInvitation: (roomId, invitationId) => api(`/rooms/${roomId}/invitations/${invitationId}`, { method: 'DELETE' }),
  previewInvitation: (code) => api(`/invitations/${code}`),
  join: (code) => api(`/invitations/${code}/join`, { method: 'POST', body: { code } })
};

export const goalApi = {
  list: (roomId, type) => api(`/rooms/${roomId}/goals?type=${type}`),
  create: (roomId, data) => api(`/rooms/${roomId}/goals`, { method: 'POST', body: data }),
  update: (roomId, goalId, data) => api(`/rooms/${roomId}/goals/${goalId}`, { method: 'PATCH', body: data }),
  archive: (roomId, goalId) => api(`/rooms/${roomId}/goals/${goalId}`, { method: 'DELETE' }),
  setCompletion: (roomId, goalId, completed) =>
    api(`/rooms/${roomId}/goals/${goalId}/completion`, { method: 'PUT', body: { completed } })
};
