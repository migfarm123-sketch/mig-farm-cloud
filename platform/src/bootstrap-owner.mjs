import { hashPassword, uid } from './security.mjs';

export async function ensurePlatformOwner(db,{email,password}={}) {
  return db.transaction(async()=>{
    if (db.backend==='postgres') await db.prepare('SELECT pg_advisory_xact_lock(73855621)').get();
    if (await db.prepare('SELECT 1 FROM platform_owners LIMIT 1').get()) return false;
    const normalized=typeof email==='string'?email.trim().toLowerCase():'';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('MIG_BOOTSTRAP_OWNER_EMAIL is required');
    if (await db.prepare('SELECT 1 FROM users WHERE email=?').get(normalized)) throw new Error('Owner email is already assigned to a customer');
    let passwordHash;
    try {passwordHash=hashPassword(password)}
    catch {throw new Error('MIG_BOOTSTRAP_OWNER_PASSWORD must contain at least 12 characters')}
    const userId=uid(),timestamp=new Date().toISOString();
    await db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(userId,normalized,passwordHash,timestamp);
    await db.prepare('INSERT INTO platform_owners (user_id,created_at) VALUES (?,?)').run(userId,timestamp);
    return true;
  });
}
