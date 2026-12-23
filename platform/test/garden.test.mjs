import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
import {createApp} from '../src/app.mjs';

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
  const worker=load('farm-worker.js');
  assert.match(worker,/r.method!=='GET'/);
  assert.doesNotMatch(worker,/caches\.|indexedDB|syncManager/);
});

test('home screen icons for iOS and Android are public square PNGs at the declared sizes',async t=>{
  const server=createApp({});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  const html=await (await fetch(base+'/')).text();
  const apple=html.match(/<link rel="apple-touch-icon" sizes="180x180" href="([^"]+)"/);
  assert.ok(apple);
  const {icons}=await (await fetch(base+'/manifest.webmanifest')).json();
  for (const [purpose,sizes] of [['any','192x192'],['any','512x512'],['maskable','512x512']]) {
    assert.ok(icons.some(icon=>icon.purpose===purpose&&icon.sizes===sizes));
  }
  for(const {src,sizes,type} of [...icons,{src:apple[1],sizes:'180x180',type:'image/png'}]){
    const url=new URL(src,base);
    assert.equal(url.origin,base);
    const response=await fetch(url);
    assert.equal(response.status,200);
    assert.equal(type,'image/png');
    assert.equal(response.headers.get('content-type'),type);
    const data=Buffer.from(await response.arrayBuffer());
    assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(data.readUInt32BE(16)+'x'+data.readUInt32BE(20),sizes);
    assert.equal(data[25],2,'RGB without alpha for an opaque background');
  }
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

function tourFixture(){
  const ctx={window:{},performance:{now:()=>250}};
  // Inspect the real meshes and camera without publishing renderer internals.
  runInNewContext(load('greenhouse.js').replace('window.mountGreenhouse=mount;',
    'window.inspect={vents,build,camera,viewpoint,entrance,running,visiblePart,motion,RIDGE,END};'),ctx);
  return {...ctx.window.greenhouseTour,...ctx.window.inspect};
}
test('tour models two large flank fans, smaller transom fan, cabinet and opposite cooling wall',()=>{
  const {vents,build,END}=tourFixture();
  const parts=build(),[[left,y,w],[right,y2,w2],[top,cy,small]]=vents;
  assert.equal(vents.length,3);
  assert.ok(left<0&&right===-left&&y===y2&&w===w2);
  assert.ok(top===0&&small<w&&cy-small/2>y+w/2);
  for(const vertices of parts)assert.ok(vertices.length%24===0&&vertices.length&&vertices.every(Number.isFinite));
  const texturePoints=tile=>{
    const points=[];
    for(let i=0;i<parts[0].length;i+=8){
      const [x,y,z,u,v]=parts[0].slice(i,i+5);
      if(Math.floor(u*4)+4*Math.floor(v*4)===tile)points.push({x,y,z});
    }
    assert.ok(points.length);return points;
  };
  assert.ok(texturePoints(12).every(p=>p.x<0&&p.y<y-w/2&&p.z>END-.4));
  assert.ok(texturePoints(7).every(p=>p.z< -END+.1));
});
test('tour fits the facade and indoor equipment on phones and desktops, and enters through the door',()=>{
  const {vents,newPose,navigate,viewpoint,camera,entrance,END,RIDGE}=tourFixture();
  for(const [w,h] of [[320,212],[390,844],[844,390],[920,320],[1180,690]]){
    const pose=newPose(),view=()=>viewpoint(pose.mode,w,h,pose);
    const visible=point=>{
      const [x,y,depth]=camera(view(),w,h).project(point);
      assert.ok(depth>0&&Math.abs(x)<1&&Math.abs(y)<1,JSON.stringify({point,w,h,x,y,depth}));
    };
    navigate(pose,'front');
    visible([0,RIDGE+.04,END]);visible([0,0,END]);
    const out=view();
    navigate(pose,'enter');assert.equal(pose.mode,'fans');
    for(const [x,y,size] of vents)for(const sign of [-1,1])visible([x+sign*size/2,y+sign*size/2,END-.15]);
    const atDoor=entrance(out,view(),.51,w,h);
    assert.ok(atDoor.door===1&&Math.abs(atDoor.x)<.3&&atDoor.y<2.2&&Math.abs(atDoor.z-END)<.3);
    navigate(pose,'panel');visible([-1.58,.94,END-.305]);
    navigate(pose,'cooling');visible([0,1.6,-END+.03]);
    for(let i=0;i<30;i++){
      navigate(pose,'forward');
      if(i===10)navigate(pose,'rotate');
      const {x,z}=view();assert.ok(Math.abs(x)<2.3&&Math.abs(z)<3);
    }
    navigate(pose,'reset');assert.equal(pose.mode,'cooling');assert.equal(pose.turn,0);
    navigate(pose,'exit');assert.equal(pose.mode,'outside');
  }
});
test('only recent confirmed fan states open illustrated shutters, with independent rotors and no command access',()=>{
  const {running,visiblePart,motion}=tourFixture(),future=Date.now()+30000;
  for(const f of [undefined,{on:false,validUntil:future},{on:true},{on:true,validUntil:0}])assert.equal(running(f),false);
  assert.equal(running({on:true,validUntil:future}),true);
  const angles=[null,.8,0];
  for(const i of [0,1,2]){
    assert.equal(visiblePart(8+i,{},angles),i===0);
    assert.equal(visiblePart(11+i,{},angles),i!==0);
    assert.equal(motion(2+i,{},angles)[2],angles[i]??0);
  }
  assert.doesNotMatch(load('greenhouse.js'),/fetch\(|sendDeviceCommands|XMLHttpRequest|\.api\(/);
  const {app,ctx}=fixtures();
  assert.match(app.overview(),/دخول الجرين/);
  ctx.window.migFarmLanguage={current:'en'};
  assert.match(app.overview(),/Enter greenhouse/);
});

test('shared Arabic and Latin typefaces ship locally with both palettes and mobile theme colors',()=>{
  const design=load('design.css'),html=load('index.html'),manifest=JSON.parse(load('manifest.webmanifest'));
  const fonts=[...design.matchAll(/@font-face\{[^}]*url\('\/(fonts\/[^']+\.woff2)'\)[^}]*font-weight:(\d+)/g)];
  assert.deepEqual(fonts.map(m=>Number(m[2])),[400,500,600,700]);
  for(const [,path] of fonts){
    const b=readFileSync(new URL('../public/'+path,import.meta.url));
    assert.equal(b.toString('ascii',0,4),'wOF2');
    assert.equal(b.readUInt32BE(8),b.length);
  }
  assert.match(load('fonts/LICENSE.txt'),/SIL OPEN FONT LICENSE/i);
  assert.ok(html.includes('name="theme-color" content="'+manifest.theme_color+'"'));
  assert.ok(design.includes('--canvas:'+manifest.background_color));
  const css=['design.css','watch.css','garden.css','language.css','experience.css','controls.css','refined.css'].map(load).join('\n');
  assert.doesNotMatch(css,/var\(--green\)|Inter,Cairo/);
  const declared=new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m=>m[1]));
  for(const [,key] of css.matchAll(/var\((--[\w-]+)\)/g))assert.ok(declared.has(key),key);
});
