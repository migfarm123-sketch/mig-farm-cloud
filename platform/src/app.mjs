import { createServer } from 'node:http';
import { URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { uid, newToken, tokenHash, verifyPassword, hashPassword, parseCookies } from './security.mjs';
import { ProviderUnavailable, unconfiguredProvider } from './provider.mjs';
import { XiaomaApiError } from './xiaoma-provider.mjs';

const roles = new Set(['owner','engineer','worker','viewer','support']);
const controlRoles = new Set(['owner','engineer','worker']);
const iso = date => new Date(date).toISOString();
const json = (res,status,data,headers={}) => {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(data));};
const error = (res,status,code) => json(res,status,{error:code});
const clean = value => typeof value === 'string' ? value.trim() : '';
const publicDir=join(dirname(fileURLToPath(import.meta.url)),'..','public');
const publicFiles=new Map([
  ['/', ['text/html; charset=utf-8',readFileSync(join(publicDir,'index.html'))]],
  ['/app.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'app.css'))]],
  ['/controls.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'controls.css'))]],
  ['/xiaoma-theme.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'xiaoma-theme.css'))]],
  ['/refined.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'refined.css'))]],
  ['/language.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'language.css'))]],
  ['/greenhouse.jpg', ['image/jpeg',readFileSync(join(publicDir,'greenhouse.jpg'))]],
  ['/mig-farm-logo.webp', ['image/webp',readFileSync(join(publicDir,'mig-farm-logo.webp'))]],
  ['/app.js', ['text/javascript; charset=utf-8',readFileSync(join(publicDir,'app.js'))]],
  ['/language.js', ['text/javascript; charset=utf-8',readFileSync(join(publicDir,'language.js'))]]
]);

async function bodyJson(req) {
  let body='';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 32768) throw Object.assign(new Error('Request too large'),{status:413});
  }
  try {
    const parsed=body ? JSON.parse(body) : {};
    if (!parsed || typeof parsed!=='object' || Array.isArray(parsed)) throw new Error('Invalid JSON object');
    return parsed;
  }
  catch { throw Object.assign(new Error('Invalid JSON'),{status:400}); }
}
function audit(db,tenantId,userId,action,targetType,targetId,detail={},now=Date.now()) {
  db.prepare('INSERT INTO audit_events (id,tenant_id,actor_user_id,action,target_type,target_id,created_at,detail_json) VALUES (?,?,?,?,?,?,?,?)')
    .run(uid(),tenantId,userId,action,targetType,targetId,iso(now),JSON.stringify(detail));
}
function sessionUser(db,req,now) {
  const token=parseCookies(req.headers.cookie).mig_session;
  if (!token) return null;
  return db.prepare('SELECT users.id,users.email,sessions.token_hash FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=? AND sessions.expires_at>?')
    .get(tokenHash(token),iso(now)) || null;
}
function membershipFor(db,tenantId,userId,now) {
  const membership=db.prepare('SELECT role,expires_at FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,userId);
  if (!membership || (membership.expires_at && membership.expires_at<=iso(now))) return null;
  return membership;
}
function isPlatformOwner(db,userId) {
  return Boolean(db.prepare('SELECT 1 FROM platform_owners WHERE user_id=?').get(userId));
}
function visibleSiteIds(db,tenantId,userId,role) {
  if (role==='owner'||role==='support') return db.prepare('SELECT id FROM sites WHERE tenant_id=?').all(tenantId).map(row=>row.id);
  return db.prepare('SELECT sites.id FROM sites JOIN user_sites ON user_sites.site_id=sites.id AND user_sites.tenant_id=sites.tenant_id WHERE sites.tenant_id=? AND user_sites.user_id=?').all(tenantId,userId).map(row=>row.id);
}
function selectedSiteIds(url,allIds) {
  const id=url.searchParams.get('site_id');
  if (!id) return allIds;
  if (!allIds.includes(id)) return null;
  return [id];
}
function permittedRows(db,table,tenantId,ids,order,limit=100) {
  if (!ids.length) return [];
  const q=ids.map(()=>'?').join(',');
  return db.prepare(`SELECT * FROM ${table} WHERE tenant_id=? AND site_id IN (${q}) ORDER BY ${order} DESC LIMIT ?`).all(tenantId,...ids,limit);
}
function sameOrigin(req) {
  const origin=req.headers.origin;
  if (!origin) return true;
  return origin===`https://${req.headers.host}` || origin===`http://${req.headers.host}`;
}
function cookie(token,secure,maxAge=43200) {return `mig_session=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAge}${secure?'; Secure':''}`;}

export function createApp({db,provider=unconfiguredProvider,now=()=>Date.now(),secureCookies=true}) {
  return createServer(async (req,res)=>{
    try {
      const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);
      const path=url.pathname;
      if (req.method==='GET'&&path==='/health') return json(res,200,{status:'ok'});
      if (req.method==='GET'&&publicFiles.has(path)) {
        const [type,content]=publicFiles.get(path);
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
        return res.end(content);
      }
      if (!path.startsWith('/api/')) return error(res,404,'NOT_FOUND');
      if (!['GET','HEAD'].includes(req.method) && !sameOrigin(req)) return error(res,403,'INVALID_ORIGIN');

      if (req.method==='POST'&&path==='/api/login') {
        const body=await bodyJson(req),email=clean(body.email).toLowerCase();
        const user=db.prepare('SELECT id,email,password_hash FROM users WHERE email=?').get(email);
        if (!user||!verifyPassword(body.password||'',user.password_hash)) return error(res,401,'INVALID_CREDENTIALS');
        const token=newToken(),timestamp=now();
        db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)').run(tokenHash(token),user.id,iso(timestamp+43200000),iso(timestamp));
        return json(res,200,{id:user.id,email:user.email},{'Set-Cookie':cookie(token,secureCookies)});
      }

      const user=sessionUser(db,req,now());
      if (!user) return error(res,401,'AUTH_REQUIRED');
      const platformOwner=isPlatformOwner(db,user.id);
      if (req.method==='POST'&&path==='/api/logout') {
        db.prepare('DELETE FROM sessions WHERE token_hash=?').run(user.token_hash);
        return json(res,200,{ok:true},{'Set-Cookie':cookie('',secureCookies,0)});
      }
      if (req.method==='GET'&&path==='/api/me') {
        const memberships=db.prepare('SELECT tenant_id,role,expires_at FROM memberships WHERE user_id=?').all(user.id).filter(m=>!m.expires_at||m.expires_at>iso(now()));
        return json(res,200,{id:user.id,email:user.email,platformOwner,memberships});
      }
      if (req.method==='POST'&&path==='/api/me/password') {
        const body=await bodyJson(req),record=db.prepare('SELECT password_hash FROM users WHERE id=?').get(user.id);
        if (!verifyPassword(body.currentPassword||'',record.password_hash)) return error(res,403,'INVALID_PASSWORD');
        let hashed;try{hashed=hashPassword(body.newPassword)}catch{return error(res,400,'WEAK_PASSWORD')}
        db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashed,user.id);
        db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(user.id,user.token_hash);
        return json(res,200,{ok:true});
      }
      if (req.method==='GET'&&path==='/api/tenants') {
        const rows=platformOwner
          ? db.prepare("SELECT id,name,'owner' AS role FROM tenants ORDER BY name").all()
          : db.prepare('SELECT tenants.id,tenants.name,memberships.role FROM tenants JOIN memberships ON memberships.tenant_id=tenants.id WHERE memberships.user_id=? AND (memberships.expires_at IS NULL OR memberships.expires_at>?)').all(user.id,iso(now()));
        return json(res,200,{tenants:rows});
      }

      if (path.startsWith('/api/admin/')) {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        if (req.method==='GET'&&path==='/api/admin/vendor/devices') {
          try { return json(res,200,{devices:await provider.listDevices()}); }
          catch (cause) {
            if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
            if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
            throw cause;
          }
        }
        if (req.method==='GET'&&path==='/api/admin/customers') {
          const customers=db.prepare(`SELECT tenants.id,tenants.name,tenants.created_at,
            (SELECT COUNT(*) FROM devices WHERE devices.tenant_id=tenants.id) AS device_count,
            (SELECT COUNT(*) FROM memberships WHERE memberships.tenant_id=tenants.id AND memberships.role<>'support') AS user_count
            FROM tenants ORDER BY tenants.created_at DESC`).all();
          return json(res,200,{customers});
        }
        if (req.method==='POST'&&path==='/api/admin/customers') {
          const body=await bodyJson(req),name=clean(body.name),email=clean(body.email).toLowerCase();
          if (!name||name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error(res,400,'INVALID_CUSTOMER');
          if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return error(res,409,'USER_EXISTS');
          let hashed;try{hashed=hashPassword(body.password)}catch{return error(res,400,'WEAK_PASSWORD')}
          const tenantId=uid(),userId=uid(),farmId=uid(),siteId=uid(),timestamp=iso(now());
          db.exec('BEGIN');try {
            db.prepare('INSERT INTO tenants (id,name,created_at) VALUES (?,?,?)').run(tenantId,name,timestamp);
            db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(userId,email,hashed,timestamp);
            db.prepare("INSERT INTO memberships (tenant_id,user_id,role) VALUES (?,?,'worker')").run(tenantId,userId);
            db.prepare('INSERT INTO farms (id,tenant_id,name,created_at) VALUES (?,?,?,?)').run(farmId,tenantId,name,timestamp);
            db.prepare('INSERT INTO sites (id,tenant_id,farm_id,name,created_at) VALUES (?,?,?,?,?)').run(siteId,tenantId,farmId,'الموقع الرئيسي',timestamp);
            db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenantId,userId,siteId);
            audit(db,tenantId,user.id,'customer.create','tenant',tenantId,{email,name},now());
            db.exec('COMMIT');
          }catch(cause){db.exec('ROLLBACK');throw cause}
          return json(res,201,{tenantId,userId,siteId,email,name});
        }
        if (req.method==='POST'&&path==='/api/admin/devices') {
          const body=await bodyJson(req),tenantId=clean(body.tenantId),siteId=clean(body.siteId),name=clean(body.name),kind=clean(body.kind),vendorDeviceId=clean(body.vendorDeviceId);
          if (!name||name.length>120||!kind||kind.length>80||vendorDeviceId.length>120) return error(res,400,'INVALID_DEVICE');
          if (!db.prepare('SELECT 1 FROM sites WHERE tenant_id=? AND id=?').get(tenantId,siteId)) return error(res,404,'SITE_NOT_FOUND');
          if (vendorDeviceId&&db.prepare('SELECT 1 FROM devices WHERE vendor_device_id=?').get(vendorDeviceId)) return error(res,409,'DEVICE_ALREADY_ASSIGNED');
          const id=uid(),timestamp=iso(now());
          db.prepare('INSERT INTO devices (id,tenant_id,site_id,name,kind,vendor_device_id,created_at) VALUES (?,?,?,?,?,?,?)').run(id,tenantId,siteId,name,kind,vendorDeviceId||null,timestamp);
          audit(db,tenantId,user.id,'device.assign','device',id,{name,kind,siteId},now());
          return json(res,201,{id,tenantId,siteId,name,kind});
        }
        return error(res,404,'NOT_FOUND');
      }

      const match=path.match(/^\/api\/tenants\/([a-f0-9]{32})(?:\/(.*))?$/);
      if (!match) return error(res,404,'NOT_FOUND');
      const tenantId=match[1],resource=match[2]||'';
      const membership=platformOwner&&db.prepare('SELECT 1 FROM tenants WHERE id=?').get(tenantId)
        ? {role:'owner'} : membershipFor(db,tenantId,user.id,now());
      if (!membership) return error(res,404,'NOT_FOUND');
      const siteIds=visibleSiteIds(db,tenantId,user.id,membership.role);

      if (req.method==='GET'&&resource==='farms') {
        let rows=db.prepare('SELECT id,name,created_at FROM farms WHERE tenant_id=? ORDER BY name').all(tenantId);
        if (!platformOwner&&membership.role!=='support') rows=rows.filter(f=>siteIds.some(id=>db.prepare('SELECT 1 FROM sites WHERE id=? AND farm_id=? AND tenant_id=?').get(id,f.id,tenantId)));
        return json(res,200,{farms:rows});
      }
      if (req.method==='GET'&&resource==='sites') {
        const rows=siteIds.length?db.prepare(`SELECT id,farm_id,name,created_at FROM sites WHERE tenant_id=? AND id IN (${siteIds.map(()=>'?').join(',')}) ORDER BY name`).all(tenantId,...siteIds):[];
        return json(res,200,{sites:rows});
      }
      if (req.method==='GET'&&resource==='devices') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        return json(res,200,{devices:permittedRows(db,'devices',tenantId,ids,'created_at').map(d=>({...d,capabilities:JSON.parse(d.capabilities)}))});
      }
      if (req.method==='GET'&&resource==='readings') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        return json(res,200,{readings:permittedRows(db,'sensor_readings',tenantId,ids,'measured_at')});
      }
      if (req.method==='GET'&&/^devices\/[a-f0-9]{32}\/live$/.test(resource)) {
        const deviceId=resource.split('/')[1];
        const device=db.prepare('SELECT id,site_id,vendor_device_id FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        if (!device.vendor_device_id) return error(res,409,'DEVICE_NOT_LINKED');
        try {
          const [readings,connection]=await Promise.all([
            provider.fetchReadings({vendorDeviceId:device.vendor_device_id}),
            provider.getOnlineStatus({mac:device.vendor_device_id})
          ]);
          return json(res,200,{deviceId,readings,connection});
        } catch (cause) {
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
          throw cause;
        }
      }
      if (req.method==='GET'&&resource==='alerts') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        return json(res,200,{alerts:permittedRows(db,'alerts',tenantId,ids,'occurred_at')});
      }
      if (req.method==='POST'&&resource.match(/^alerts\/[a-f0-9]{32}\/ack$/)) {
        if (membership.role==='viewer'||membership.role==='support') return error(res,403,'FORBIDDEN');
        const alertId=resource.split('/')[1];
        const alert=db.prepare('SELECT id,site_id FROM alerts WHERE tenant_id=? AND id=?').get(tenantId,alertId);
        if (!alert||!siteIds.includes(alert.site_id)) return error(res,404,'NOT_FOUND');
        db.prepare('UPDATE alerts SET acknowledged_by=?,acknowledged_at=? WHERE tenant_id=? AND id=?').run(user.id,iso(now()),tenantId,alertId);
        audit(db,tenantId,user.id,'alert.ack','alert',alertId,{},now());
        return json(res,200,{ok:true});
      }
      if (req.method==='GET'&&resource==='commands') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        return json(res,200,{commands:permittedRows(db,'commands',tenantId,ids,'created_at')});
      }
      if (req.method==='POST'&&resource==='commands') {
        if (!controlRoles.has(membership.role)) return error(res,403,'FORBIDDEN');
        const key=clean(req.headers['idempotency-key']);
        if (!key||key.length>128) return error(res,400,'IDEMPOTENCY_KEY_REQUIRED');
        const prior=db.prepare('SELECT * FROM commands WHERE tenant_id=? AND idempotency_key=?').get(tenantId,key);
        if (prior) return json(res,200,{command:prior,replayed:true});
        const body=await bodyJson(req),deviceId=clean(body.deviceId),action=clean(body.action);
        const device=db.prepare('SELECT * FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        if (device.connection_status!=='online'||!device.vendor_device_id) return error(res,409,'DEVICE_UNAVAILABLE');
        if (!JSON.parse(device.capabilities).includes(action)) return error(res,400,'UNSUPPORTED_ACTION');
        if (action==='percentage'&&(!Number.isInteger(body.value)||body.value<0||body.value>100)) return error(res,400,'INVALID_PERCENTAGE');
        const valueJson=body.value===undefined?null:JSON.stringify(body.value);
        if (valueJson?.length>2048) return error(res,400,'VALUE_TOO_LARGE');
        const timestamp=now(),expiresAt=iso(timestamp+30000),id=uid();
        db.prepare('INSERT INTO commands (id,tenant_id,site_id,device_id,initiated_by,action,value_json,idempotency_key,provider_command_id,state,created_at,expires_at,confirmed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
          .run(id,tenantId,device.site_id,device.id,user.id,action,valueJson,key,null,'submitting',iso(timestamp),expiresAt,null);
        audit(db,tenantId,user.id,'command.submit','device',device.id,{commandId:id,action},timestamp);
        let result;
        try { result=await provider.sendCommand({vendorDeviceId:device.vendor_device_id,action,value:body.value,idempotencyKey:key,expiresAt}); }
        catch (cause) {
          const state=cause instanceof ProviderUnavailable?'failed':'unconfirmed';
          db.prepare('UPDATE commands SET state=? WHERE tenant_id=? AND id=?').run(state,tenantId,id);
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          return json(res,202,{command:db.prepare('SELECT * FROM commands WHERE id=? AND tenant_id=?').get(id,tenantId),warning:'PROVIDER_RESULT_UNKNOWN'});
        }
        const state=!result?.accepted?'failed':result.confirmed===true?'confirmed':'sent';
        db.prepare('UPDATE commands SET state=?,provider_command_id=?,confirmed_at=? WHERE tenant_id=? AND id=?')
          .run(state,result?.providerCommandId||null,state==='confirmed'?iso(now()):null,tenantId,id);
        audit(db,tenantId,user.id,'command.result','command',id,{state},now());
        if (state==='failed') return error(res,502,'PROVIDER_REJECTED');
        return json(res,202,{command:db.prepare('SELECT * FROM commands WHERE id=? AND tenant_id=?').get(id,tenantId)});
      }
      if (req.method==='GET'&&/^commands\/[a-f0-9]{32}$/.test(resource)) {
        const id=resource.split('/')[1];
        let command=db.prepare('SELECT * FROM commands WHERE tenant_id=? AND id=?').get(tenantId,id);
        if (!command||!siteIds.includes(command.site_id)) return error(res,404,'NOT_FOUND');
        if (['sent','submitting'].includes(command.state)&&command.expires_at<=iso(now())) {
          db.prepare("UPDATE commands SET state='expired' WHERE tenant_id=? AND id=?").run(tenantId,id);
          command={...command,state:'expired'};
        } else if (command.state==='sent'&&command.provider_command_id) {
          try {
            const result=await provider.getCommandStatus({providerCommandId:command.provider_command_id});
            if (result?.confirmed===true||result?.failed===true) {
              const state=result.confirmed?'confirmed':'failed';
              db.prepare('UPDATE commands SET state=?,confirmed_at=? WHERE tenant_id=? AND id=?').run(state,iso(now()),tenantId,id);
              command={...command,state,confirmed_at:iso(now())};
            }
          } catch(cause) {if (!(cause instanceof ProviderUnavailable)) throw cause}
        }
        return json(res,200,{command});
      }
      if (req.method==='GET'&&resource==='audit') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        return json(res,200,{events:db.prepare('SELECT * FROM audit_events WHERE tenant_id=? ORDER BY created_at DESC LIMIT 100').all(tenantId)});
      }
      if (req.method==='POST'&&resource==='farms') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const name=clean((await bodyJson(req)).name);if (!name||name.length>120) return error(res,400,'INVALID_NAME');
        const id=uid();db.prepare('INSERT INTO farms (id,tenant_id,name,created_at) VALUES (?,?,?,?)').run(id,tenantId,name,iso(now()));
        audit(db,tenantId,user.id,'farm.create','farm',id,{name},now());return json(res,201,{id,name});
      }
      if (req.method==='POST'&&resource==='sites') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const body=await bodyJson(req),name=clean(body.name),farmId=clean(body.farmId);
        if (!name||name.length>120) return error(res,400,'INVALID_NAME');
        if (!db.prepare('SELECT id FROM farms WHERE tenant_id=? AND id=?').get(tenantId,farmId)) return error(res,404,'FARM_NOT_FOUND');
        const id=uid();db.prepare('INSERT INTO sites (id,tenant_id,farm_id,name,created_at) VALUES (?,?,?,?,?)').run(id,tenantId,farmId,name,iso(now()));
        audit(db,tenantId,user.id,'site.create','site',id,{name,farmId},now());return json(res,201,{id,name,farmId});
      }
      if (req.method==='GET'&&resource==='users') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const rows=db.prepare('SELECT users.id,users.email,memberships.role,memberships.expires_at FROM memberships JOIN users ON users.id=memberships.user_id WHERE memberships.tenant_id=? ORDER BY users.email').all(tenantId);
        return json(res,200,{users:rows.map(row=>({...row,siteIds:db.prepare('SELECT site_id FROM user_sites WHERE tenant_id=? AND user_id=?').all(tenantId,row.id).map(item=>item.site_id)}))});
      }
      if (req.method==='POST'&&resource==='users') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const body=await bodyJson(req),email=clean(body.email).toLowerCase(),role=clean(body.role);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!roles.has(role)||role==='support'||role==='owner') return error(res,400,'INVALID_USER');
        let hashed;try{hashed=hashPassword(body.password)}catch{return error(res,400,'WEAK_PASSWORD')}
        const existing=db.prepare('SELECT id FROM users WHERE email=?').get(email);
        if (existing) return error(res,409,'USER_EXISTS');
        const requested=Array.isArray(body.siteIds)?body.siteIds:[];
        if (requested.some(id=>typeof id!=='string')||new Set(requested).size!==requested.length) return error(res,400,'INVALID_SITE_SCOPE');
        if (role!=='owner'&&requested.some(id=>!siteIds.includes(id))) return error(res,400,'INVALID_SITE_SCOPE');
        if (role==='owner'&&requested.some(id=>!db.prepare('SELECT id FROM sites WHERE tenant_id=? AND id=?').get(tenantId,id))) return error(res,400,'INVALID_SITE_SCOPE');
        const id=uid();db.exec('BEGIN');try {
          db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(id,email,hashed,iso(now()));
          db.prepare('INSERT INTO memberships (tenant_id,user_id,role) VALUES (?,?,?)').run(tenantId,id,role);
          for(const siteId of requested) db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenantId,id,siteId);
          audit(db,tenantId,user.id,'user.create','user',id,{email,role,siteIds:requested},now());db.exec('COMMIT');
        } catch(cause) {db.exec('ROLLBACK');throw cause}
        return json(res,201,{id,email,role});
      }
      if (req.method==='PUT'&&/^users\/[a-f0-9]{32}\/scope$/.test(resource)) {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const targetId=resource.split('/')[1],target=db.prepare('SELECT role FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,targetId);
        if (!target||target.role==='support') return error(res,404,'NOT_FOUND');
        if (targetId===user.id) return error(res,409,'CANNOT_CHANGE_OWN_SCOPE');
        const body=await bodyJson(req),role=clean(body.role),requested=body.siteIds;
        if (!roles.has(role)||role==='support'||role==='owner'||!Array.isArray(requested)||requested.some(id=>typeof id!=='string')||new Set(requested).size!==requested.length) return error(res,400,'INVALID_SCOPE');
        if (requested.some(id=>!db.prepare('SELECT id FROM sites WHERE tenant_id=? AND id=?').get(tenantId,id))) return error(res,400,'INVALID_SCOPE');
        db.exec('BEGIN');try {
          db.prepare('UPDATE memberships SET role=? WHERE tenant_id=? AND user_id=?').run(role,tenantId,targetId);
          db.prepare('DELETE FROM user_sites WHERE tenant_id=? AND user_id=?').run(tenantId,targetId);
          for(const siteId of requested) db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenantId,targetId,siteId);
          audit(db,tenantId,user.id,'user.scope.update','user',targetId,{role,siteIds:requested},now());db.exec('COMMIT');
        }catch(cause){db.exec('ROLLBACK');throw cause}
        return json(res,200,{ok:true});
      }
      if (req.method==='DELETE'&&/^users\/[a-f0-9]{32}$/.test(resource)) {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const targetId=resource.split('/')[1];
        if (targetId===user.id) return error(res,409,'CANNOT_REMOVE_SELF');
        const target=db.prepare('SELECT role FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,targetId);
        if (!target) return error(res,404,'NOT_FOUND');
        db.prepare('DELETE FROM memberships WHERE tenant_id=? AND user_id=?').run(tenantId,targetId);
        audit(db,tenantId,user.id,'user.access.remove','user',targetId,{role:target.role},now());
        return json(res,200,{ok:true});
      }
      if (req.method==='POST'&&resource==='support-grants') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const body=await bodyJson(req),email=clean(body.email).toLowerCase(),minutes=Number(body.minutes);
        if (!Number.isInteger(minutes)||minutes<1||minutes>1440) return error(res,400,'INVALID_DURATION');
        const support=db.prepare('SELECT id FROM users WHERE email=?').get(email);if (!support) return error(res,404,'USER_NOT_FOUND');
        const expiresAt=iso(now()+minutes*60000);
        const existing=db.prepare('SELECT role FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,support.id);
        if (existing&&existing.role!=='support') return error(res,409,'EXISTING_MEMBER');
        db.prepare("INSERT INTO memberships (tenant_id,user_id,role,expires_at) VALUES (?,?,'support',?) ON CONFLICT(tenant_id,user_id) DO UPDATE SET expires_at=excluded.expires_at").run(tenantId,support.id,expiresAt);
        audit(db,tenantId,user.id,'support.grant','user',support.id,{expiresAt},now());
        return json(res,201,{userId:support.id,expiresAt});
      }
      return error(res,404,'NOT_FOUND');
    } catch(cause) {
      if (cause.status) return error(res,cause.status,cause.message);
      console.error('API error',cause);
      return error(res,500,'INTERNAL_ERROR');
    }
  });
}
