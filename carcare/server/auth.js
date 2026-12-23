import crypto from 'node:crypto';
import { db, nowIso } from './db.js';

const COOKIE_NAME = 'carlog_session';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const candidate = crypto.scryptSync(password, salt, 64);
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    nowIso(),
  );
  return token;
}

export function destroySession(token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function sessionCookie(token) {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}`;
}

export function clearSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function parseCookies(header = '') {
  const cookies = {};
  for (const part of String(header).split(';')) {
    const item = part.trim();
    if (!item) continue;
    const index = item.indexOf('=');
    if (index === -1) continue;
    cookies[decodeURIComponent(item.slice(0, index))] = decodeURIComponent(item.slice(index + 1));
  }
  return cookies;
}

export function currentToken(req) {
  return parseCookies(req.headers.cookie)[COOKIE_NAME] || null;
}

export function attachUser(req, _res, next) {
  const token = currentToken(req);
  if (token) {
    const row = db
      .prepare(
        `SELECT users.id, users.name, users.email
           FROM sessions JOIN users ON users.id = sessions.user_id
          WHERE sessions.token = ?`,
      )
      .get(token);
    if (row) {
      req.user = row;
      req.sessionToken = token;
    }
  }
  next();
}
