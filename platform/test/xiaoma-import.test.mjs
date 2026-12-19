import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db.mjs';
import { createApp } from '../src/app.mjs';
import { hashPassword, uid } from '../src/security.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const now=Date.parse('2026-12-10T10:00:00.000Z');
const mac='010203040506071';
const rows=[
  {mac,address:2,classNum:'A000018',method:0,dataClass:'temperature',name:'Temp',unit:'℃'},
  {mac,address:2,classNum:'A000019',method:0,dataClass:'humidity',name:'Rh',unit:'%'},
  {mac,address:1,classNum:'A000020',method:0,dataClass:'soil_temperature',name:'Soil-Temp',unit:'℃'},
  {mac,address:1,classNum:'B000022',method:2,dataClass:null,name:'cooling pad',unit:null},
  {mac,address:9,classNum:'B000023',method:3,dataClass:null,name:'Shade',unit:null}
];
function insert(db,table,fields) {
  const keys=Object.keys(fields);
  db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(()=>'?').join(',')})`).run(...Object.values(fields));
}
async function request(base,path,{method='GET',cookie,body,headers={}}={}) {
  const response=await fetch(base+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}

test('owner imports a vendor gateway once; customer sees only its mapped sensors',async()=>{
  let current=now;
  const db=openDatabase();
  const ids=Object.fromEntries(['owner','customer','other','tenant','otherTenant','farm','otherFarm','site','otherSite'].map(name=>[name,uid()]));
  const stamp=new Date(now).toISOString();
  for(const [id,name] of [[ids.tenant,'Customer'],[ids.otherTenant,'Other']]) insert(db,'tenants',{id,name,created_at:stamp});
  for(const [id,email] of [[ids.owner,'admin@example.test'],[ids.customer,'customer@example.test'],[ids.other,'other@example.test']]) insert(db,'users',{id,email,password_hash:hashPassword('Strong test password 123'),created_at:stamp});
  insert(db,'platform_owners',{user_id:ids.owner,created_at:stamp});
  insert(db,'memberships',{tenant_id:ids.tenant,user_id:ids.customer,role:'worker'});
  insert(db,'memberships',{tenant_id:ids.otherTenant,user_id:ids.other,role:'worker'});
  insert(db,'farms',{id:ids.farm,tenant_id:ids.tenant,name:'Farm',created_at:stamp});
  insert(db,'farms',{id:ids.otherFarm,tenant_id:ids.otherTenant,name:'Other farm',created_at:stamp});
  insert(db,'sites',{id:ids.site,tenant_id:ids.tenant,farm_id:ids.farm,name:'Greenhouse-03',created_at:stamp});
  insert(db,'sites',{id:ids.otherSite,tenant_id:ids.otherTenant,farm_id:ids.otherFarm,name:'Other site',created_at:stamp});
  insert(db,'user_sites',{tenant_id:ids.tenant,user_id:ids.customer,site_id:ids.site});
  insert(db,'user_sites',{tenant_id:ids.otherTenant,user_id:ids.other,site_id:ids.otherSite});
  let sent=0;
  const statusCalls=[];
  const historyCalls=[];
  const logCalls=[];
  const provider={
    async listDevices(){return rows},
    async fetchReadings(){return [
      {mac,address:2,dataClass:'temperature',value:22,measuredAtVendor:'2026-12-10 09:00:00'},
      {mac,address:2,dataClass:'temperature',value:24,measuredAtVendor:'2026-12-10 09:30:00'},
      {mac,address:2,dataClass:'humidity',value:64,measuredAtVendor:'2026-12-10 09:30:00'},
      {mac,address:1,dataClass:'soil_temperature',value:19,measuredAtVendor:'2026-12-10 09:30:00'},
      {mac,address:7,dataClass:'humidity',value:60,measuredAtVendor:'2026-12-10 09:45:00'}
    ]},
    async getOnlineStatus(){return {mac,online:true,onlineTimeVendor:'2026-12-10 09:31:00'}},
    async getControlStatus(query){statusCalls.push(query);return {statusCode:5}},
    async fetchControlLog(query){logCalls.push(query);return {items:[{commandCode:5,count:1,timeVendor:'2026-12-10 09:00:00',targetNumber:null,type:0}],pages:1,total:1}},
    async fetchHistory(query){historyCalls.push(query);return [{value:22,timeVendor:'2026-12-10 09:00:00'}]},
    async sendCommand(){sent++;throw new Error('Must not send')}
  };
  const app=createApp({db,provider,now:()=>current,secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${app.address().port}`;
  const login=async email=>(await request(base,'/api/login',{method:'POST',body:{email,password:'Strong test password 123'}})).cookie;
  try {
    const owner=await login('admin@example.test'),customer=await login('customer@example.test'),other=await login('other@example.test');
    const path='/api/admin/vendor/import';
    assert.equal((await request(base,path,{method:'POST',cookie:customer,body:{tenantId:ids.tenant,siteId:ids.site,mac}})).status,403);
    const created=await request(base,path,{method:'POST',cookie:owner,body:{tenantId:ids.tenant,siteId:ids.site,mac}});
    assert.equal(created.status,201);
    assert.equal(created.data.imported,5);
    const repeated=await request(base,path,{method:'POST',cookie:owner,body:{tenantId:ids.tenant,siteId:ids.site,mac}});
    assert.equal(repeated.status,200);
    assert.equal(repeated.data.imported,0);
    assert.equal((await request(base,path,{method:'POST',cookie:owner,body:{tenantId:ids.otherTenant,siteId:ids.otherSite,mac}})).status,409);
    const devices=(await request(base,`/api/tenants/${ids.tenant}/devices`,{cookie:customer})).data.devices;
    assert.equal(devices.length,5);
    assert.equal(devices.find(item=>item.name==='cooling pad').vendor_class_id,1006);
    assert.equal(devices.find(item=>item.name==='Shade').vendor_class_id,1007);
    const switchDevice=devices.find(item=>item.name==='cooling pad');
    const shadeDevice=devices.find(item=>item.name==='Shade');
    assert.equal(switchDevice.command_enabled,false);
    assert.equal((await request(base,`/api/tenants/${ids.tenant}/commands`,{method:'POST',cookie:customer,headers:{'Idempotency-Key':'unapproved-switch'},body:{deviceId:switchDevice.id,action:'open'}})).status,409);
    const switchStatusPath=`/api/tenants/${ids.tenant}/devices/${switchDevice.id}/control-status`;
    const switchStatus=await request(base,switchStatusPath,{cookie:customer});
    assert.equal(switchStatus.status,200);
    assert.equal(switchStatus.data.statusCode,5);
    assert.equal(switchStatus.data.connection.online,true);
    assert.deepEqual(statusCalls,[{mac,address:1,deviceClassId:1006}]);
    assert.equal((await request(base,switchStatusPath,{cookie:other})).status,404);
    const controlLogPath=`/api/tenants/${ids.tenant}/devices/${switchDevice.id}/control-log`;
    assert.equal((await request(base,controlLogPath,{cookie:other})).status,404);
    assert.equal((await request(base,controlLogPath+'?page=0',{cookie:customer})).status,400);
    const controlLog=await request(base,controlLogPath,{cookie:customer});
    assert.equal(controlLog.status,200);
    assert.deepEqual(controlLog.data.items,[{commandCode:5,count:1,timeVendor:'2026-12-10 09:00:00',targetNumber:null,type:0}]);
    assert.deepEqual(logCalls,[{mac,address:1,deviceClassId:1006,page:1}]);
    assert.equal(sent,0);
    const diagnosisPath=`/api/admin/vendor/telemetry?tenantId=${ids.tenant}&siteId=${ids.site}`;
    assert.equal((await request(base,diagnosisPath,{cookie:customer})).status,403);
    assert.equal((await request(base,`/api/admin/vendor/telemetry?tenantId=${ids.tenant}&siteId=${ids.otherSite}`,{cookie:owner})).status,404);
    const diagnosis=await request(base,diagnosisPath,{cookie:owner});
    assert.equal(diagnosis.status,200);
    assert.deepEqual(diagnosis.data.gateways.map(({vendorReadingCount,sensorCount,matchedSensorCount,latestVendorTime,latestMappedTime,unmappedReadingCount})=>({vendorReadingCount,sensorCount,matchedSensorCount,latestVendorTime,latestMappedTime,unmappedReadingCount})),[
      {vendorReadingCount:5,sensorCount:3,matchedSensorCount:3,latestVendorTime:'2026-12-10 09:45:00',latestMappedTime:'2026-12-10 09:30:00',unmappedReadingCount:1}
    ]);
    const live=await request(base,`/api/tenants/${ids.tenant}/live`,{cookie:customer});
    assert.equal(live.status,200);
    assert.equal(live.data.readings.length,3);
    assert.equal(live.data.readings.find(item=>item.channel==='temperature').value,24);
    assert.equal(live.data.connections[0].online,true);
    const sensor=devices.find(item=>item.vendor_data_class==='temperature');
    assert.equal((await request(base,`/api/tenants/${ids.tenant}/devices/${sensor.id}/control-status`,{cookie:customer})).status,409);
    assert.equal((await request(base,`/api/tenants/${ids.tenant}/devices/${sensor.id}/control-log`,{cookie:customer})).status,409);
    const detail=await request(base,`/api/tenants/${ids.tenant}/devices/${sensor.id}/live`,{cookie:customer});
    assert.equal(detail.data.readings.length,1);
    const historyPath=`/api/tenants/${ids.tenant}/devices/${sensor.id}/history`;
    const historyQuery='?from=2026-12-09T00%3A00%3A00&to=2026-12-10T00%3A00%3A00&interval=h';
    const history=await request(base,historyPath+historyQuery,{cookie:customer});
    assert.equal(history.status,200);
    assert.deepEqual(history.data.points,[{value:22,timeVendor:'2026-12-10 09:00:00'}]);
    assert.deepEqual(historyCalls,[{mac,address:2,dataClass:'temperature',startTime:'2026-12-09T00:00:00',stopTime:'2026-12-10T00:00:00',timeClass:'h',timeNumber:1}]);
    const preciseQuery='?from=2026-12-10T00%3A00%3A00&to=2026-12-10T10%3A00%3A00&interval=h&precision=1';
    const precise=await request(base,historyPath+preciseQuery,{cookie:customer});
    assert.equal(precise.status,200);
    assert.equal(precise.data.precision,true);
    assert.deepEqual(historyCalls[1],{mac,address:2,dataClass:'temperature',startTime:'2026-12-10T00:00:00',stopTime:'2026-12-10T10:00:00',timeClass:'h',timeNumber:1,highPrecision:true});
    assert.equal((await request(base,historyPath+preciseQuery,{cookie:other})).status,404);
    assert.equal((await request(base,historyPath+'?from=2026-12-09T00%3A00%3A00&to=2026-12-10T10%3A00%3A00&interval=h&precision=1',{cookie:customer})).status,400);
    assert.equal((await request(base,historyPath+'?from=2026-12-10T00%3A00%3A00&to=2026-12-10T10%3A00%3A00&interval=d&precision=1',{cookie:customer})).status,400);
    assert.equal((await request(base,historyPath+'?from=2026-12-10T00%3A00%3A00&to=2026-12-10T10%3A00%3A00&precision=bad',{cookie:customer})).status,400);
    assert.equal((await request(base,historyPath+historyQuery,{cookie:other})).status,404);
    assert.equal((await request(base,historyPath+'?from=2026-12-10T00%3A00%3A00&to=2026-12-09T00%3A00%3A00',{cookie:customer})).status,400);
    assert.equal((await request(base,`/api/tenants/${ids.tenant}/devices/${switchDevice.id}/history`+historyQuery,{cookie:customer})).status,409);
    assert.equal(historyCalls.length,2);
    assert.equal((await request(base,`/api/tenants/${ids.tenant}/live`,{cookie:other})).status,404);
    assert.equal((await request(base,`/api/tenants/${ids.otherTenant}/live`,{cookie:other})).data.readings.length,0);
    assert.equal(sent,0);
    provider.isCommandAllowed=(identity,method)=>identity===switchDevice.vendor_device_id&&method===2;
    provider.sendCommand=async command=>{sent++;assert.equal(command.action,'open');return {accepted:true,confirmed:false,providerCommandId:null}};
    const enabledDevices=(await request(base,`/api/tenants/${ids.tenant}/devices`,{cookie:customer})).data.devices;
    assert.equal(enabledDevices.find(item=>item.id===switchDevice.id).command_enabled,true);
    assert.equal(enabledDevices.find(item=>item.id===shadeDevice.id).command_enabled,false);
    assert.equal((await request(base,`/api/tenants/${ids.tenant}/commands`,{method:'POST',cookie:customer,headers:{'Idempotency-Key':'still-locked-shade'},body:{deviceId:shadeDevice.id,action:'collapse'}})).status,409);
    const readinessPath=`/api/tenants/${ids.tenant}/devices/${switchDevice.id}/command-readiness`;
    const readiness=await request(base,readinessPath,{cookie:customer});
    assert.equal(readiness.status,200);
    assert.equal(readiness.data.ready,true);
    assert.equal(readiness.data.vendorMatches,true);
    assert.deepEqual(readiness.data.actions,[{action:'open',controlCode:5},{action:'close',controlCode:6}]);
    assert.equal((await request(base,readinessPath,{cookie:other})).status,404);
    const batchPath=`/api/tenants/${ids.tenant}/control-readiness`;
    assert.equal((await request(base,batchPath,{cookie:other})).status,404);
    assert.equal((await request(base,batchPath+'?site_id='+ids.otherSite,{cookie:customer})).status,404);
    const originalOnline=provider.getOnlineStatus,originalCatalogue=provider.listDevices;
    let onlineQueries=0,catalogueQueries=0,connected=false;
    provider.getOnlineStatus=async()=>{onlineQueries++;return {mac,online:connected}};
    provider.listDevices=async()=>{catalogueQueries++;return rows};
    const statusCount=statusCalls.length;
    const disconnected=await request(base,batchPath+'?site_id='+ids.site,{cookie:customer});
    assert.equal(disconnected.status,200);
    assert.equal(disconnected.data.checks.length,2);
    assert.ok(disconnected.data.checks.every(c=>!c.ready&&c.skipped==='DEVICE_OFFLINE'));
    assert.equal(onlineQueries,1);
    assert.equal(statusCalls.length,statusCount);
    assert.equal(catalogueQueries,0);
    connected=true;
    const reconnected=await request(base,batchPath+'?site_id='+ids.site,{cookie:customer});
    assert.deepEqual(reconnected.data.checks.filter(c=>c.ready).map(c=>c.deviceId),[switchDevice.id]);
    assert.equal(onlineQueries,2);
    assert.equal(statusCalls.length,statusCount+2);
    assert.equal(catalogueQueries,1);
    assert.equal(sent,0);
    provider.getOnlineStatus=originalOnline;
    provider.listDevices=originalCatalogue;
    const checkPath='/api/admin/vendor/equipment-check';
    provider.inspectEquipment=async()=>[{path:'/v6/monitor/all',state:'ok',count:0}];
    assert.equal((await request(base,checkPath,{cookie:customer})).status,403);
    assert.equal((await request(base,checkPath,{cookie:owner})).data.checks.length,1);
    const originalStatus=provider.getControlStatus;
    provider.getControlStatus=async()=>{throw Error('offline')};
    const unavailable=(await request(base,readinessPath,{cookie:customer})).data;
    assert.equal(unavailable.ready,false);
    assert.equal(unavailable.statusAvailable,false);
    provider.getControlStatus=originalStatus;
    db.prepare("UPDATE memberships SET role='viewer' WHERE user_id=?").run(ids.customer);
    assert.equal((await request(base,readinessPath,{cookie:customer})).data.ready,false);
    assert.ok((await request(base,batchPath,{cookie:customer})).data.checks.every(c=>!c.ready&&!c.commandEnabled));
    assert.equal((await request(base,`/api/tenants/${ids.tenant}/devices`,{cookie:customer})).data.devices.some(d=>d.command_enabled),false);
    db.prepare("UPDATE memberships SET role='worker' WHERE user_id=?").run(ids.customer);
    const command=await request(base,`/api/tenants/${ids.tenant}/commands`,{method:'POST',cookie:customer,headers:{'Idempotency-Key':'approved-switch'},body:{deviceId:switchDevice.id,action:'open'}});
    assert.equal(command.status,202);
    assert.equal(command.data.command.state,'sent');
    assert.equal(sent,1);
    const replay=(cookie,action)=>request(base,`/api/tenants/${ids.tenant}/commands`,{method:'POST',cookie,
      headers:{'Idempotency-Key':'approved-switch'},body:{deviceId:switchDevice.id,action}});
    assert.equal((await replay(customer,'open')).data.replayed,true);
    assert.equal((await replay(owner,'open')).status,409);
    assert.equal((await replay(customer,'close')).status,409);
    assert.equal(sent,1);
    const commandList=await request(base,`/api/tenants/${ids.tenant}/commands`,{cookie:customer});
    assert.equal(commandList.data.commands[0].initiated_by_email,'customer@example.test');
    assert.equal(commandList.data.commands[0].state,'sent');
    current+=31000;
    const afterDeadline=await request(base,`/api/tenants/${ids.tenant}/commands`,{cookie:customer});
    assert.equal(afterDeadline.data.commands[0].state,'unconfirmed');
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE target_id=? AND action='command.confirmation_timeout'").get(command.data.command.id).n,1);
    assert.equal(sent,1);
  } finally {await new Promise(resolve=>app.close(resolve));db.close()}
});

test('existing device databases receive the supplier identity columns',()=>{
  const dir=mkdtempSync(join(tmpdir(),'mig-farm-migrate-'));
  const path=join(dir,'old.sqlite');
  try {
    const old=new DatabaseSync(path);
    old.exec(`CREATE TABLE devices (
      id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, site_id TEXT NOT NULL,
      name TEXT NOT NULL, kind TEXT NOT NULL, vendor_device_id TEXT,
      capabilities TEXT NOT NULL DEFAULT '[]', connection_status TEXT NOT NULL DEFAULT 'unknown',
      last_seen_at TEXT, created_at TEXT NOT NULL
    )`);
    old.close();
    const migrated=openDatabase(path);
    const columns=new Set(migrated.prepare('PRAGMA table_info(devices)').all().map(item=>item.name));
    for(const name of ['vendor_mac','vendor_address','vendor_class_num','vendor_class_id','vendor_method','vendor_data_class','vendor_unit']) assert.ok(columns.has(name),name);
    migrated.close();
  } finally {rmSync(dir,{recursive:true,force:true})}
});
