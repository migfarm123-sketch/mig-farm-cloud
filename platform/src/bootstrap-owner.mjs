import { hashPassword, uid } from './security.mjs';

export function ensurePlatformOwner(db,{email,password}={}) {
  if (db.prepare('SELECT 1 FROM platform_owners LIMIT 1').get()) return false;
  const normalized=typeof email==='string'?email.trim().toLowerCase():'';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('MIG_BOOTSTRAP_OWNER_EMAIL is required');
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(normalized)) throw new Error('Owner email is already assigned to a customer');
  let passwordHash;
  try {passwordHash=hashPassword(password)}
  catch {throw new Error('MIG_BOOTSTRAP_OWNER_PASSWORD must contain at least 12 characters')}
  const userId=uid(),timestamp=new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(userId,normalized,passwordHash,timestamp);
    db.prepare('INSERT INTO platform_owners (user_id,created_at) VALUES (?,?)').run(userId,timestamp);
    db.exec('COMMIT');
  } catch(error) {db.exec('ROLLBACK');throw error}
  return true;
}
