import test from 'node:test';
import assert from 'node:assert/strict';
import {createXiaomaProvider} from '../src/xiaoma-provider.mjs';

const mac='test-gateway';
const command={mac,address:1,deviceClassId:1006,method:2,classNum:'B000022',action:'open',
  vendorDeviceId:mac+':1:B000022',expiresAt:new Date(30000).toISOString()};
function fixture(overrides={}) {
  const calls=[];
  const responses={
    '/v6/access_token/get':{token:'local-only'},
    '/v6/device_chunk/all':[{mac,address:1,method:2,class_num:'B000022'}],
    '/v6/device_chunk/online':{mac,is_online:1},
    '/v6/device_chunk/status':{status:6},
    ...overrides
  };
  let time=1000;
  const provider=createXiaomaProvider({appId:'test',appKey:'test',now:()=>time,allowCommands:true,
    allowedDeviceIds:[command.vendorDeviceId],fetchImpl:async(url,options)=>{
      const path=new URL(url).pathname;
      calls.push({path,body:JSON.parse(options.body),redirect:options.redirect});
      if(!Object.hasOwn(responses,path)) throw Error('unexpected route');
      const value=responses[path];
      return {ok:true,json:async()=>typeof value==='function'?value():{error_code:0,data:value}};
    }});
  return {provider,calls,setTime:value=>{time=value}};
}
test('unknown and mismatched status, offline and expired channels block dispatch',async()=>{
  for(const [overrides,expected] of [
    [{'/v6/device_chunk/status':{status:0}},'UNKNOWN_DEVICE_STATUS'],
    [{'/v6/device_chunk/status':{status:2}},'UNKNOWN_DEVICE_STATUS'],
    [{'/v6/device_chunk/status':{status:6,address:2}},'PRECHECK_UNAVAILABLE'],
    [{'/v6/device_chunk/online':{is_online:1,mac:'unrelated'}},'PRECHECK_UNAVAILABLE'],
    [{'/v6/device_chunk/online':{is_online:0}},'DEVICE_OFFLINE'],
    [{'/v6/device_chunk/status':{status:null}},'PRECHECK_UNAVAILABLE'],
    [{},'COMMAND_EXPIRED']
  ]) {
    const f=fixture(overrides);
    if(expected==='COMMAND_EXPIRED') f.setTime(31000);
    await assert.rejects(f.provider.sendCommand(command),{code:expected});
    assert.ok(f.calls.every(c=>!c.path.endsWith('/unified_control')&&c.redirect==='error'));
  }
});
test('malformed acknowledgement cannot be accepted and is never retried',async()=>{
  const {provider,calls}=fixture({'/v6/device_chunk/unified_control':()=>({error_code:null})});
  await assert.rejects(provider.sendCommand(command),{code:'INVALID_RESPONSE'});
  assert.equal(calls.filter(c=>c.path.endsWith('/unified_control')).length,1);
});
test('invalid token response clears cache for the next independent read',async()=>{
  let attempts=0;
  const f=fixture({'/v6/device_chunk/all':()=>++attempts===1?{error_code:401}:{error_code:0,data:[]}});
  await assert.rejects(f.provider.listDevices(),{code:'VENDOR_REJECTED'});
  assert.equal(attempts,1);
  await f.provider.listDevices();
  assert.equal(f.calls.filter(c=>c.path.endsWith('token/get')).length,2);
});
test('empty or boolean fields never become valid zero measurements',async()=>{
  const samples=[' ',null,{},true,false,0,'0',12];
  const f=fixture({'/v6/device_chunk/end_data/one':{data:samples.map(number=>({mac,address:1,number}))}});
  assert.deepEqual((await f.provider.fetchReadings({vendorDeviceId:mac})).map(r=>r.value),[0,0,12]);
});
const inventory={
  '/v6/monitor/all':[], '/v6/special_device/all':[], '/v6/special_device/spore_all':[],
  '/v6/special_device/insect_detection_all':[], '/v6/special_device/insect_kill_all':[]
};
test('equipment checks distinguish absent devices, failed discovery and empty lists',async()=>{
  const f=fixture({...inventory,'/v6/special_device/insect_kill_all':()=>({error_code:42})});
  const rows=await f.provider.inspectEquipment();
  assert.equal(rows.length,8);
  assert.equal(rows.filter(c=>c.state==='no_device').length,2);
  assert.equal(rows.filter(c=>c.state==='error').length,1);
  assert.equal(rows.filter(c=>c.state==='unavailable').length,1);
  assert.equal(f.calls.length,6);
});
test('optional queries use only discovered identifiers and return counts without images or identifiers',async()=>{
  const f=fixture({...inventory,
    '/v6/special_device/insect_detection_all':[{mac}],
    '/v6/special_device/insect_kill_all':[{mac:'lamp-001'}],
    '/v6/special_device/insect_detection_images_list':{items:[{oss_image:'private'}]},
    '/v6/special_device/insect_kill_log':{items:null},
    '/v6/special_device/insect_detection_images':[{oss_image:'private'}]});
  const rows=await f.provider.inspectEquipment();
  assert.equal(rows.length,8);
  assert.ok(rows.every(c=>c.state==='ok'));
  assert.equal(f.calls.find(c=>c.path.endsWith('kill_log')).body.mac,'lamp-001');
  assert.equal(f.calls.find(c=>c.path.endsWith('images_list')).body.mac,mac);
  assert.doesNotMatch(JSON.stringify(rows),/private|test-gateway|lamp-001/);
  assert.ok(f.calls.every(c=>!c.path.includes('device_chunk')));
});
