import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db.mjs';
import { createApp } from '../src/app.mjs';
import { hashPassword, uid } from '../src/security.mjs';

const at='2026-12-07T10:00:00.000Z';
const pass='Strong demo password 123';
function insert(db,table,fields) {
  const keys=Object.keys(fields);
  db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(()=>'?').join(',')})`).run(...Object.values(fields));
}
async function start(app) {
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  return `http://127.0.0.1:${app.address().port}`;
}
async function request(base,path,{method='GET',cookie,body,headers={}}={}) {
  const response=await fetch(base+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}

test('tenant and site scopes, roles, command lifecycle, support expiry',async t=>{
  const db=openDatabase(),ids={};let current=Date.parse(at);
  for(const name of ['tenantA','tenantB','admin','ownerA','ownerB','viewerA','workerA','support','farmA','farmB','siteA1','siteA2','siteB','deviceA','deviceB','readingA','readingB']) ids[name]=uid();
  for(const name of ['tenantA','tenantB']) insert(db,'tenants',{id:ids[name],name,created_at:at});
  for(const name of ['admin','ownerA','ownerB','viewerA','workerA','support']) insert(db,'users',{id:ids[name],email:`${name.toLowerCase()}@example.test`,password_hash:hashPassword(pass),created_at:at});
  insert(db,'platform_owners',{user_id:ids.admin,created_at:at});
  for(const [tenant,user,role] of [['tenantA','ownerA','owner'],['tenantB','ownerB','owner'],['tenantA','viewerA','viewer'],['tenantA','workerA','worker']]) insert(db,'memberships',{tenant_id:ids[tenant],user_id:ids[user],role});
  insert(db,'farms',{id:ids.farmA,tenant_id:ids.tenantA,name:'Farm A',created_at:at});
  insert(db,'farms',{id:ids.farmB,tenant_id:ids.tenantB,name:'Farm B',created_at:at});
  for(const [site,tenant,farm] of [['siteA1','tenantA','farmA'],['siteA2','tenantA','farmA'],['siteB','tenantB','farmB']]) insert(db,'sites',{id:ids[site],tenant_id:ids[tenant],farm_id:ids[farm],name:site,created_at:at});
  for(const user of ['viewerA','workerA']) insert(db,'user_sites',{tenant_id:ids.tenantA,user_id:ids[user],site_id:ids.siteA1});
  for(const [device,tenant,site] of [['deviceA','tenantA','siteA1'],['deviceB','tenantB','siteB']]) insert(db,'devices',{id:ids[device],tenant_id:ids[tenant],site_id:ids[site],name:device,kind:'fan',vendor_device_id:device,capabilities:'["open","close"]',connection_status:'online',created_at:at});
  for(const [reading,tenant,site,device] of [['readingA','tenantA','siteA1','deviceA'],['readingB','tenantB','siteB','deviceB']]) insert(db,'sensor_readings',{id:ids[reading],tenant_id:ids[tenant],site_id:ids[site],device_id:ids[device],channel:'temperature',value:31,unit:'C',measured_at:at,received_at:at});

  const app=createApp({db,now:()=>current,secureCookies:false});
  const base=await start(app);
  try {
    await t.test('local web client is served with a restrictive policy',async()=>{
      const response=await fetch(base+'/');
      assert.equal(response.status,200);
      assert.match(response.headers.get('content-security-policy'),/script-src 'self'/);
      assert.match(await response.text(),/Mig Farm Cloud/);
      const controls=await fetch(base+'/controls.css');
      assert.equal(controls.status,200);
      assert.match(await controls.text(),/control-tabs/);
      const design=await fetch(base+'/design.css');
      assert.equal(design.status,200);
      assert.match(design.headers.get('content-type'),/text\/css/);
      assert.match(await design.text(),/\.nav-icon/);
    });
    const login=async name=>(await request(base,'/api/login',{method:'POST',body:{email:`${name.toLowerCase()}@example.test`,password:pass}})).cookie;
    const viewer=await login('viewerA'),worker=await login('workerA'),owner=await login('admin'),customerOwner=await login('ownerA'),support=await login('support');
    await t.test('vendor discovery is owner only and live reads stay inside assigned sites',async()=>{
      assert.equal((await request(base,'/api/admin/vendor/devices',{cookie:owner})).status,503);
      assert.equal((await request(base,'/api/admin/vendor/devices',{cookie:worker})).status,403);
      const deviceC=uid();
      insert(db,'devices',{id:deviceC,tenant_id:ids.tenantA,site_id:ids.siteA2,name:'Other site',kind:'sensor',vendor_device_id:'other-site-mac',created_at:at});
      let vendorReads=0;
      const readOnly={
        async listDevices(){return [{mac:'deviceA'},{mac:'other-site-mac'}]},
        async fetchReadings({vendorDeviceId}){vendorReads++;return [1,2].map(address=>({mac:vendorDeviceId,address,value:24,dataClass:'temperature'}))},
        async getOnlineStatus({mac}){return {mac,online:true}}
      };
      const connected=createApp({db,provider:readOnly,now:()=>current,secureCookies:false});
      const connectedBase=await start(connected);
      try {
        assert.equal((await request(connectedBase,'/api/admin/vendor/devices',{cookie:owner})).data.devices.length,2);
        assert.equal((await request(connectedBase,'/api/admin/vendor/devices',{cookie:viewer})).status,403);
        const allowed=await request(connectedBase,`/api/tenants/${ids.tenantA}/devices/${ids.deviceA}/live`,{cookie:viewer});
        assert.equal(allowed.status,409);
        assert.equal(allowed.data.error,'SENSOR_NOT_LINKED');
        assert.equal(vendorReads,0);
        const sensorId=uid();
        insert(db,'devices',{id:sensorId,tenant_id:ids.tenantA,site_id:ids.siteA1,name:'Temp',kind:'sensor',
          vendor_mac:'gatewayA',vendor_address:1,vendor_data_class:'temperature',created_at:at});
        const sensor=await request(connectedBase,`/api/tenants/${ids.tenantA}/devices/${sensorId}/live`,{cookie:viewer});
        assert.equal(sensor.status,200);
        assert.equal(sensor.data.readings[0].mac,'gatewayA');
        assert.equal(sensor.data.readings.length,1);
        assert.equal((await request(connectedBase,`/api/tenants/${ids.tenantA}/devices/${deviceC}/live`,{cookie:viewer})).status,404);
        assert.equal((await request(connectedBase,`/api/tenants/${ids.tenantB}/devices/${ids.deviceB}/live`,{cookie:viewer})).status,404);
        assert.equal(vendorReads,1);
      } finally {await new Promise(resolve=>connected.close(resolve))}
    });
    await t.test('only MIG platform owner can manage customers and devices',async()=>{
      assert.equal((await request(base,'/api/admin/customers',{cookie:customerOwner})).status,403);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/users`,{cookie:customerOwner})).status,403);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/farms`,{method:'POST',cookie:customerOwner,body:{name:'No access'}})).status,403);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/audit`,{cookie:customerOwner})).status,403);
      assert.equal((await request(base,'/api/me',{cookie:owner})).data.platformOwner,true);
      assert.equal((await request(base,'/api/me',{cookie:customerOwner})).data.platformOwner,false);
      assert.equal((await request(base,'/api/tenants',{cookie:owner})).data.tenants.length,2);
      assert.equal((await request(base,'/api/tenants',{cookie:customerOwner})).data.tenants.length,1);
    });
    await t.test('customer account sees only assigned device and readings',async()=>{
      const created=await request(base,'/api/admin/customers',{method:'POST',cookie:owner,body:{name:'New Customer',siteName:'Greenhouse-03',email:'newcustomer@example.test',password:pass}});
      assert.equal(created.status,201);
      const {tenantId,siteId}=created.data;
      assert.equal((await request(base,`/api/tenants/${tenantId}/sites`,{cookie:owner})).data.sites[0].name,'Greenhouse-03');
      const assigned=await request(base,'/api/admin/devices',{method:'POST',cookie:owner,body:{tenantId,siteId,name:'Customer Controller',kind:'pending-model',vendorDeviceId:'unique-serial-1'}});
      assert.equal(assigned.status,201);
      const duplicate=await request(base,'/api/admin/devices',{method:'POST',cookie:owner,body:{tenantId:ids.tenantA,siteId:ids.siteA1,name:'Duplicate',kind:'pending-model',vendorDeviceId:'unique-serial-1'}});
      assert.equal(duplicate.status,409);
      insert(db,'sensor_readings',{id:uid(),tenant_id:tenantId,site_id:siteId,device_id:assigned.data.id,channel:'temperature',value:28,unit:'C',measured_at:at,received_at:at});
      const customer=(await request(base,'/api/login',{method:'POST',body:{email:'newcustomer@example.test',password:pass}})).cookie;
      assert.deepEqual((await request(base,'/api/tenants',{cookie:customer})).data.tenants.map(t=>t.id),[tenantId]);
      assert.deepEqual((await request(base,`/api/tenants/${tenantId}/devices`,{cookie:customer})).data.devices.map(d=>d.id),[assigned.data.id]);
      assert.equal((await request(base,`/api/tenants/${tenantId}/readings`,{cookie:customer})).data.readings.length,1);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/devices`,{cookie:customer})).status,404);
      assert.equal((await request(base,`/api/tenants/${tenantId}/commands`,{method:'POST',cookie:customer,headers:{'Idempotency-Key':'pending-command'},body:{deviceId:assigned.data.id,action:'open'}})).status,409);
      assert.equal((await request(base,`/api/tenants/${tenantId}/users`,{cookie:customer})).status,403);
    });
    await t.test('viewer sees only assigned site and no other tenant',async()=>{
      const sites=await request(base,`/api/tenants/${ids.tenantA}/sites`,{cookie:viewer});
      assert.deepEqual(sites.data.sites.map(x=>x.id),[ids.siteA1]);
      assert.equal((await request(base,`/api/tenants/${ids.tenantB}/sites`,{cookie:viewer})).status,404);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/readings?site_id=${ids.siteA2}`,{cookie:viewer})).status,404);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/readings`,{cookie:viewer})).data.readings.length,1);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/commands`,{method:'POST',cookie:viewer,headers:{'Idempotency-Key':'viewer-attempt'},body:{deviceId:ids.deviceA,action:'open'}})).status,403);
    });
    await t.test('unconfigured provider never sends, replay uses the same command',async()=>{
      const url=`/api/tenants/${ids.tenantA}/commands`,body={deviceId:ids.deviceA,action:'open'};
      const first=await request(base,url,{method:'POST',cookie:worker,headers:{'Idempotency-Key':'command-1'},body});
      assert.equal(first.status,503);
      const second=await request(base,url,{method:'POST',cookie:worker,headers:{'Idempotency-Key':'command-1'},body});
      assert.equal(second.status,200);assert.equal(second.data.replayed,true);assert.equal(second.data.command.state,'failed');
      assert.equal(db.prepare('SELECT count(*) AS n FROM commands').get().n,1);
    });
    await t.test('opening percentage is validated before reaching the provider',async()=>{
      db.prepare('UPDATE devices SET capabilities=? WHERE id=?').run('["open","close","percentage"]',ids.deviceA);
      const url=`/api/tenants/${ids.tenantA}/commands`;
      const invalid=await request(base,url,{method:'POST',cookie:worker,headers:{'Idempotency-Key':'invalid-percent'},body:{deviceId:ids.deviceA,action:'percentage',value:101}});
      assert.equal(invalid.status,400);
      assert.equal(invalid.data.error,'INVALID_PERCENTAGE');
    });
    await t.test('support is granted a bounded window and expires',async()=>{
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/sites`,{cookie:support})).status,404);
      const grant=await request(base,`/api/tenants/${ids.tenantA}/support-grants`,{method:'POST',cookie:owner,body:{email:'support@example.test',minutes:1}});
      assert.equal(grant.status,201);
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/sites`,{cookie:support})).data.sites.length,2);
      current+=61000;
      assert.equal((await request(base,`/api/tenants/${ids.tenantA}/sites`,{cookie:support})).status,404);
    });
    await t.test('owner cannot attach a site to a farm from another tenant',async()=>{
      const created=await request(base,`/api/tenants/${ids.tenantA}/sites`,{method:'POST',cookie:owner,body:{name:'Invalid',farmId:ids.farmB}});
      assert.equal(created.status,404);
    });
    await t.test('owner cannot grant a user foreign or duplicate site scopes',async()=>{
      const path=`/api/tenants/${ids.tenantA}/users`;
      const foreign=await request(base,path,{method:'POST',cookie:owner,body:{email:'foreign@example.test',password:pass,role:'viewer',siteIds:[ids.siteB]}});
      assert.equal(foreign.status,400);
      const duplicate=await request(base,path,{method:'POST',cookie:owner,body:{email:'duplicate@example.test',password:pass,role:'viewer',siteIds:[ids.siteA1,ids.siteA1]}});
      assert.equal(duplicate.status,400);
    });
    await t.test('provider acceptance and device confirmation remain separate',async()=>{
      let sends=0;
      const provider={
        async sendCommand(){sends++;return {accepted:true,providerCommandId:'vendor-command-1'}},
        async getCommandStatus(){return {confirmed:true}}
      };
      const connected=createApp({db,provider,now:()=>current,secureCookies:false});
      const connectedBase=await start(connected);
      try {
        const url=`/api/tenants/${ids.tenantA}/commands`;
        const first=await request(connectedBase,url,{method:'POST',cookie:worker,headers:{'Idempotency-Key':'connected-command-1'},body:{deviceId:ids.deviceA,action:'open'}});
        assert.equal(first.status,202);assert.equal(first.data.command.state,'sent');
        const replay=await request(connectedBase,url,{method:'POST',cookie:worker,headers:{'Idempotency-Key':'connected-command-1'},body:{deviceId:ids.deviceA,action:'open'}});
        assert.equal(replay.data.replayed,true);assert.equal(sends,1);
        const checked=await request(connectedBase,`${url}/${first.data.command.id}`,{cookie:worker});
        assert.equal(checked.data.command.state,'confirmed');
      } finally {await new Promise(resolve=>connected.close(resolve))}
    });
    await t.test('owner can change and revoke a member’s site access',async()=>{
      const root=`/api/tenants/${ids.tenantA}`;
      const created=await request(base,`${root}/users`,{method:'POST',cookie:owner,body:{email:'scoped@example.test',password:pass,role:'viewer',siteIds:[ids.siteA1]}});
      assert.equal(created.status,201);
      const member=await login('scoped');
      assert.deepEqual((await request(base,`${root}/sites`,{cookie:member})).data.sites.map(s=>s.id),[ids.siteA1]);
      const updated=await request(base,`${root}/users/${created.data.id}/scope`,{method:'PUT',cookie:owner,body:{role:'worker',siteIds:[ids.siteA2]}});
      assert.equal(updated.status,200);
      assert.deepEqual((await request(base,`${root}/sites`,{cookie:member})).data.sites.map(s=>s.id),[ids.siteA2]);
      const removed=await request(base,`${root}/users/${created.data.id}`,{method:'DELETE',cookie:owner});
      assert.equal(removed.status,200);
      assert.equal((await request(base,`${root}/sites`,{cookie:member})).status,404);
    });
  } finally {await new Promise(resolve=>app.close(resolve));db.close()}
});
