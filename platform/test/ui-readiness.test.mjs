import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const ui=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function harness(batch){
  const calls=[],nodes={};
  const timers=new Set();
  const ctx={
    AbortController,
    setTimeout(fn,ms){const t={fn,ms};timers.add(t);return t},
    clearTimeout(t){timers.delete(t)},
    window:{addEventListener(){}},
    document:{addEventListener(){},querySelector(id){return nodes[id]??={}}},
    fetch:async(path,options)=>{
      calls.push([path,options.method||'GET']);
      if(path.includes('/control-readiness')&&batch)return {ok:true,json:batch};
      if(path.endsWith('/equipment-check'))return {ok:true,json:async()=>({checks:[{path:'example',state:'no_device'}]})};
      if(path.endsWith('/command-readiness'))return {ok:true,json:async()=>({ready:true,statusCode:6,vendorMatches:true,commandEnabled:true,online:true,actions:[]})};
      if(path.endsWith('/control-log'))return {ok:true,json:async()=>({items:[]})};
      throw Error('unavailable');
    }
  };
  const app=runInNewContext(ui.split('\nboot();')[0]+'\n;({state,views,render,inspectVendorApis,refreshVendorReadings,canSend,deviceStatus,rememberChannel})',ctx);
  const device={id:'d',name:'Fan <1>',site_id:'s',vendor_mac:'test-gateway',vendor_method:2,command_enabled:true,capabilities:['open','close']};
  Object.assign(app.state,{me:{platformOwner:true},tenants:[{id:'t',name:'Farm',role:'owner'}],tenantId:'t',view:'admin',
    sites:[{id:'s',name:'Demo'}],devices:[device],liveSnapshot:{connections:[{mac:device.vendor_mac,online:true}],readings:[]}});
  async function tick(){
    const next=[...timers][0];
    assert.ok(next);
    timers.delete(next);
    await next.fn();
  }
  return {app,device,calls,nodes,timers,tick,doc:ctx.document};
}
test('admin audit renders bounded read-only results and cannot be invoked as customer',async()=>{
  const {app,nodes,calls}=harness();
  await app.inspectVendorApis();
  assert.deepEqual(calls.map(c=>c[1]),['GET','GET','GET']);
  assert.match(nodes['#content'].innerHTML,/جاهز للإرسال/);
  assert.match(nodes['#content'].innerHTML,/لا يوجد جهاز مطابق/);
  assert.match(nodes['#content'].innerHTML,/Fan &lt;1&gt;/);
  for(const key of Object.keys(app.views)){app.state.view=key;app.render()}
  app.state.me.platformOwner=false;
  app.state.view='admin';
  app.render();
  assert.equal(app.state.view,'overview');
  assert.doesNotMatch(nodes['#content'].innerHTML,/check-apis/);
  await app.inspectVendorApis();
  assert.equal(calls.length,3);
});
test('read-only checks keep offline codes historical and recover on a new valid response',()=>{
  const {app,device,nodes,calls}=harness();
  app.state.view='control';app.render();
  const check={statusCode:6,actions:[],commandEnabled:true,vendorMatches:true};
  app.rememberChannel(device,{...check,online:false,ready:false});
  app.render();
  assert.equal(app.canSend(device,'open'),false);
  assert.match(nodes['#content'].innerHTML,/اللوحة غير متصلة/);
  assert.doesNotMatch(nodes['#content'].innerHTML,/لم تُفحص بعد|الزر يرسل أمرًا حقيقيًا/);
  app.rememberChannel(device,{...check,online:true,ready:true});
  assert.equal(app.canSend(device,'open'),true);
  app.rememberChannel(device,{...check,statusCode:0,online:true,ready:false});
  assert.equal(app.canSend(device,'open'),false);
  assert.equal(calls.length,0);
});
test('polling restores permitted buttons, expires stale results and never issues a command',async()=>{
  let online=false,failed=false;
  const {app,device,calls,nodes,timers,tick,doc}=harness(async()=>{
    if(failed)throw Error('offline');
    return {checks:[{deviceId:'d',ready:online,statusCode:online?6:null,actions:[],online,
      skipped:online?null:'DEVICE_OFFLINE',vendorMatches:online,commandEnabled:true}]};
  });
  app.state.view='control';app.state.siteId='s';app.render();
  assert.equal(app.canSend(device,'open'),false);
  await tick();
  assert.equal(app.deviceStatus(device),'offline');
  assert.equal(app.canSend(device,'open'),false);
  assert.match(nodes['#content'].innerHTML,/فحص تلقائي كل 30 ثانية/);
  assert.ok([...timers][0].ms>29000);
  online=true;
  await tick();
  assert.equal(app.canSend(device,'open'),true);
  app.state.controlReadiness.d.receivedAt-=61000;
  assert.equal(app.canSend(device,'open'),false);
  await tick();
  assert.equal(app.canSend(device,'open'),true);
  failed=true;
  await tick();
  assert.equal(app.canSend(device,'open'),false);
  assert.match(nodes['#content'].innerHTML,/تعذر تحديث الاتصال/);
  doc.hidden=true;app.render();
  assert.equal(timers.size,0);
  failed=false;doc.hidden=false;app.render();await tick();
  assert.equal(app.canSend(device,'close'),true);
  app.state.view='overview';app.render();
  assert.equal(timers.size,0);
  assert.equal(calls.length,5);
  assert.ok(calls.every(([path,method])=>method==='GET'&&path==='/api/tenants/t/control-readiness?site_id=s'));
});
test('a pending response from a previous site cannot enable controls after switching sites',async()=>{
  let finish;
  const pending=new Promise(resolve=>{finish=resolve});
  const {app,tick,device}=harness(()=>pending);
  app.state.view='control';app.render();
  const request=tick();
  await new Promise(resolve=>setImmediate(resolve));
  app.state.siteId='other';app.render();
  finish({checks:[{deviceId:'d',ready:true,online:true,statusCode:6,actions:[]}]});
  await request;
  assert.equal(app.canSend(device,'open'),false);
  assert.equal(app.state.controlReadiness.d,undefined);
});
test('failed refresh discards a formerly online connection and blocks actions',async()=>{
  const {app,device}=harness();
  app.rememberChannel(device,{statusCode:6,actions:[],online:true,ready:true});
  assert.equal(app.canSend(device,'open'),true);
  await app.refreshVendorReadings();
  assert.equal(app.deviceStatus(device),'unknown');
  assert.equal(app.canSend(device,'open'),false);
});
