import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { unauthorized, AppError } from '../utils/errors.js';
import { extractToken } from '../utils/cookies.js';

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export async function authenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next(unauthorized());
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(unauthorized('Invalid or expired token'));
    }
    const user = await User.findById(payload.sub);
    if (!user) return next(unauthorized('Account no longer exists'));
    req.user = user;
    req.token = token;
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function optionalAuthenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const payload = jwt.verify(token, env.jwtSecret);
      req.user = await User.findById(payload.sub);
    }
    return next();
  } catch {
    return next();
  }
}

export function requireOnboarding(req, _res, next) {
  if (!req.user.onboarding.completed) {
    return next(new AppError(403, 'Complete onboarding to continue', 'ONBOARDING_REQUIRED'));
  }
  return next();
}
