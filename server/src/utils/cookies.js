import { env } from '../config/env.js';

export const AUTH_COOKIE = 'byl_token';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.nodeEnv === 'production',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000
};

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, cookieOptions);
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/'
  });
}

export function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  return req.cookies?.[AUTH_COOKIE] || null;
}
