import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { openDatabase } from '../src/db.mjs';
import { hashPassword, uid } from '../src/security.mjs';

const args=Object.fromEntries(process.argv.slice(2).filter(x=>x.startsWith('--')&&x.includes('=')).map(x=>x.slice(2).split(/=(.*)/s).slice(0,2)));
const name=args.tenant?.trim(),email=args.email?.trim().toLowerCase();
if(!name||name.length>120||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  console.error('Usage: node scripts/add-tenant.mjs --tenant="Customer Farm" --email="customer@example.com"');
  process.exit(2);
}
const db=openDatabase(resolve(process.env.MIG_DATABASE_PATH||'data/mig-farm-cloud.sqlite'));
if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email)){
  console.error('This email already has an account. Use a distinct owner email for a new customer.');
  process.exit(1);
}
const password=randomBytes(24).toString('base64url'),tenantId=uid(),userId=uid(),farmId=uid(),siteId=uid(),timestamp=new Date().toISOString();
db.exec('BEGIN');
try{
  db.prepare('INSERT INTO tenants (id,name,created_at) VALUES (?,?,?)').run(tenantId,name,timestamp);
  db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(userId,email,hashPassword(password),timestamp);
  db.prepare("INSERT INTO memberships (tenant_id,user_id,role) VALUES (?,?,'worker')").run(tenantId,userId);
  db.prepare('INSERT INTO farms (id,tenant_id,name,created_at) VALUES (?,?,?,?)').run(farmId,tenantId,name,timestamp);
  db.prepare('INSERT INTO sites (id,tenant_id,farm_id,name,created_at) VALUES (?,?,?,?,?)').run(siteId,tenantId,farmId,'الموقع الرئيسي',timestamp);
  db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenantId,userId,siteId);
  db.exec('COMMIT');
}catch(error){db.exec('ROLLBACK');throw error}
console.log(JSON.stringify({tenantId,userId,siteId,email,password,notice:'Deliver this one-time password securely and change it after first login.'},null,2));
db.close();
