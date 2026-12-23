import { validateProfile } from './watch.mjs';
import { createServer } from 'node:http';
import { URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { uid, newToken, tokenHash, verifyPassword, hashPassword, parseCookies } from './security.mjs';
import { ProviderUnavailable, unconfiguredProvider } from './provider.mjs';
import { XiaomaApiError, buildXiaomaControlPayload, matchesControlChannel, usableControlStatus } from './xiaoma-provider.mjs';
import { vendorDeviceSpecs } from './xiaoma-device-map.mjs';

const roles = new Set(['owner','engineer','worker','viewer','support']);
const controlRoles = new Set(['owner','engineer','worker']);
const iso = date => new Date(date).toISOString();
const json = (res,status,data,headers={}) => {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(data));};
const error = (res,status,code) => json(res,status,{error:code});
const clean = value => typeof value === 'string' ? value.trim() : '';
// Passwords belong to the user, so a reset from one customer must never
// affect another customer's login or a privileged account.
const resetEligible = `EXISTS (
  SELECT 1 FROM memberships m
  WHERE m.user_id=users.id AND m.tenant_id=? AND m.role IN ('worker','viewer','engineer')
    AND (m.expires_at IS NULL OR m.expires_at>?)
    AND NOT EXISTS (SELECT 1 FROM platform_owners p WHERE p.user_id=m.user_id)
    AND NOT EXISTS (SELECT 1 FROM memberships other WHERE other.user_id=m.user_id AND other.tenant_id<>m.tenant_id)
)`;
const publicDir=join(dirname(fileURLToPath(import.meta.url)),'..','public');
const publicFiles=new Map([
  ...Object.entries({
    'garden.css':'text/css; charset=utf-8','greenhouse.js':'text/javascript; charset=utf-8',
    'watch.js':'text/javascript; charset=utf-8','watch.css':'text/css; charset=utf-8','garden.js':'text/javascript; charset=utf-8','farm-worker.js':'text/javascript; charset=utf-8',
    'manifest.webmanifest':'application/manifest+json','farm-192.png':'image/png','farm-512.png':'image/png',
    'apple-touch-icon.png':'image/png','farm-maskable-512.png':'image/png'
  }).map(([file,type])=>['/'+file,[type,readFileSync(join(publicDir,file))]]),
  ['/', ['text/html; charset=utf-8',readFileSync(join(publicDir,'index.html'))]],
  ['/app.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'app.css'))]],
  ['/controls.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'controls.css'))]],
  ['/xiaoma-theme.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'xiaoma-theme.css'))]],
  ['/refined.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'refined.css'))]],
  ['/language.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'language.css'))]],
  ['/experience.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'experience.css'))]],
  ['/design.css', ['text/css; charset=utf-8',readFileSync(join(publicDir,'design.css'))]],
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
async function audit(db,tenantId,userId,action,targetType,targetId,detail={},now=Date.now()) {
  await db.prepare('INSERT INTO audit_events (id,tenant_id,actor_user_id,action,target_type,target_id,created_at,detail_json) VALUES (?,?,?,?,?,?,?,?)')
    .run(uid(),tenantId,userId,action,targetType,targetId,iso(now),JSON.stringify(detail));
}
async function sessionUser(db,req,now) {
  const token=parseCookies(req.headers.cookie).mig_session;
  if (!token) return null;
  return await db.prepare('SELECT users.id,users.email,sessions.token_hash FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=? AND sessions.expires_at>?')
    .get(tokenHash(token),iso(now)) || null;
}
async function membershipFor(db,tenantId,userId,now) {
  const membership=await db.prepare('SELECT role,expires_at FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,userId);
  if (!membership || (membership.expires_at && membership.expires_at<=iso(now))) return null;
  return membership;
}
async function isPlatformOwner(db,userId) {
  return Boolean(await db.prepare('SELECT 1 FROM platform_owners WHERE user_id=?').get(userId));
}
async function visibleSiteIds(db,tenantId,userId,role) {
  if (role==='owner'||role==='support') return (await db.prepare('SELECT id FROM sites WHERE tenant_id=?').all(tenantId)).map(row=>row.id);
  return (await db.prepare('SELECT sites.id FROM sites JOIN user_sites ON user_sites.site_id=sites.id AND user_sites.tenant_id=sites.tenant_id WHERE sites.tenant_id=? AND user_sites.user_id=?').all(tenantId,userId)).map(row=>row.id);
}
function selectedSiteIds(url,allIds) {
  const id=url.searchParams.get('site_id')||url.searchParams.get('siteId');
  if (!id) return allIds;
  if (!allIds.includes(id)) return null;
  return [id];
}
function vendorDateMillis(value) {
  if (typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return null;
  const millis=Date.parse(`${value}Z`);
  return Number.isFinite(millis)&&new Date(millis).toISOString().slice(0,19)===value?millis:null;
}
async function permittedRows(db,table,tenantId,ids,order,limit=100) {
  if (!ids.length) return [];
  const q=ids.map(()=>'?').join(',');
  return await db.prepare(`SELECT * FROM ${table} WHERE tenant_id=? AND site_id IN (${q}) ORDER BY ${order} DESC LIMIT ?`).all(tenantId,...ids,limit);
}
async function validSiteScope(db,tenantId,ids) {
  if (!ids.length) return true;
  const rows=await db.prepare(`SELECT id FROM sites WHERE tenant_id=? AND id IN (${ids.map(()=>'?').join(',')})`).all(tenantId,...ids);
  return rows.length===ids.length;
}
// Only these local typefaces and their bundled OFL license are public.
for (const weight of ['Regular','Medium','SemiBold','Bold']) {
  const file='IBMPlexSansArabic-'+weight+'.woff2';
  publicFiles.set('/fonts/'+file,['font/woff2',readFileSync(join(publicDir,'fonts',file))]);
}
publicFiles.set('/fonts/LICENSE.txt',['text/plain; charset=utf-8',readFileSync(join(publicDir,'fonts','LICENSE.txt'))]);
function sameOrigin(req) {
  const origin=req.headers.origin;
  if (!origin) return true;
  return origin===`https://${req.headers.host}` || origin===`http://${req.headers.host}`;
}
function cookie(token,secure,maxAge=43200) {return `mig_session=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAge}${secure?'; Secure':''}`;}

// Share each read within this request only. Command dispatch performs its own independent checks.
async function readControls(devices,role,provider,now,{includeOffline=false}={}) {
  const gateways=new Map();
  let catalogue;
  async function readDevice(device) {
    const mac=device.vendor_mac;
    if(!gateways.has(mac))gateways.set(mac,provider.getOnlineStatus({mac}).catch(()=>null));
    const connection=await gateways.get(mac);
    const commandEnabled=Boolean(controlRoles.has(role)&&provider.isCommandAllowed?.(device.vendor_device_id,device.vendor_method));
    const base={deviceId:device.id,commandEnabled,online:connection?.online??null,
      onlineTimeVendor:connection?.onlineTimeVendor??null,ready:false};
    // Do not poll the catalogue and every channel on a disconnected gateway.
    if(!includeOffline&&base.online!==true) {
      return {...base,checkedAt:iso(now()),vendorMatches:null,statusCode:null,statusAvailable:false,actions:[],
        skipped:base.online===false?'DEVICE_OFFLINE':'CONNECTION_UNKNOWN'};
    }
    catalogue??=provider.listDevices();
    const vendorMatches=matchesControlChannel(device,await catalogue);
    const status=await provider.getControlStatus({mac,address:device.vendor_address,deviceClassId:device.vendor_class_id}).catch(()=>null);
    const statusCode=status?.statusCode??null;
    const actions=JSON.parse(device.capabilities).map(action=>{
      try {
        const payload=buildXiaomaControlPayload({mac,address:device.vendor_address,
          deviceClassId:device.vendor_class_id,method:device.vendor_method,action,
          ...(action==='percentage'?{value:100}:{})});
        return {action,controlCode:action==='percentage'?null:payload.control};
      } catch { return {action,controlCode:null}; }
    });
    return {...base,checkedAt:iso(now()),vendorMatches,statusCode,actions,statusAvailable:status!==null,
      ready:vendorMatches&&commandEnabled&&base.online===true&&usableControlStatus(device.vendor_method,statusCode)
        &&actions.some(item=>item.controlCode!==null||(device.vendor_method===1&&item.action==='percentage'))};
  }
  const checks=[];
  for(let i=0;i<devices.length;i+=4) {
    checks.push(...await Promise.all(devices.slice(i,i+4).map(readDevice)));
  }
  return checks;
}

export function createApp({db,provider=unconfiguredProvider,now=()=>Date.now(),secureCookies=true,refreshAlerts,watch,push}) {
  return createServer(async (req,res)=>{
    try {
      const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);
      const path=url.pathname;
      if (req.method==='GET'&&path==='/health') {
        if (db.backend==='postgres') await db.prepare('SELECT 1').get();
        return json(res,200,{status:'ok'});
      }
      if (req.method==='GET'&&publicFiles.has(path)) {
        const [type,content]=publicFiles.get(path);
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
        return res.end(content);
      }
      if (!path.startsWith('/api/')) return error(res,404,'NOT_FOUND');
      if (!['GET','HEAD'].includes(req.method) && !sameOrigin(req)) return error(res,403,'INVALID_ORIGIN');

      if (req.method==='POST'&&path==='/api/login') {
        const body=await bodyJson(req),email=clean(body.email).toLowerCase();
        const user=await db.prepare('SELECT id,email,password_hash FROM users WHERE email=?').get(email);
        if (!user||!verifyPassword(body.password||'',user.password_hash)) return error(res,401,'INVALID_CREDENTIALS');
        const token=newToken(),timestamp=now();
        // Serialize session creation with password changes, including a login already in flight.
        const created=await db.transaction(async()=>{
          const lock=db.backend==='postgres'?' FOR UPDATE':'';
          const valid=await db.prepare('SELECT id FROM users WHERE id=? AND password_hash=?'+lock).get(user.id,user.password_hash);
          if (!valid) return false;
          await db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)').run(tokenHash(token),user.id,iso(timestamp+43200000),iso(timestamp));
          return true;
        });
        if (!created) return error(res,401,'INVALID_CREDENTIALS');
        return json(res,200,{id:user.id,email:user.email},{'Set-Cookie':cookie(token,secureCookies)});
      }

      const user=await sessionUser(db,req,now());
      if (!user) return error(res,401,'AUTH_REQUIRED');
      const platformOwner=await isPlatformOwner(db,user.id);
      if (req.method==='POST'&&path==='/api/logout') {
        await db.prepare('DELETE FROM sessions WHERE token_hash=?').run(user.token_hash);
        return json(res,200,{ok:true},{'Set-Cookie':cookie('',secureCookies,0)});
      }
      if (req.method==='GET'&&path==='/api/me') {
        const memberships=(await db.prepare('SELECT tenant_id,role,expires_at FROM memberships WHERE user_id=?').all(user.id)).filter(m=>!m.expires_at||m.expires_at>iso(now()));
        return json(res,200,{id:user.id,email:user.email,platformOwner,memberships});
      }
      if (req.method==='POST'&&path==='/api/me/password') {
        const body=await bodyJson(req),record=await db.prepare('SELECT password_hash FROM users WHERE id=?').get(user.id);
        if (!verifyPassword(body.currentPassword||'',record.password_hash)) return error(res,403,'INVALID_PASSWORD');
        let hashed;try{hashed=hashPassword(body.newPassword)}catch{return error(res,400,'WEAK_PASSWORD')}
        const changed=await db.transaction(async()=>{
          const result=await db.prepare('UPDATE users SET password_hash=? WHERE id=? AND password_hash=?').run(hashed,user.id,record.password_hash);
          if (!result.changes) return false;
          await db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(user.id,user.token_hash);
          return true;
        });
        if (!changed) return error(res,409,'ACCOUNT_CHANGED');
        return json(res,200,{ok:true});
      }
      if (req.method==='GET'&&path==='/api/tenants') {
        const rows=platformOwner
          ? await db.prepare("SELECT id,name,'owner' AS role FROM tenants ORDER BY name").all()
          : await db.prepare('SELECT tenants.id,tenants.name,memberships.role FROM tenants JOIN memberships ON memberships.tenant_id=tenants.id WHERE memberships.user_id=? AND (memberships.expires_at IS NULL OR memberships.expires_at>?)').all(user.id,iso(now()));
        return json(res,200,{tenants:rows});
      }

      if(req.method==='GET'&&path==='/api/watch'&&watch)return watch.listen(res);
      if(req.method==='GET'&&/^\/api\/notifications\/[a-f0-9]{32}$/.test(path)){
        const dest=await db.prepare('SELECT tenant_id,site_id FROM alerts WHERE id=?').get(path.split('/').pop());
        if(!dest)return error(res,404,'NOT_FOUND');
        if(!platformOwner){
          const m=await membershipFor(db,dest.tenant_id,user.id,now());
          if(!m||!(await visibleSiteIds(db,dest.tenant_id,user.id,m.role)).includes(dest.site_id))return error(res,404,'NOT_FOUND');
        }
        return json(res,200,dest);
      }
      if(path==='/api/notifications'&&push){
        if(req.method==='GET'){
          const enabled=Boolean(await db.prepare('SELECT 1 FROM browser_alerts WHERE session_hash=?').get(user.token_hash));
          return json(res,200,{publicKey:push.publicKey,enabled});
        }
        if(req.method==='POST'){
          const body=await bodyJson(req);
          if(!await push.save(body.subscription,user.token_hash,body.language))return error(res,400,'INVALID_SUBSCRIPTION');
          return json(res,200,{ok:true});
        }
        if(req.method==='DELETE'){
          await db.prepare('DELETE FROM browser_alerts WHERE session_hash=?').run(user.token_hash);
          return json(res,200,{ok:true});
        }
      }
      if (path.startsWith('/api/admin/')) {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        if (req.method==='GET'&&path==='/api/admin/conditions'&&watch)return json(res,200,{sites:await watch.sites()});
        if (req.method==='GET'&&path==='/api/admin/vendor/equipment-check') {
          if (!provider.inspectEquipment) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          const checks=await provider.inspectEquipment();
          return json(res,200,{checks,checkedAt:iso(now())});
        }
        if (req.method==='GET'&&path==='/api/admin/vendor/devices') {
          try { return json(res,200,{devices:await provider.listDevices()}); }
          catch (cause) {
            if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
            if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
            throw cause;
          }
        }
        if (req.method==='GET'&&path==='/api/admin/vendor/telemetry') {
          const tenantId=clean(url.searchParams.get('tenantId'));
          const siteId=clean(url.searchParams.get('siteId'));
          if (!/^[a-f0-9]{32}$/.test(tenantId)||(siteId&&!/^[a-f0-9]{32}$/.test(siteId))) return error(res,400,'INVALID_SCOPE');
          if (!await db.prepare('SELECT 1 FROM tenants WHERE id=?').get(tenantId)) return error(res,404,'NOT_FOUND');
          if (siteId&&!await db.prepare('SELECT 1 FROM sites WHERE tenant_id=? AND id=?').get(tenantId,siteId)) return error(res,404,'NOT_FOUND');
          const devices=await db.prepare(`SELECT d.site_id,s.name AS site_name,d.vendor_mac,d.vendor_address,d.vendor_data_class
            FROM devices d JOIN sites s ON s.id=d.site_id AND s.tenant_id=d.tenant_id
            WHERE d.tenant_id=? AND d.vendor_mac IS NOT NULL ${siteId?'AND d.site_id=?':''}
            ORDER BY d.created_at LIMIT 500`).all(tenantId,...(siteId?[siteId]:[]));
          const macs=[...new Set(devices.map(device=>device.vendor_mac))];
          if (macs.length>20) return error(res,413,'TOO_MANY_GATEWAYS');
          try {
            const gateways=await Promise.all(macs.map(async mac=>{
              const assigned=devices.filter(device=>device.vendor_mac===mac);
              const sensors=assigned.filter(device=>device.vendor_data_class);
              const [vendorRows,connection]=await Promise.all([
                provider.fetchReadings({vendorDeviceId:mac}),provider.getOnlineStatus({mac})
              ]);
              const sensorKeys=new Set(sensors.map(device=>`${device.vendor_address}:${device.vendor_data_class}`));
              const matched=vendorRows.filter(row=>sensorKeys.has(`${Number(row.address)}:${row.dataClass}`));
              const latest=rows=>rows.map(row=>row.measuredAtVendor).filter(Boolean).sort().at(-1)||null;
              return {mac,siteId:assigned[0].site_id,siteName:assigned[0].site_name,
                online:connection.online,onlineTimeVendor:connection.onlineTimeVendor,
                vendorReadingCount:vendorRows.length,latestVendorTime:latest(vendorRows),
                sensorCount:sensors.length,matchedSensorCount:sensors.filter(device=>matched.some(row=>Number(row.address)===device.vendor_address&&row.dataClass===device.vendor_data_class)).length,
                latestMappedTime:latest(matched),unmappedReadingCount:vendorRows.length-matched.length};
            }));
            return json(res,200,{checkedAt:iso(now()),gateways});
          } catch (cause) {
            if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
            if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
            throw cause;
          }
        }
        if (req.method==='POST'&&path==='/api/admin/vendor/import') {
          const body=await bodyJson(req),tenantId=clean(body.tenantId),siteId=clean(body.siteId),mac=clean(body.mac);
          if (!await db.prepare('SELECT 1 FROM sites WHERE tenant_id=? AND id=?').get(tenantId,siteId)) return error(res,404,'SITE_NOT_FOUND');
          if (!/^[-a-zA-Z0-9:]{6,64}$/.test(mac)) return error(res,400,'INVALID_MAC');
          if (await db.prepare('SELECT 1 FROM devices WHERE vendor_device_id=?').get(mac)) return error(res,409,'LEGACY_GATEWAY_ASSIGNMENT');
          const foreign=await db.prepare('SELECT 1 FROM devices WHERE vendor_mac=? AND (tenant_id<>? OR site_id<>?)').get(mac,tenantId,siteId);
          if (foreign) return error(res,409,'GATEWAY_ALREADY_ASSIGNED');
          let specs;
          try { specs=vendorDeviceSpecs(await provider.listDevices(),mac); }
          catch (cause) {
            if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
            if (cause instanceof XiaomaApiError) return error(res,cause.code==='VENDOR_DEVICE_NOT_FOUND'?404:502,cause.code);
            throw cause;
          }
          for (const spec of specs) {
            const prior=await db.prepare('SELECT tenant_id,site_id FROM devices WHERE vendor_device_id=?').get(spec.identity);
            if (prior&&(prior.tenant_id!==tenantId||prior.site_id!==siteId)) return error(res,409,'DEVICE_ALREADY_ASSIGNED');
          }
          let imported=0;
          await db.transaction(async()=>{
            for (const spec of specs) {
              if (await db.prepare('SELECT 1 FROM devices WHERE vendor_device_id=?').get(spec.identity)) continue;
              await db.prepare(`INSERT INTO devices
                (id,tenant_id,site_id,name,kind,vendor_device_id,vendor_mac,vendor_address,vendor_class_num,vendor_class_id,vendor_method,vendor_data_class,vendor_unit,capabilities,created_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
                uid(),tenantId,siteId,spec.name,spec.kind,spec.identity,spec.mac,spec.address,spec.classNum,
                spec.classId,spec.method,spec.dataClass,spec.unit,JSON.stringify(spec.capabilities),iso(now())
              );
              imported++;
            }
            if (imported) await audit(db,tenantId,user.id,'vendor.gateway.import','site',siteId,{deviceCount:imported},now());
          });
          return json(res,imported?201:200,{imported,total:specs.length,siteId});
        }
        if (req.method==='GET'&&path==='/api/admin/customers') {
          try { await refreshAlerts?.(); } catch {}
          const customers=await db.prepare(`SELECT tenants.id,tenants.name,tenants.created_at,
            (SELECT COUNT(*) FROM devices WHERE devices.tenant_id=tenants.id) AS device_count,
            (SELECT COUNT(*) FROM memberships WHERE memberships.tenant_id=tenants.id AND memberships.role<>'support') AS user_count,
            (SELECT COUNT(*) FROM alerts WHERE alerts.tenant_id=tenants.id AND alerts.category='stale_sensor' AND alerts.resolved_at IS NULL) AS active_sensor_alerts
            FROM tenants ORDER BY tenants.created_at DESC`).all();
          return json(res,200,{customers});
        }
        if (req.method==='POST'&&path==='/api/admin/customers') {
          const body=await bodyJson(req),name=clean(body.name),email=clean(body.email).toLowerCase(),siteName=clean(body.siteName)||'الموقع الرئيسي';
          if (!name||name.length>120||siteName.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error(res,400,'INVALID_CUSTOMER');
          if (await db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return error(res,409,'USER_EXISTS');
          let hashed;try{hashed=hashPassword(body.password)}catch{return error(res,400,'WEAK_PASSWORD')}
          const tenantId=uid(),userId=uid(),farmId=uid(),siteId=uid(),timestamp=iso(now());
          await db.transaction(async()=>{
            await db.prepare('INSERT INTO tenants (id,name,created_at) VALUES (?,?,?)').run(tenantId,name,timestamp);
            await db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(userId,email,hashed,timestamp);
            await db.prepare("INSERT INTO memberships (tenant_id,user_id,role) VALUES (?,?,'worker')").run(tenantId,userId);
            await db.prepare('INSERT INTO farms (id,tenant_id,name,created_at) VALUES (?,?,?,?)').run(farmId,tenantId,name,timestamp);
            await db.prepare('INSERT INTO sites (id,tenant_id,farm_id,name,created_at) VALUES (?,?,?,?,?)').run(siteId,tenantId,farmId,siteName,timestamp);
            await db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenantId,userId,siteId);
            await audit(db,tenantId,user.id,'customer.create','tenant',tenantId,{email,name},now());
          });
          return json(res,201,{tenantId,userId,siteId,email,name});
        }
        if (req.method==='POST'&&path==='/api/admin/devices') {
          const body=await bodyJson(req),tenantId=clean(body.tenantId),siteId=clean(body.siteId),name=clean(body.name),kind=clean(body.kind),vendorDeviceId=clean(body.vendorDeviceId);
          if (!name||name.length>120||!kind||kind.length>80||vendorDeviceId.length>120) return error(res,400,'INVALID_DEVICE');
          if (!await db.prepare('SELECT 1 FROM sites WHERE tenant_id=? AND id=?').get(tenantId,siteId)) return error(res,404,'SITE_NOT_FOUND');
          if (vendorDeviceId&&(await db.prepare('SELECT 1 FROM devices WHERE vendor_device_id=?').get(vendorDeviceId)||await db.prepare('SELECT 1 FROM devices WHERE vendor_mac=?').get(vendorDeviceId))) return error(res,409,'DEVICE_ALREADY_ASSIGNED');
          const id=uid(),timestamp=iso(now());
          await db.prepare('INSERT INTO devices (id,tenant_id,site_id,name,kind,vendor_device_id,created_at) VALUES (?,?,?,?,?,?,?)').run(id,tenantId,siteId,name,kind,vendorDeviceId||null,timestamp);
          await audit(db,tenantId,user.id,'device.assign','device',id,{name,kind,siteId},now());
          return json(res,201,{id,tenantId,siteId,name,kind});
        }
        return error(res,404,'NOT_FOUND');
      }

      const match=path.match(/^\/api\/tenants\/([a-f0-9]{32})(?:\/(.*))?$/);
      if (!match) return error(res,404,'NOT_FOUND');
      const tenantId=match[1],resource=match[2]||'';
      const membership=platformOwner&&await db.prepare('SELECT 1 FROM tenants WHERE id=?').get(tenantId)
        ? {role:'owner'} : await membershipFor(db,tenantId,user.id,now());
      if (!membership) return error(res,404,'NOT_FOUND');
      const siteIds=await visibleSiteIds(db,tenantId,user.id,membership.role);

      if (req.method==='GET'&&resource==='conditions'&&watch){
        return json(res,200,{sites:await watch.sites(tenantId,siteIds)});
      }
      if (req.method==='PUT'&&/^sites\/[a-f0-9]{32}\/crop$/.test(resource)){
        const id=resource.split('/')[1];
        if(!siteIds.includes(id))return error(res,404,'NOT_FOUND');
        if(!controlRoles.has(membership.role))return error(res,403,'FORBIDDEN');
        const sensors=await db.prepare('SELECT id,vendor_data_class,vendor_unit FROM devices WHERE site_id=? AND tenant_id=?').all(id,tenantId);
        const rules=validateProfile(await bodyJson(req),sensors);
        if(!rules)return error(res,400,'INVALID_LIMITS');
        await db.transaction(async()=>{
          await db.prepare(`INSERT INTO site_profiles (site_id,tenant_id,profile_json,updated_at) VALUES (?,?,?,?)
            ON CONFLICT (site_id) DO UPDATE SET profile_json=excluded.profile_json,updated_at=excluded.updated_at`)
            .run(id,tenantId,JSON.stringify(rules),iso(now()));
          await audit(db,tenantId,user.id,'crop.update','site',id,{crop:rules.crop},now());
        });
        if(watch)void watch.refresh(true).catch(()=>{});
        return json(res,200,{rules});
      }
      if (req.method==='GET'&&resource==='farms') {
        let rows=await db.prepare('SELECT id,name,created_at FROM farms WHERE tenant_id=? ORDER BY name').all(tenantId);
        if (!platformOwner&&membership.role!=='support') {
          const visibleFarms=siteIds.length
            ? await db.prepare(`SELECT DISTINCT farm_id FROM sites WHERE tenant_id=? AND id IN (${siteIds.map(()=>'?').join(',')})`).all(tenantId,...siteIds)
            : [];
          const ids=new Set(visibleFarms.map(site=>site.farm_id));
          rows=rows.filter(f=>ids.has(f.id));
        }
        return json(res,200,{farms:rows});
      }
      if (req.method==='GET'&&resource==='sites') {
        const rows=siteIds.length?await db.prepare(`SELECT id,farm_id,name,created_at FROM sites WHERE tenant_id=? AND id IN (${siteIds.map(()=>'?').join(',')}) ORDER BY name`).all(tenantId,...siteIds):[];
        return json(res,200,{sites:rows});
      }
      if (req.method==='GET'&&resource==='devices') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        return json(res,200,{devices:(await permittedRows(db,'devices',tenantId,ids,'created_at')).map(d=>({
          ...d,capabilities:JSON.parse(d.capabilities),command_enabled:Boolean(controlRoles.has(membership.role)&&d.vendor_mac&&!d.vendor_data_class&&provider.isCommandAllowed?.(d.vendor_device_id,d.vendor_method))
        }))});
      }
      if (req.method==='GET'&&resource==='readings') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        return json(res,200,{readings:await permittedRows(db,'sensor_readings',tenantId,ids,'measured_at')});
      }
      if (req.method==='GET'&&resource==='live') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        if (!ids.length) return json(res,200,{readings:[],connections:[]});
        const devices=await db.prepare(`SELECT id,site_id,vendor_mac,vendor_address,vendor_data_class,vendor_unit,name
          FROM devices WHERE tenant_id=? AND site_id IN (${ids.map(()=>'?').join(',')}) AND vendor_mac IS NOT NULL
          ORDER BY created_at LIMIT 500`).all(tenantId,...ids);
        const macs=[...new Set(devices.map(device=>device.vendor_mac))];
        if (macs.length>20) return error(res,413,'TOO_MANY_GATEWAYS');
        const readings=[],connections=[];
        try {
          for(const mac of macs) {
            const [vendorRows,connection]=await Promise.all([
              provider.fetchReadings({vendorDeviceId:mac}),provider.getOnlineStatus({mac})
            ]);
            connections.push(connection);
            for (const device of devices.filter(item=>item.vendor_mac===mac&&item.vendor_data_class)) {
              const matching=vendorRows.filter(row=>Number(row.address)===device.vendor_address&&row.dataClass===device.vendor_data_class);
              matching.sort((a,b)=>String(b.measuredAtVendor||'').localeCompare(String(a.measuredAtVendor||'')));
              if (!matching.length) continue;
              readings.push({device_id:device.id,site_id:device.site_id,name:device.name,channel:device.vendor_data_class,
                value:matching[0].value,unit:device.vendor_unit||'',measured_at_vendor:matching[0].measuredAtVendor,
                received_at:iso(now()),online:connection.online});
            }
          }
        } catch (cause) {
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
          throw cause;
        }
        return json(res,200,{readings,connections});
      }
      if (req.method==='GET'&&/^devices\/[a-f0-9]{32}\/live$/.test(resource)) {
        const deviceId=resource.split('/')[1];
        const device=await db.prepare('SELECT id,site_id,vendor_device_id,vendor_mac,vendor_address,vendor_data_class,vendor_unit FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        const mac=device.vendor_mac;
        if (!mac||!device.vendor_data_class||device.vendor_address===null) return error(res,409,'SENSOR_NOT_LINKED');
        try {
          const [readings,connection]=await Promise.all([
            provider.fetchReadings({vendorDeviceId:mac}),
            provider.getOnlineStatus({mac})
          ]);
          const selected=readings.filter(row=>row.mac===mac&&Number(row.address)===device.vendor_address&&row.dataClass===device.vendor_data_class)
            .sort((a,b)=>String(b.measuredAtVendor||'').localeCompare(String(a.measuredAtVendor||''))).slice(0,1);
          return json(res,200,{deviceId,readings:selected.map(row=>({...row,unit:device.vendor_unit||''})),connection});
        } catch (cause) {
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
          throw cause;
        }
      }
      if (req.method==='GET'&&/^devices\/[a-f0-9]{32}\/control-status$/.test(resource)) {
        const deviceId=resource.split('/')[1];
        const device=await db.prepare('SELECT id,site_id,vendor_mac,vendor_address,vendor_class_id,vendor_data_class FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        if (!device.vendor_mac||device.vendor_address===null||device.vendor_class_id===null||device.vendor_data_class) return error(res,409,'CONTROL_NOT_LINKED');
        try {
          const [status,connection]=await Promise.all([
            provider.getControlStatus({mac:device.vendor_mac,address:device.vendor_address,deviceClassId:device.vendor_class_id}),
            provider.getOnlineStatus({mac:device.vendor_mac})
          ]);
          return json(res,200,{deviceId,statusCode:status.statusCode,connection});
        } catch (cause) {
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
          throw cause;
        }
      }
      if (req.method==='GET'&&/^devices\/[a-f0-9]{32}\/control-log$/.test(resource)) {
        const deviceId=resource.split('/')[1];
        const device=await db.prepare('SELECT id,site_id,vendor_mac,vendor_address,vendor_class_id,vendor_data_class FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        if (!device.vendor_mac||device.vendor_address===null||device.vendor_class_id===null||device.vendor_data_class) return error(res,409,'CONTROL_NOT_LINKED');
        const page=Number(url.searchParams.get('page')||1);
        if (!Number.isSafeInteger(page)||page<1||page>1000) return error(res,400,'INVALID_PAGE');
        try {
          const log=await provider.fetchControlLog({mac:device.vendor_mac,address:device.vendor_address,
            deviceClassId:device.vendor_class_id,page});
          return json(res,200,{deviceId,...log});
        } catch (cause) {
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
          throw cause;
        }
      }
      if (req.method==='GET'&&resource==='control-readiness') {
        const ids=selectedSiteIds(url,siteIds);
        if(!ids)return error(res,404,'NOT_FOUND');
        const devices=(await permittedRows(db,'devices',tenantId,ids,'created_at'))
          .filter(d=>d.vendor_mac&&d.vendor_class_id!==null&&d.vendor_address!==null&&!d.vendor_data_class);
        try {
          const checks=await readControls(devices,membership.role,provider,now);
          return json(res,200,{checks,checkedAt:iso(now())});
        } catch(cause) {
          if(cause instanceof ProviderUnavailable)return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if(cause instanceof XiaomaApiError)return error(res,502,cause.code);
          throw cause;
        }
      }
      if (req.method==='GET'&&/^devices\/[a-f0-9]{32}\/command-readiness$/.test(resource)) {
        const deviceId=resource.split('/')[1];
        const device=await db.prepare('SELECT * FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        if (!device.vendor_mac||device.vendor_address===null||device.vendor_class_id===null||device.vendor_data_class) return error(res,409,'CONTROL_NOT_LINKED');
        try {
          const [check]=await readControls([device],membership.role,provider,now,{includeOffline:true});
          return json(res,200,check);
        } catch (cause) {
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
          throw cause;
        }
      }
      if (req.method==='GET'&&/^devices\/[a-f0-9]{32}\/history$/.test(resource)) {
        const deviceId=resource.split('/')[1],from=url.searchParams.get('from'),to=url.searchParams.get('to');
        const start=vendorDateMillis(from),stop=vendorDateMillis(to),interval=url.searchParams.get('interval')||'h';
        const precision=url.searchParams.get('precision')==='1';
        const invalidPrecision=url.searchParams.has('precision')&&!['0','1'].includes(url.searchParams.get('precision'));
        const invalidRange=start===null||stop===null||stop<=start;
        const invalidWindow=!invalidRange&&(precision
          ? stop-start>24*60*60*1000||start<now()-24*60*60*1000||stop>now()+5*60*1000||interval!=='h'
          : stop-start>14*24*60*60*1000||!['h','d'].includes(interval));
        if (invalidPrecision||invalidRange||invalidWindow) return error(res,400,'INVALID_HISTORY_RANGE');
        const device=await db.prepare('SELECT id,site_id,vendor_mac,vendor_address,vendor_data_class,vendor_unit FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        if (!device.vendor_mac||!device.vendor_data_class||device.vendor_address===null) return error(res,409,'SENSOR_NOT_LINKED');
        try {
          const rows=await provider.fetchHistory({mac:device.vendor_mac,address:device.vendor_address,
            dataClass:device.vendor_data_class,startTime:from,stopTime:to,timeClass:interval,timeNumber:1,...(precision?{highPrecision:true}:{})});
          return json(res,200,{deviceId,channel:device.vendor_data_class,unit:device.vendor_unit||'',from,to,interval,precision,
            points:rows.slice(-1000),truncated:rows.length>1000});
        } catch(cause) {
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError) return error(res,502,cause.code);
          throw cause;
        }
      }
      if (req.method==='GET'&&resource==='alerts') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        try { await refreshAlerts?.(); } catch {}
        if (!ids.length) return json(res,200,{alerts:[]});
        const alerts=await db.prepare(`SELECT a.*,ack.acknowledged_at AS user_acknowledged_at
          FROM alerts a LEFT JOIN alert_acknowledgements ack ON ack.alert_id=a.id AND ack.user_id=?
          WHERE a.tenant_id=? AND a.site_id IN (${ids.map(()=>'?').join(',')})
          ORDER BY a.occurred_at DESC LIMIT 500`).all(user.id,tenantId,...ids);
        return json(res,200,{alerts});
      }
      if (req.method==='POST'&&resource.match(/^alerts\/[a-f0-9]{32}\/ack$/)) {
        if (membership.role==='viewer'||membership.role==='support') return error(res,403,'FORBIDDEN');
        const alertId=resource.split('/')[1];
        const alert=await db.prepare('SELECT id,site_id FROM alerts WHERE tenant_id=? AND id=?').get(tenantId,alertId);
        if (!alert||!siteIds.includes(alert.site_id)) return error(res,404,'NOT_FOUND');
        const saved=await db.prepare(`INSERT INTO alert_acknowledgements (alert_id,user_id,acknowledged_at)
          VALUES (?,?,?) ON CONFLICT DO NOTHING`).run(alertId,user.id,iso(now()));
        if(saved.changes) await audit(db,tenantId,user.id,'alert.ack','alert',alertId,{},now());
        return json(res,200,{ok:true});
      }
      if (req.method==='GET'&&resource==='commands') {
        const ids=selectedSiteIds(url,siteIds);if (!ids) return error(res,404,'NOT_FOUND');
        if (!ids.length) return json(res,200,{commands:[]});
        const siteList=ids.map(()=>'?').join(',');
        const timedOut=await db.prepare(`UPDATE commands SET state='unconfirmed' WHERE tenant_id=? AND site_id IN (${siteList})
          AND state IN ('sent','submitting') AND provider_command_id IS NULL AND expires_at<=?
          RETURNING id,initiated_by`).all(tenantId,...ids,iso(now()));
        for (const row of timedOut) await audit(db,tenantId,row.initiated_by,'command.confirmation_timeout','command',row.id,{},now());
        const commands=await db.prepare(`SELECT commands.*,users.email AS initiated_by_email FROM commands
          JOIN users ON users.id=commands.initiated_by
          WHERE commands.tenant_id=? AND commands.site_id IN (${siteList})
          ORDER BY commands.created_at DESC LIMIT 100`).all(tenantId,...ids);
        return json(res,200,{commands});
      }
      if (req.method==='POST'&&resource==='commands') {
        if (!controlRoles.has(membership.role)) return error(res,403,'FORBIDDEN');
        const key=clean(req.headers['idempotency-key']);
        if (!key||key.length>128) return error(res,400,'IDEMPOTENCY_KEY_REQUIRED');
        const body=await bodyJson(req),deviceId=clean(body.deviceId),action=clean(body.action);
        const device=await db.prepare('SELECT * FROM devices WHERE tenant_id=? AND id=?').get(tenantId,deviceId);
        if (!device||!siteIds.includes(device.site_id)) return error(res,404,'NOT_FOUND');
        if (!device.vendor_device_id||(!device.vendor_mac&&device.connection_status!=='online')) return error(res,409,'DEVICE_UNAVAILABLE');
        if (device.vendor_mac&&!provider.isCommandAllowed?.(device.vendor_device_id,device.vendor_method)) return error(res,409,'COMMAND_NOT_ENABLED');
        if (!JSON.parse(device.capabilities).includes(action)) return error(res,400,'UNSUPPORTED_ACTION');
        if (action==='percentage'&&(!Number.isInteger(body.value)||body.value<0||body.value>100)) return error(res,400,'INVALID_PERCENTAGE');
        const valueJson=body.value===undefined?null:JSON.stringify(body.value);
        if (valueJson?.length>2048) return error(res,400,'VALUE_TOO_LARGE');
        const timestamp=now(),expiresAt=iso(timestamp+30000),id=uid();
        // Claim the key before dispatch, including concurrent requests on separate connections.
        const claim=await db.prepare('INSERT INTO commands (id,tenant_id,site_id,device_id,initiated_by,action,value_json,idempotency_key,provider_command_id,state,created_at,expires_at,confirmed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(tenant_id,idempotency_key) DO NOTHING')
          .run(id,tenantId,device.site_id,device.id,user.id,action,valueJson,key,null,'submitting',iso(timestamp),expiresAt,null);
        if (!claim.changes) {
          const prior=await db.prepare('SELECT * FROM commands WHERE tenant_id=? AND idempotency_key=? AND initiated_by=? AND site_id=? AND device_id=?')
            .get(tenantId,key,user.id,device.site_id,device.id);
          if (!prior||prior.action!==action||prior.value_json!==valueJson) return error(res,409,'IDEMPOTENCY_CONFLICT');
          return json(res,200,{command:prior,replayed:true});
        }
        await audit(db,tenantId,user.id,'command.submit','device',device.id,{commandId:id,action},timestamp);
        let result;
        try { result=await provider.sendCommand({
          vendorDeviceId:device.vendor_device_id,mac:device.vendor_mac,address:device.vendor_address,
          classNum:device.vendor_class_num,deviceClassId:device.vendor_class_id,method:device.vendor_method,
          action,value:body.value,idempotencyKey:key,expiresAt
        }); }
        catch (cause) {
          const knownFailure=cause instanceof ProviderUnavailable||(cause instanceof XiaomaApiError&&[
            'PRECHECK_UNAVAILABLE','DEVICE_OFFLINE','UNSUPPORTED_ACTION','INVALID_DEVICE_IDENTITY',
            'INVALID_MAC','INVALID_ADDRESS','INVALID_METHOD','INVALID_DEVICE_CLASS_ID','INVALID_PERCENTAGE',
            'VENDOR_DEVICE_MISMATCH','VENDOR_REJECTED','COMMAND_EXPIRED','UNKNOWN_DEVICE_STATUS'
          ].includes(cause.code));
          const state=cause instanceof XiaomaApiError&&cause.code==='COMMAND_EXPIRED'?'expired':knownFailure?'failed':'unconfirmed';
          await db.prepare('UPDATE commands SET state=? WHERE tenant_id=? AND id=?').run(state,tenantId,id);
          await audit(db,tenantId,user.id,'command.result','command',id,{state,error:cause instanceof XiaomaApiError?cause.code:'PROVIDER_UNAVAILABLE'},now());
          if (cause instanceof ProviderUnavailable) return error(res,503,'PROVIDER_NOT_CONFIGURED');
          if (cause instanceof XiaomaApiError&&['DEVICE_OFFLINE','UNKNOWN_DEVICE_STATUS','COMMAND_EXPIRED'].includes(cause.code)) return error(res,409,cause.code);
          if (cause instanceof XiaomaApiError&&cause.code==='VENDOR_DEVICE_MISMATCH') return error(res,409,'VENDOR_DEVICE_MISMATCH');
          if (cause instanceof XiaomaApiError&&cause.code==='PRECHECK_UNAVAILABLE') return error(res,502,'PRECHECK_UNAVAILABLE');
          if (cause instanceof XiaomaApiError&&cause.code==='UNSUPPORTED_ACTION') return error(res,400,'UNSUPPORTED_ACTION');
          if (cause instanceof XiaomaApiError&&cause.code==='VENDOR_REJECTED') return error(res,502,'PROVIDER_REJECTED');
          if (cause instanceof XiaomaApiError&&knownFailure) return error(res,400,cause.code);
          return json(res,202,{command:await db.prepare('SELECT * FROM commands WHERE id=? AND tenant_id=?').get(id,tenantId),warning:'PROVIDER_RESULT_UNKNOWN'});
        }
        const state=!result?.accepted?'failed':result.confirmed===true?'confirmed':'sent';
        await db.prepare('UPDATE commands SET state=?,provider_command_id=?,confirmed_at=? WHERE tenant_id=? AND id=?')
          .run(state,result?.providerCommandId||null,state==='confirmed'?iso(now()):null,tenantId,id);
        await audit(db,tenantId,user.id,'command.result','command',id,{state},now());
        if (state==='failed') return error(res,502,'PROVIDER_REJECTED');
        return json(res,202,{command:await db.prepare('SELECT * FROM commands WHERE id=? AND tenant_id=?').get(id,tenantId)});
      }
      if (req.method==='GET'&&/^commands\/[a-f0-9]{32}$/.test(resource)) {
        const id=resource.split('/')[1];
        let command=await db.prepare(`SELECT commands.*,users.email AS initiated_by_email FROM commands
          JOIN users ON users.id=commands.initiated_by WHERE commands.tenant_id=? AND commands.id=?`).get(tenantId,id);
        if (!command||!siteIds.includes(command.site_id)) return error(res,404,'NOT_FOUND');
        if (command.state==='sent'&&command.provider_command_id) {
          try {
            const result=await provider.getCommandStatus({providerCommandId:command.provider_command_id});
            if (result?.confirmed===true||result?.failed===true) {
              const state=result.confirmed?'confirmed':'failed';
              const confirmedAt=result.confirmed?iso(now()):null;
              await db.prepare('UPDATE commands SET state=?,confirmed_at=? WHERE tenant_id=? AND id=?').run(state,confirmedAt,tenantId,id);
              command={...command,state,confirmed_at:confirmedAt};
              await audit(db,tenantId,user.id,'command.confirmation','command',id,{state},now());
            }
          } catch(cause) {if (!(cause instanceof ProviderUnavailable)) throw cause}
        }
        if (['sent','submitting'].includes(command.state)&&command.expires_at<=iso(now())) {
          await db.prepare("UPDATE commands SET state='unconfirmed' WHERE tenant_id=? AND id=?").run(tenantId,id);
          command={...command,state:'unconfirmed'};
          await audit(db,tenantId,user.id,'command.confirmation_timeout','command',id,{},now());
        }
        return json(res,200,{command});
      }
      if (req.method==='GET'&&resource==='audit') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        return json(res,200,{events:await db.prepare('SELECT * FROM audit_events WHERE tenant_id=? ORDER BY created_at DESC LIMIT 100').all(tenantId)});
      }
      if (req.method==='POST'&&resource==='farms') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const name=clean((await bodyJson(req)).name);if (!name||name.length>120) return error(res,400,'INVALID_NAME');
        const id=uid();await db.prepare('INSERT INTO farms (id,tenant_id,name,created_at) VALUES (?,?,?,?)').run(id,tenantId,name,iso(now()));
        await audit(db,tenantId,user.id,'farm.create','farm',id,{name},now());return json(res,201,{id,name});
      }
      if (req.method==='POST'&&resource==='sites') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const body=await bodyJson(req),name=clean(body.name),farmId=clean(body.farmId);
        if (!name||name.length>120) return error(res,400,'INVALID_NAME');
        if (!await db.prepare('SELECT id FROM farms WHERE tenant_id=? AND id=?').get(tenantId,farmId)) return error(res,404,'FARM_NOT_FOUND');
        const id=uid();await db.prepare('INSERT INTO sites (id,tenant_id,farm_id,name,created_at) VALUES (?,?,?,?,?)').run(id,tenantId,farmId,name,iso(now()));
        await audit(db,tenantId,user.id,'site.create','site',id,{name,farmId},now());return json(res,201,{id,name,farmId});
      }
      if (req.method==='GET'&&resource==='users') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const rows=await db.prepare(`SELECT users.id,users.email,memberships.role,memberships.expires_at,
          ${resetEligible} AS eligible FROM memberships JOIN users ON users.id=memberships.user_id
          WHERE memberships.tenant_id=? ORDER BY users.email`).all(tenantId,iso(now()),tenantId);
        const users=await Promise.all(rows.map(async ({eligible,...row})=>({
          ...row,canResetPassword:Boolean(eligible),siteIds:(await db.prepare('SELECT site_id FROM user_sites WHERE tenant_id=? AND user_id=?').all(tenantId,row.id)).map(item=>item.site_id)
        })));
        return json(res,200,{users});
      }
      if (req.method==='POST'&&resource==='users') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const body=await bodyJson(req),email=clean(body.email).toLowerCase(),role=clean(body.role);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!roles.has(role)||role==='support'||role==='owner') return error(res,400,'INVALID_USER');
        let hashed;try{hashed=hashPassword(body.password)}catch{return error(res,400,'WEAK_PASSWORD')}
        const existing=await db.prepare('SELECT id FROM users WHERE email=?').get(email);
        if (existing) return error(res,409,'USER_EXISTS');
        const requested=Array.isArray(body.siteIds)?body.siteIds:[];
        if (requested.some(id=>typeof id!=='string')||new Set(requested).size!==requested.length) return error(res,400,'INVALID_SITE_SCOPE');
        if (role!=='owner'&&requested.some(id=>!siteIds.includes(id))) return error(res,400,'INVALID_SITE_SCOPE');
        if (role==='owner'&&!(await validSiteScope(db,tenantId,requested))) return error(res,400,'INVALID_SITE_SCOPE');
        const id=uid();await db.transaction(async()=>{
          await db.prepare('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)').run(id,email,hashed,iso(now()));
          await db.prepare('INSERT INTO memberships (tenant_id,user_id,role) VALUES (?,?,?)').run(tenantId,id,role);
          for(const siteId of requested) await db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenantId,id,siteId);
          await audit(db,tenantId,user.id,'user.create','user',id,{email,role,siteIds:requested},now());
        });
        return json(res,201,{id,email,role});
      }
      if (req.method==='POST'&&/^users\/[a-f0-9]{32}\/reset-password$/.test(resource)) {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const targetId=resource.split('/')[1];
        const target=await db.prepare(`SELECT password_hash FROM users WHERE id=? AND ${resetEligible}`)
          .get(targetId,tenantId,iso(now()));
        if (!target) return error(res,404,'NOT_FOUND');
        const {currentPassword,newPassword}=await bodyJson(req);
        const actor=await db.prepare('SELECT password_hash FROM users WHERE id=?').get(user.id);
        if (!verifyPassword(currentPassword,actor?.password_hash)) return error(res,403,'INVALID_PASSWORD');
        if (typeof newPassword!=='string'||newPassword.trim().length<12) return error(res,400,'WEAK_PASSWORD');
        if (newPassword===currentPassword||verifyPassword(newPassword,target.password_hash)) return error(res,400,'CHOOSE_DIFFERENT_PASSWORD');
        const hashed=hashPassword(newPassword);
        const updated=await db.transaction(async()=>{
          const result=await db.prepare(`UPDATE users SET password_hash=? WHERE id=? AND password_hash=? AND ${resetEligible}`)
            .run(hashed,targetId,target.password_hash,tenantId,iso(now()));
          if (!result.changes) return false;
          await db.prepare('DELETE FROM sessions WHERE user_id=?').run(targetId);
          await audit(db,tenantId,user.id,'user.password.reset','user',targetId,{},now());
          return true;
        });
        if (!updated) return error(res,409,'ACCOUNT_CHANGED');
        return json(res,200,{ok:true});
      }
      if (req.method==='PUT'&&/^users\/[a-f0-9]{32}\/scope$/.test(resource)) {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const targetId=resource.split('/')[1],target=await db.prepare('SELECT role FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,targetId);
        if (!target||target.role==='support') return error(res,404,'NOT_FOUND');
        if (targetId===user.id) return error(res,409,'CANNOT_CHANGE_OWN_SCOPE');
        const body=await bodyJson(req),role=clean(body.role),requested=body.siteIds;
        if (!roles.has(role)||role==='support'||role==='owner'||!Array.isArray(requested)||requested.some(id=>typeof id!=='string')||new Set(requested).size!==requested.length) return error(res,400,'INVALID_SCOPE');
        if (!(await validSiteScope(db,tenantId,requested))) return error(res,400,'INVALID_SCOPE');
        await db.transaction(async()=>{
          await db.prepare('UPDATE memberships SET role=? WHERE tenant_id=? AND user_id=?').run(role,tenantId,targetId);
          await db.prepare('DELETE FROM user_sites WHERE tenant_id=? AND user_id=?').run(tenantId,targetId);
          for(const siteId of requested) await db.prepare('INSERT INTO user_sites (tenant_id,user_id,site_id) VALUES (?,?,?)').run(tenantId,targetId,siteId);
          await audit(db,tenantId,user.id,'user.scope.update','user',targetId,{role,siteIds:requested},now());
        });
        return json(res,200,{ok:true});
      }
      if (req.method==='DELETE'&&/^users\/[a-f0-9]{32}$/.test(resource)) {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const targetId=resource.split('/')[1];
        if (targetId===user.id) return error(res,409,'CANNOT_REMOVE_SELF');
        const target=await db.prepare('SELECT role FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,targetId);
        if (!target) return error(res,404,'NOT_FOUND');
        await db.prepare('DELETE FROM memberships WHERE tenant_id=? AND user_id=?').run(tenantId,targetId);
        await audit(db,tenantId,user.id,'user.access.remove','user',targetId,{role:target.role},now());
        return json(res,200,{ok:true});
      }
      if (req.method==='POST'&&resource==='support-grants') {
        if (!platformOwner) return error(res,403,'FORBIDDEN');
        const body=await bodyJson(req),email=clean(body.email).toLowerCase(),minutes=Number(body.minutes);
        if (!Number.isInteger(minutes)||minutes<1||minutes>1440) return error(res,400,'INVALID_DURATION');
        const support=await db.prepare('SELECT id FROM users WHERE email=?').get(email);if (!support) return error(res,404,'USER_NOT_FOUND');
        const expiresAt=iso(now()+minutes*60000);
        const existing=await db.prepare('SELECT role FROM memberships WHERE tenant_id=? AND user_id=?').get(tenantId,support.id);
        if (existing&&existing.role!=='support') return error(res,409,'EXISTING_MEMBER');
        await db.prepare("INSERT INTO memberships (tenant_id,user_id,role,expires_at) VALUES (?,?,'support',?) ON CONFLICT(tenant_id,user_id) DO UPDATE SET expires_at=excluded.expires_at").run(tenantId,support.id,expiresAt);
        await audit(db,tenantId,user.id,'support.grant','user',support.id,{expiresAt},now());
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
