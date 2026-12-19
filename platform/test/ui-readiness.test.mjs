import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const ui=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function harness(){
  const calls=[],nodes={};
  const ctx={
    window:{addEventListener(){}},
    document:{addEventListener(){},querySelector(id){return nodes[id]??={}}},
    fetch:async(path,options)=>{
      calls.push([path,options.method||'GET']);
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
  return {app,device,calls,nodes};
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
  app.state.view='control';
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
test('failed refresh discards a formerly online connection and blocks actions',async()=>{
  const {app,device}=harness();
  assert.equal(app.canSend(device,'open'),true);
  await app.refreshVendorReadings();
  assert.equal(app.deviceStatus(device),'unknown');
  assert.equal(app.canSend(device,'open'),false);
});
