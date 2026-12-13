/**
 * Studio authentication: individual accounts, scrypt-hashed passwords,
 * server-side sessions in httpOnly cookies. Owner can publish and manage
 * access; editors prepare drafts unless granted publishing. No shared or
 * hard-coded password exists; the first account is created at /studio/setup.
 */
import { randomBytes, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';
import { q, q1, now } from './db';
import type { AstroCookies } from 'astro';

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'editor';
  can_publish: number;
}

const SESSION_COOKIE = 'mc_studio_session';
const SESSION_DAYS = 14;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function userCount(): Promise<number> {
  const row = await q1<{ n: number }>('SELECT COUNT(*)::int AS n FROM users');
  return row?.n ?? 0;
}

export async function createUser(
  email: string, name: string, role: 'owner' | 'editor', password: string, canPublish: boolean
): Promise<User> {
  const id = randomUUID();
  const e = email.trim().toLowerCase();
  await q(
    'INSERT INTO users(id, email, name, role, can_publish, pass_hash, created_at) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [id, e, name.trim(), role, canPublish ? 1 : 0, hashPassword(password), now()]
  );
  return { id, email: e, name: name.trim(), role, can_publish: canPublish ? 1 : 0 };
}

/** Create the very first owner. Atomic: if two people submit the setup form
 *  at the same moment, only one owner account is created. */
export async function createFirstOwner(email: string, name: string, password: string): Promise<User | null> {
  const id = randomUUID();
  const e = email.trim().toLowerCase();
  const rows = await q(
    `INSERT INTO users(id, email, name, role, can_publish, pass_hash, created_at)
     SELECT $1,$2,$3,'owner',1,$4,$5 WHERE NOT EXISTS (SELECT 1 FROM users) RETURNING id`,
    [id, e, name.trim(), hashPassword(password), now()]
  );
  if (!rows.length) return null;
  return { id, email: e, name: name.trim(), role: 'owner', can_publish: 1 };
}

export async function findUserByEmail(email: string): Promise<(User & { pass_hash: string }) | undefined> {
  return q1('SELECT * FROM users WHERE email = $1', [email.trim().toLowerCase()]);
}

export async function setPassword(userId: string, password: string): Promise<void> {
  await q('UPDATE users SET pass_hash = $1 WHERE id = $2', [hashPassword(password), userId]);
}

export async function startSession(cookies: AstroCookies, userId: string): Promise<void> {
  const token = randomBytes(32).toString('hex');
  const expires = Date.now() + SESSION_DAYS * 86400_000;
  await q('INSERT INTO sessions(token, user_id, expires_at) VALUES($1,$2,$3)', [token, userId, expires]);
  // Housekeeping: drop expired sessions.
  await q('DELETE FROM sessions WHERE expires_at < $1', [Date.now()]);
  cookies.set(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.VERCEL === '1',
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession(cookies: AstroCookies): Promise<void> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token) await q('DELETE FROM sessions WHERE token = $1', [token]);
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

export async function currentUser(cookies: AstroCookies): Promise<User | null> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const row = await q1(
    `SELECT u.id, u.email, u.name, u.role, u.can_publish, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = $1`,
    [token]
  );
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    await q('DELETE FROM sessions WHERE token = $1', [token]);
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, role: row.role, can_publish: row.can_publish };
}

export function canPublish(user: User): boolean {
  return user.role === 'owner' || user.can_publish === 1;
}

export async function listUsers(): Promise<User[]> {
  return q('SELECT id, email, name, role, can_publish FROM users ORDER BY created_at');
}

export async function deleteUser(id: string): Promise<void> {
  await q("DELETE FROM users WHERE id = $1 AND role != 'owner'", [id]);
}
