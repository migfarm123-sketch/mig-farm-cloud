import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderUnavailable } from '../src/provider.mjs';
import { createXiaomaProvider, buildXiaomaControlPayload, matchesXiaomaControlIdentity, XiaomaApiError } from '../src/xiaoma-provider.mjs';

test('documented read calls use a cached token and never send a control command',async()=>{
  const calls=[];
  const fetchImpl=async(url,options)=>{
    const path=new URL(url).pathname;
    calls.push({path,method:options.method,headers:options.headers,body:JSON.parse(options.body)});
    const payload={
      '/v6/access_token/get':{token:'test-token'},
      '/v6/device_chunk/all':[{mac:'010203040506071',address:'1',class_num:'A000001',method:'2',data_class:'temperature',name:'Sensor',unit:'℃'}],
      '/v6/device_chunk/end_data/one':{data:[{mac:'010203040506071',address:'1',data_class:'temperature',number:'24.5',time:'2026-12-10 10:00:00'}]},
      '/v6/device_chunk/online':{mac:'010203040506071',is_online:1,online_time:'2026-12-10 10:00:00'}
    }[path];
    assert.notEqual(payload,undefined);
    return {ok:true,json:async()=>({error_code:0,data:payload})};
  };
  const provider=createXiaomaProvider({appId:'test-app',appKey:'test-key',fetchImpl});
  const devices=await provider.listDevices();
  assert.equal(devices[0].method,2);
  assert.equal(devices[0].address,1);
  const readings=await provider.fetchReadings({vendorDeviceId:devices[0].mac});
  assert.equal(readings[0].value,24.5);
  const online=await provider.getOnlineStatus({mac:devices[0].mac});
  assert.equal(online.online,true);
  assert.deepEqual(calls.map(call=>call.path),[
    '/v6/access_token/get','/v6/device_chunk/all','/v6/device_chunk/end_data/one','/v6/device_chunk/online'
  ]);
  assert.deepEqual(calls[0].body,{appid:'test-app',key:'test-key'});
  assert.equal(calls[1].headers.token,'test-token');
  assert.ok(calls.every(call=>call.method==='POST'));
  await assert.rejects(provider.sendControl({mac:devices[0].mac}),ProviderUnavailable);
  await assert.rejects(provider.sendCommand({}),ProviderUnavailable);
  assert.equal(calls.length,4);
});

test('control mapping is explicit and input validation blocks unsafe values',()=>{
  const base={mac:'010203040506071',address:1,deviceClassId:1006};
  assert.equal(buildXiaomaControlPayload({...base,method:2,action:'open'}).control,5);
  assert.equal(buildXiaomaControlPayload({...base,method:2,action:'close'}).control,6);
  assert.equal(buildXiaomaControlPayload({...base,method:3,action:'stop'}).control,3);
  assert.equal(buildXiaomaControlPayload({...base,method:1,action:'percentage',value:0}).control,0);
  assert.throws(()=>buildXiaomaControlPayload({...base,address:'',method:2,action:'open'}),XiaomaApiError);
  assert.throws(()=>buildXiaomaControlPayload({...base,method:1,action:'percentage',value:101}),XiaomaApiError);
  assert.throws(()=>buildXiaomaControlPayload({...base,method:2,action:'forward'}),XiaomaApiError);
  const identity={vendor_mac:base.mac,vendor_address:1,vendor_class_num:'B000022',vendor_class_id:1006,vendor_method:2};
  assert.equal(matchesXiaomaControlIdentity(identity,{mac:base.mac,address:1,classNum:'B000022',method:2}),true);
  assert.equal(matchesXiaomaControlIdentity(identity,{mac:base.mac,address:1,classNum:'B000023',method:3}),false);
  assert.equal(matchesXiaomaControlIdentity({...identity,vendor_class_id:1007},{mac:base.mac,address:1,classNum:'B000022',method:2}),false);
});

test('vendor control log is read-only, scoped to the exact channel and sanitized',async()=>{
  const calls=[];
  const mac='010203040506071';
  const provider=createXiaomaProvider({appId:'test-app',appKey:'test-key',fetchImpl:async(url,options)=>{
    const path=new URL(url).pathname;calls.push({path,body:JSON.parse(options.body)});
    const data=path==='/v6/access_token/get'?{token:'test-token'}:{items:[
      {mac,address:1,device_class_id:1006,command:5,count:1,create_time:'2026-12-10 10:00:00',target_number:null,type:0,secret:'never expose'},
      {mac,address:2,device_class_id:1006,command:6,count:1,create_time:'2026-12-10 11:00:00'},
      {mac,address:1,device_class_id:1007,command:6,count:1,create_time:'2026-12-10 12:00:00'}
    ],pages:1,total:3};
    return {ok:true,json:async()=>({error_code:0,data})};
  }});
  const log=await provider.fetchControlLog({mac,address:1,deviceClassId:1006});
  assert.deepEqual(calls.map(call=>call.path),['/v6/access_token/get','/v6/device_chunk/unified_control/log']);
  assert.deepEqual(calls[1].body,{mac,address:1,device_class_id:1006,page:1});
  assert.equal(log.items.length,1);
  assert.deepEqual(log.items[0],{commandCode:5,count:1,timeVendor:'2026-12-10 10:00:00',targetNumber:null,type:0});
  assert.equal(JSON.stringify(log).includes('secret'),false);
  await assert.rejects(provider.fetchControlLog({mac,address:1,deviceClassId:1006,page:0}),XiaomaApiError);
});

test('history uses the documented read endpoint and excludes empty measurements',async()=>{
  const calls=[];
  const fetchImpl=async(url,options)=>{
    const path=new URL(url).pathname;
    calls.push({path,body:JSON.parse(options.body)});
    const data=path==='/v6/access_token/get'?{token:'test-token'}:[
      {mean_number:'24.5',time:'2026-12-10 10:00:00'},
      {mean_number:null,time:'2026-12-10 11:00:00'},
      {mean_number:'',time:'2026-12-10 12:00:00'}
    ];
    return {ok:true,json:async()=>({error_code:0,data})};
  };
  const provider=createXiaomaProvider({appId:'test-app',appKey:'test-key',fetchImpl});
  const points=await provider.fetchHistory({mac:'010203040506071',address:2,dataClass:'temperature',
    startTime:'2026-12-09T00:00:00',stopTime:'2026-12-10T00:00:00',timeClass:'h',timeNumber:1});
  assert.deepEqual(points,[{value:24.5,timeVendor:'2026-12-10 10:00:00'}]);
  assert.deepEqual(calls.map(call=>call.path),['/v6/access_token/get','/v6/device_chunk/interval_day_one']);
  assert.equal(calls[1].body.mac,'010203040506071');
  assert.equal(calls[1].body.address,2);
  assert.equal(calls[1].body.data_class,'temperature');
});

test('vendor errors are rejected without exposing raw vendor responses',async()=>{
  const provider=createXiaomaProvider({appId:'test-app',appKey:'test-key',fetchImpl:async()=>({ok:true,json:async()=>({error_code:401,msg:'private vendor detail'})})});
  await assert.rejects(provider.listDevices(),error=>error instanceof XiaomaApiError&&error.code==='VENDOR_REJECTED'&&!error.message.includes('private'));
});

test('command dispatch needs both the server switch and an exact device allowlist',async()=>{
  const calls=[];
  const fetchImpl=async(url,options)=>{
    const path=new URL(url).pathname;
    calls.push({path,body:JSON.parse(options.body)});
    const data=path==='/v6/access_token/get'?{token:'test-token'}
      :path==='/v6/device_chunk/all'?[{mac:'010203040506071',address:1,class_num:'B000022',method:2}]
      :path==='/v6/device_chunk/online'?{is_online:1}:path==='/v6/device_chunk/status'?{status:6}:{};
    return {ok:true,json:async()=>({error_code:0,data})};
  };
  const command={expiresAt:new Date(Date.now()+30000).toISOString(),vendorDeviceId:'010203040506071:1:B000022',mac:'010203040506071',address:1,
    classNum:'B000022',deviceClassId:1006,method:2,action:'open'};
  const locked=createXiaomaProvider({appId:'test-app',appKey:'test-key',fetchImpl,allowCommands:true});
  await assert.rejects(locked.sendCommand(command),ProviderUnavailable);
  assert.equal(calls.length,0);
  const allowed=createXiaomaProvider({appId:'test-app',appKey:'test-key',fetchImpl,allowCommands:true,allowedDeviceIds:[command.vendorDeviceId]});
  const result=await allowed.sendCommand(command);
  assert.deepEqual(result,{accepted:true,confirmed:false,providerCommandId:null});
  assert.deepEqual(calls.map(call=>call.path),['/v6/access_token/get','/v6/device_chunk/all','/v6/device_chunk/online','/v6/device_chunk/status','/v6/device_chunk/unified_control']);
  assert.equal(calls[4].body.control,5);
  assert.equal(calls[4].body.device_class_id,1006);
  assert.equal(allowed.isCommandAllowed('010203040506071:9:B000023',3),false);
});

test('changed supplier channel blocks an allowed command before the control endpoint',async()=>{
  const calls=[];
  const provider=createXiaomaProvider({appId:'test-app',appKey:'test-key',allowCommands:true,
    allowedDeviceIds:['010203040506071:1:B000022'],fetchImpl:async url=>{
      const path=new URL(url).pathname;calls.push(path);
      return {ok:true,json:async()=>({error_code:0,data:path==='/v6/access_token/get'?{token:'test-token'}:
        path==='/v6/device_chunk/all'?[{mac:'010203040506071',address:1,class_num:'B000023',method:3}]:{}})};
    }});
  await assert.rejects(provider.sendCommand({vendorDeviceId:'010203040506071:1:B000022',mac:'010203040506071',
    address:1,classNum:'B000022',deviceClassId:1006,method:2,action:'open'}),
  error=>error instanceof XiaomaApiError&&error.code==='VENDOR_DEVICE_MISMATCH');
  assert.deepEqual(calls,['/v6/access_token/get','/v6/device_chunk/all']);
});
