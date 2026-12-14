import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db.mjs';
import { createApp } from '../src/app.mjs';
import { checkStaleSensorAlerts, STALE_SENSOR_MS } from '../src/stale-sensor-alerts.mjs';
import { hashPassword, uid } from '../src/security.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function insert(db,table,fields) {
  const keys=Object.keys(fields);
  db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(()=>'?').join(',')})`).run(...Object.values(fields));
}
async function request(base,path,{method='GET',cookie,body}={}) {
  const response=await fetch(base+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}

test('stale sensor alert is deduplicated, acknowledged per user and resolved by fresh data',async()=>{
  const db=openDatabase();
  const ids=Object.fromEntries(['owner','customer','tenant','farm','site','sensor'].map(name=>[name,uid()]));
  let clock=Date.parse('2026-12-14T08:00:00.000Z');
  let measuredAt='2026-07-31T13:50:00';
  let fail=false;
  const mac='88880f1b2e66b60';
  const provider={async fetchReadings(){if(fail)throw new Error('Vendor unavailable');return [{mac,address:1,dataClass:'soil_humidity',value:0,measuredAtVendor:measuredAt}]}};
  const password='Strong test password 123';
  const stamp=new Date(clock-2*STALE_SENSOR_MS).toISOString();
  insert(db,'tenants',{id:ids.tenant,name:'Customer',created_at:stamp});
  for (const [id,email] of [[ids.owner,'owner@example.test'],[ids.customer,'customer@example.test']])
    insert(db,'users',{id,email,password_hash:hashPassword(password),created_at:stamp});
  insert(db,'platform_owners',{user_id:ids.owner,created_at:stamp});
  insert(db,'memberships',{tenant_id:ids.tenant,user_id:ids.customer,role:'worker'});
  insert(db,'farms',{id:ids.farm,tenant_id:ids.tenant,name:'Farm',created_at:stamp});
  insert(db,'sites',{id:ids.site,tenant_id:ids.tenant,farm_id:ids.farm,name:'Greenhouse-03',created_at:stamp});
  insert(db,'user_sites',{tenant_id:ids.tenant,user_id:ids.customer,site_id:ids.site});
  insert(db,'devices',{id:ids.sensor,tenant_id:ids.tenant,site_id:ids.site,name:'Soil-humidity',kind:'sensor',vendor_device_id:`${mac}:1:A000020`,vendor_mac:mac,vendor_address:1,vendor_class_num:'A000020',vendor_method:0,vendor_data_class:'soil_humidity',vendor_unit:'%',capabilities:'[]',created_at:stamp});
  const check=()=>checkStaleSensorAlerts({db,provider,now:()=>clock});
  assert.equal((await check()).created,1);
  assert.equal((await check()).created,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM alerts WHERE category='stale_sensor'").get().count,1);

  const app=createApp({db,provider,now:()=>clock,secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${app.address().port}`;
  try {
    const login=async email=>(await request(base,'/api/login',{method:'POST',body:{email,password}})).cookie;
    const owner=await login('owner@example.test'),customer=await login('customer@example.test');
    const path=`/api/tenants/${ids.tenant}/alerts`;
    const customerAlerts=await request(base,path,{cookie:customer});
    assert.equal(customerAlerts.data.alerts.length,1);
    const alertId=customerAlerts.data.alerts[0].id;
    assert.equal(customerAlerts.data.alerts[0].user_acknowledged_at,null);
    assert.equal((await request(base,`${path}/${alertId}/ack`,{method:'POST',cookie:customer})).status,200);
    assert.ok((await request(base,path,{cookie:customer})).data.alerts[0].user_acknowledged_at);
    assert.equal((await request(base,path,{cookie:owner})).data.alerts[0].user_acknowledged_at,null);

    clock+=60_000;
    measuredAt=new Date(clock-30_000).toISOString();
    assert.equal((await check()).resolved,1);
    assert.ok((await request(base,path,{cookie:owner})).data.alerts[0].resolved_at);

    fail=true;
    assert.equal((await check()).failedGateways,1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM alerts WHERE resolved_at IS NULL").get().count,0);
    fail=false;
    clock+=STALE_SENSOR_MS+1;
    assert.equal((await check()).created,1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM alerts WHERE resolved_at IS NULL").get().count,1);
    const renewedCustomer=await login('customer@example.test');
    assert.equal((await request(base,path,{cookie:renewedCustomer})).data.alerts.length,2);
  } finally { await new Promise(resolve=>app.close(resolve));db.close(); }
});

test('existing alert database gains resolution and personal acknowledgement',()=>{
  const directory=mkdtempSync(join(tmpdir(),'mig-alert-migration-'));
  const path=join(directory,'legacy.sqlite');
  try {
    const old=new DatabaseSync(path);
    old.exec('CREATE TABLE users (id TEXT PRIMARY KEY,email TEXT,password_hash TEXT,created_at TEXT)');
    old.exec('CREATE TABLE alerts (id TEXT PRIMARY KEY,tenant_id TEXT,site_id TEXT,device_id TEXT,category TEXT,severity TEXT,title TEXT,occurred_at TEXT,acknowledged_by TEXT,acknowledged_at TEXT)');
    old.prepare('INSERT INTO users VALUES (?,?,?,?)').run('user-1','old@example.test','hash','2026-12-01T00:00:00Z');
    old.prepare('INSERT INTO alerts VALUES (?,?,?,?,?,?,?,?,?,?)').run('alert-1','tenant-1','site-1',null,'old','info','Old alert','2026-12-01T00:00:00Z','user-1','2026-12-02T00:00:00Z');
    old.close();
    const db=openDatabase(path);
    assert.ok(db.prepare('PRAGMA table_info(alerts)').all().some(column=>column.name==='resolved_at'));
    assert.equal(db.prepare('SELECT acknowledged_at FROM alert_acknowledgements WHERE alert_id=? AND user_id=?').get('alert-1','user-1').acknowledged_at,'2026-12-02T00:00:00Z');
    db.close();
  } finally { rmSync(directory,{recursive:true,force:true}); }
});
