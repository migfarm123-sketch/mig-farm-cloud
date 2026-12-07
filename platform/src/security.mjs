import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export function uid() { return randomBytes(16).toString('hex'); }
export function newToken() { return randomBytes(32).toString('base64url'); }
export function tokenHash(token) { return createHash('sha256').update(token).digest('hex'); }
export function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 12) throw new Error('Password must have at least 12 characters');
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
export function verifyPassword(password, encoded) {
  if (typeof password !== 'string') return false;
  const [algorithm, salt, hash] = String(encoded || '').split('$');
  if (algorithm !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  if (expected.length !== 64) return false;
  return timingSafeEqual(scryptSync(password, salt, expected.length), expected);
}
export function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => part.trim().split('=')).filter(([key,value]) => key && value));
}
