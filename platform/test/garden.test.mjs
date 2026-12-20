import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';

const load=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
function fixtures(){
  const settings={crop:'Tomato',temp:{unit:'°C',low:5,high:23}};
  const ctx={window:{addEventListener(){}},navigator:{},localStorage:{getItem:()=>JSON.stringify(settings)},
    document:{addEventListener(){},documentElement:{dataset:{}}}};
  const app=runInNewContext(load('garden.js')+'\n'+load('app.js').split('\nboot();')[0]+
    '\n;({state,canSend,rememberChannel,...window.garden})',ctx);
  const fan={id:'fan',name:'Fan <1>',site_id:'one',vendor_mac:'gateway',vendor_method:2,capabilities:['open','close'],command_enabled:true};
  const temp={id:'temp',site_id:'one',name:'Air',vendor_mac:'gateway',vendor_data_class:'temperature',vendor_unit:'°C'};
  const sample={device_id:'temp',site_id:'one',value:28,unit:'°C',online:true,measured_at_vendor:new Date().toISOString()};
  Object.assign(app.state,{view:'overview',me:{id:'user'},tenantId:'tenant',siteId:'one',
    tenants:[{id:'tenant',role:'worker',name:'<User>'}],sites:[{id:'one',name:'Demo'}],
    devices:[fan,temp,{...fan,id:'foreign',site_id:'two',name:'DO NOT RENDER'}],
    liveSnapshot:{readings:[sample],connections:[{mac:'gateway',online:true}]}});
  const check={online:true,ready:true,vendorMatches:true,statusAvailable:true,statusCode:5,actions:[]};
  return {app,fan,sample,check,ctx};
}
test('customer overview isolates site, escapes labels and never embeds direct command buttons',()=>{
  const {app,ctx}=fixtures();
  assert.match(app.overview(),/Fan &lt;1&gt;/);
  assert.doesNotMatch(app.overview(),/DO NOT RENDER|data-command=|<User>/);
  ctx.window.migFarmLanguage={current:'en'};
  assert.match(app.overview(),/Quick controls/);
});
test('only verified, recent states animate and the viewer has no permission to send',()=>{
  const {app,fan,check}=fixtures();
  for(const invalid of [{online:false},{online:null},{vendorMatches:false},{statusAvailable:false},{statusCode:0}]){
    app.rememberChannel(fan,{...check,...invalid,ready:false});
    assert.notEqual(app.channel(fan).on,true);
    assert.equal(app.canSend(fan,'open'),false);
  }
  app.rememberChannel(fan,check);
  assert.equal(app.channel(fan).on,true);
  assert.equal(app.canSend(fan,'close'),true);
  app.state.tenants[0].role='viewer';
  assert.equal(app.canSend(fan,'close'),false);
  app.state.controlReadiness.fan.receivedAt-=61000;
  assert.equal(app.channel(fan).on,undefined);
});
test('assistant skips stale or disconnected measurements',()=>{
  const {app,fan,sample,check}=fixtures();
  app.rememberChannel(fan,check);
  assert.match(app.advice(),/أعلى من/);
  sample.measured_at_vendor='2000-01-01T00:00:00Z';
  assert.doesNotMatch(app.advice(),/أعلى من/);
  assert.match(app.overview(),/قديمة/);
  sample.measured_at_vendor=new Date().toISOString();
  app.rememberChannel(fan,{...check,online:false,ready:false});
  assert.doesNotMatch(app.advice(),/أعلى من/);
});
test('model, install manifest and network-only worker ship with the app',()=>{
  new Script(load('greenhouse.js'));
  const manifest=JSON.parse(load('manifest.webmanifest'));
  assert.equal(manifest.start_url,'/');
  for(const {src} of manifest.icons)assert.equal(load(src.slice(1)).slice(1,4),'PNG');
  const worker=load('farm-worker.js');
  assert.match(worker,/r.method!=='GET'/);
  assert.doesNotMatch(worker,/caches\.|indexedDB|syncManager/);
});

function appleClient(ua,options={}){
  const events={},controls=[],dialogs=[];
  function stub(){
    const elements={};
    return {dataset:{},setAttribute(){},addEventListener(k,fn){this[k]=fn},
      querySelector(name){return elements[name]??=stub()},
      showModal(){this.open=true},remove(){this.removed=true}};
  }
  const brand={querySelector:()=>controls[0],append:b=>controls.push(b)};
  const ctx={window:{addEventListener(k,fn){events[k]=fn},matchMedia:()=>({matches:!!options.installed}),migFarmLanguage:{current:'ar'}},
    document:{documentElement:{dataset:{}},body:{append:d=>dialogs.push(d)},querySelector:()=>brand,getElementById:()=>null,
      createElement:stub,addEventListener(){}},navigator:{userAgent:ua,...options}};
  runInNewContext(load('garden.js'),ctx);
  events.DOMContentLoaded();
  return {controls,events,ctx,dialogs};
}
test('iPhone guide works before sign-in without a native prompt and supports both languages',()=>{
  const {controls,ctx,dialogs,events}=appleClient('Mozilla/5.0 (iPhone) AppleWebKit');
  assert.match(controls[0].innerHTML,/تثبيت التطبيق على الآيفون/);
  controls[0].click();
  assert.ok(dialogs[0].open);
  assert.match(dialogs[0].innerHTML,/تعديل الإجراءات/);
  ctx.window.migFarmLanguage.current='en';
  events['migfarm:languagechange']();
  assert.equal(controls.length,1);
  assert.match(controls[0].innerHTML,/Install on iPhone/);
  controls[0].click();
  assert.match(dialogs[1].innerHTML,/Add to Home Screen/);
  assert.match(dialogs[1].innerHTML,/Edit Actions/);
});
test('Apple install assistance skips installed apps, Android and non-touch Mac browsers',()=>{
  assert.equal(appleClient('iPhone',{standalone:true}).controls.length,0);
  assert.equal(appleClient('iPhone',{installed:true}).controls.length,0);
  assert.equal(appleClient('Android').controls.length,0);
  assert.equal(appleClient('Macintosh',{platform:'MacIntel',maxTouchPoints:0}).controls.length,0);
  assert.equal(appleClient('Macintosh',{platform:'MacIntel',maxTouchPoints:5}).controls.length,1);
});
