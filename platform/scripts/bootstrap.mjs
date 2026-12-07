import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { openDatabase } from '../src/db.mjs';
import { hashPassword, uid } from '../src/security.mjs';

const args=Object.fromEntries(process.argv.slice(2).filter(x=>x.startsWith('--')&&x.includes('=')).map(x=>x.slice(2).split(/=(.*)/s).slice(0,2)));
const tenantName=args.tenant?.trim(),email=args.email?.trim().toLowerCase();
if (!tenantName||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run bootstrap -- --tenant="MIG Farm" --email="owner@example.com"');
  process.exit(2);
}
const db=openDatabase(resolve(process.env.MIG_DATABASE_PATH||'data/mig-farm-cloud.sqlite'));
if (db.prepare('SELECT 1 FROM tenants LIMIT 1').get()) {
  console.error('A tenant already exists. Bootstrap only runs on an empty database.');
  process.exit(1);
}
const password=randomBytes(24).toString('base64url'),tenantId=uid(),userId=uid(),timestamp=new Date().toISOString();
db.exec('BEGIN');
try {
  db.prepare('INSERT INTO tenants (id,name,created_at) VALUES (?,?,?)').run(tenantId,tenantName,timestamp);
  db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(userId,email,hashPassword(password),timestamp);
  db.prepare("INSERT INTO memberships (tenant_id,user_id,role) VALUES (?,?,'owner')").run(tenantId,userId);
  db.exec('COMMIT');
} catch (error) {db.exec('ROLLBACK');throw error}
console.log(JSON.stringify({tenantId,userId,email,password,notice:'Save this one-time password securely and change it after first login.'},null,2));
db.close();
