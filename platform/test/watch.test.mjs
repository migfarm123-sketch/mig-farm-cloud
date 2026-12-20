import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db.mjs';
import { createApp } from '../src/app.mjs';
import { hashPassword, uid } from '../src/security.mjs';
import { createWatch, evaluateSite, validateProfile, RECENT_MS } from '../src/watch.mjs';
import { createPush,validSubscription } from '../src/push.mjs';

const password='Only for local tests';
function fixture(){
  const db=openDatabase(),tenant=uid(),farm=uid(),site=uid(),other=uid(),temp=uid(),rh=uid();
  const at=new Date().toISOString(),mac='000000000001';
  const insert=(table,row)=>db.prepare(`INSERT INTO ${table} (${Object.keys(row)}) VALUES (${Object.keys(row).map(()=>'?')})`).run(...Object.values(row));
  insert('tenants',{id:tenant,name:'Green Farms',created_at:at});
  insert('farms',{id:farm,name:'Farm A',tenant_id:tenant,created_at:at});
  for(const id of [site,other])insert('sites',{id,tenant_id:tenant,farm_id:farm,name:id===site?'Greenhouse-03':'Greenhouse-02',created_at:at});
  const users={},hash=hashPassword(password);
  for(const role of ['admin','worker','viewer']){
    const id=users[role]=uid();
    insert('users',{id,email:role+'@example.test',password_hash:hash,created_at:at});
    if(role==='admin')insert('platform_owners',{user_id:id,created_at:at});
    else{
      insert('memberships',{user_id:id,tenant_id:tenant,role});
      insert('user_sites',{user_id:id,tenant_id:tenant,site_id:site});
    }
  }
  const common={tenant_id:tenant,site_id:site,vendor_mac:mac,created_at:at};
  const sensors=[{id:temp,vendor_address:1,vendor_data_class:'temperature',vendor_unit:'°C'},
    {id:rh,vendor_address:2,vendor_data_class:'humidity',vendor_unit:'%'}];
  for(const s of sensors)insert('devices',{...common,...s,name:s.vendor_data_class,kind:'sensor',vendor_device_id:s.id});
  const catalogue=[3,4,5].map(address=>({address,mac,classNum:'B000016',deviceClassId:1000,method:2}));
  for(const {address} of catalogue)insert('devices',{...common,id:uid(),kind:'fan',name:'Fan '+(address-2),vendor_method:2,vendor_class_num:'B000016',
    vendor_address:address,vendor_class_id:1000,vendor_device_id:mac+':'+address+':B000016',capabilities:'["open","close"]'});
  const data={online:true,value:35,measured:at,reads:0};
  const provider={
    async getOnlineStatus(){return {mac,online:data.online}},
    async fetchReadings(){data.reads++;return sensors.map(s=>({mac,address:s.vendor_address,dataClass:s.vendor_data_class,unit:s.vendor_unit,value:s.id===temp?data.value:65,measuredAtVendor:data.measured}))},
    async listDevices(){return catalogue},
    async getControlStatus({address}){return {statusCode:address===3?5:6}},
    async fetchHistory(){return []}
  };
  const input={crop:'Tomato',limits:[{id:temp,low:18,high:30},{id:rh,low:45,high:80}]};
  const profile=validateProfile(input,sensors);
  const save=()=>insert('site_profiles',{site_id:site,tenant_id:tenant,profile_json:JSON.stringify(profile),updated_at:at});
  return {db,data,tenant,site,other,users,at,provider,sensors,profile,input,save};
}

test('monitor deduplicates incidents, handles uncertain inputs, reopens and expires without dispatch',async t=>{
  const {db,data,site,provider,save}=fixture();t.after(()=>db.close());save();
  let clock=Date.now();
  const delivery=[];
  const watch=createWatch({db,provider,now:()=>clock,send:async rows=>delivery.push(...rows)});
  await watch.setup();await watch.setup();
  const read=async()=> (await watch.sites()).find(x=>x.id===site);
  const active=()=>db.prepare('SELECT category FROM alerts WHERE resolved_at IS NULL ORDER BY category').all().map(x=>x.category);
  data.online=false;
  await Promise.all([watch.refresh(),watch.refresh()]);
  assert.equal(data.reads,1);assert.deepEqual(active(),['gateway_offline']);
  assert.equal((await read()).score,null);
  data.online=null;await watch.refresh();assert.equal((await read()).reason,'unknown');
  assert.deepEqual(active(),['gateway_offline']);
  data.online=true;await watch.refresh();await watch.refresh();
  assert.deepEqual(active(),['limit_high']);assert.equal((await read()).score,50);
  assert.equal(delivery.length,2);
  data.value=30;await watch.refresh();assert.deepEqual(active(),[]);assert.equal((await read()).score,100);
  data.value=17;await watch.refresh();assert.deepEqual(active(),['limit_low']);
  data.value=22;await watch.refresh();
  clock+=RECENT_MS+5;await watch.refresh();assert.equal((await read()).reason,'stale');
  assert.equal((await read()).score,null);assert.deepEqual(active(),['stale_sensor','stale_sensor']);
  data.measured=new Date(clock).toISOString();await watch.refresh();assert.deepEqual(active(),[]);
  data.online=false;await watch.refresh();
  assert.equal(delivery.filter(x=>x.category==='gateway_offline').length,2);
  clock+=92000;assert.equal((await read()).reason,'unknown');
});

test('health requires crop, matching fresh measurements, a known link and valid bounds',()=>{
  const {db,sensors,input,profile}=fixture();db.close();
  const now=Date.now();
  const list=sensors.map(d=>({...d,vendor_mac:'one'}));
  const rows=list.map(d=>({address:d.vendor_address,dataClass:d.vendor_data_class,value:d.vendor_address===1?26:65,measuredAtVendor:new Date(now).toISOString()}));
  const check=rules=>evaluateSite(list,new Map([['one',rows]]),new Map([['one',true]]),rules,now);
  assert.equal(check(profile).score,100);
  assert.equal(check({...profile,crop:''}).score,null);
  assert.equal(check({crop:'Basil'}).score,null);
  for(const invalid of [' ',null,'n/a',Infinity]){rows[1].value=invalid;assert.equal(check(profile).score,null)}
  rows[1].value=65;rows[1].mac='another';assert.equal(check(profile).score,null);
  for(const row of [{id:'other',low:3,high:4},{id:sensors[1].id,low:22,high:110},{id:sensors[0].id,low:10,high:10}])
    assert.equal(validateProfile({...input,limits:[row]},sensors),null);
});

test('only the assigned operator can update a profile and the platform owner sees every house',async t=>{
  const {db,provider,tenant,site,other,input}=fixture();
  const watch=createWatch({db,provider});await watch.setup();await watch.refresh();
  const app=createApp({db,provider,watch,secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(()=>{app.close();db.close()});
  const call=(path,cookie='',body,method=body?'PUT':'GET')=>fetch('http://127.0.0.1:'+app.address().port+'/api/'+path,{
    method,headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  const login=async role=>(await call('login','',{email:role+'@example.test',password},'POST')).headers.get('set-cookie').split(';')[0];
  const worker=await login('worker'),viewer=await login('viewer'),owner=await login('admin');
  const base='tenants/'+tenant+'/',crop=id=>base+'sites/'+id+'/crop';
  assert.equal((await call('admin/conditions',worker)).status,403);
  assert.equal((await call('watch')).status,401);
  assert.equal((await call(crop(other),worker,input)).status,404);
  assert.equal((await call(crop(site),viewer,input)).status,403);
  assert.equal((await call(crop(site),worker,input)).status,200);
  await watch.refresh();
  const visible=(await (await call(base+'conditions',worker)).json()).sites;
  const notice=db.prepare('SELECT id FROM alerts WHERE site_id=?').get(site);
  assert.deepEqual(await (await call('notifications/'+notice.id,worker)).json(),{tenant_id:tenant,site_id:site});
  const hidden=uid();
  db.prepare("INSERT INTO alerts(id,tenant_id,site_id,category,severity,title,occurred_at) VALUES(?,?,?,'test','info','test',?)").run(hidden,tenant,other,new Date().toISOString());
  assert.equal((await call('notifications/'+hidden,worker)).status,404);
  assert.equal((await call('notifications/'+hidden,owner)).status,200);
  assert.deepEqual(visible.map(s=>s.id),[site]);
  assert.equal(visible[0].rules.crop,'Tomato');
  const all=(await (await call('admin/conditions',owner)).json()).sites;
  assert.equal(all.length,2);assert.equal(all.find(s=>s.id===site).score,50);
});

test('push uses current site membership, session and a restricted destination',async t=>{
  const {db,users,tenant,site,other,at}=fixture();t.after(()=>db.close());
  const sent=[],mock={generateVAPIDKeys:()=>({publicKey:uid(),privateKey:uid()}),setVapidDetails(){},
    async sendNotification(sub,payload){sent.push(JSON.parse(payload))}};
  const push=await createPush(db,mock);
  assert.equal((await createPush(db,mock)).publicKey,push.publicKey);
  const token=uid();
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(token,users.worker,new Date(Date.now()+60000).toISOString(),at);
  const sub={endpoint:'https://fcm.googleapis.com/fcm/send/test-only',keys:{auth:Buffer.alloc(16).toString('base64url'),p256dh:Buffer.alloc(65).toString('base64url')}};
  assert.equal(validSubscription({...sub,endpoint:'https://example.test/invalid'}),false);
  assert.equal(await push.save(sub,token,'en'),true);
  const event={category:'limit_high',tenantId:tenant,siteId:site,id:uid()};
  await push.send([{...event,siteId:other},event,event]);
  assert.deepEqual(sent,[{category:'limit_high',lang:'en',id:event.id}]);
  db.prepare('DELETE FROM user_sites WHERE user_id=?').run(users.worker);
  await push.send([event]);assert.equal(sent.length,1);
  db.prepare('DELETE FROM sessions WHERE token_hash=?').run(token);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM browser_alerts').get().n,0);
});
