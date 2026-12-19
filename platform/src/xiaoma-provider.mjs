import { ProviderUnavailable } from './provider.mjs';

const HOST = 'https://backend-zs.farmapi.xiaomaiot.com';
const TOKEN_LIFETIME_MS = 6 * 24 * 60 * 60 * 1000; // Documentation says seven days.
const macPattern = /^[a-zA-Z0-9:-]{6,64}$/;

export class XiaomaApiError extends Error {
  constructor(code) {
    super(code);
    this.name = 'XiaomaApiError';
    this.code = code;
  }
}

const validMac = mac => {
  if (typeof mac !== 'string' || !macPattern.test(mac)) throw new XiaomaApiError('INVALID_MAC');
  return mac;
};
const numeric = value => typeof value==='number' ? Number.isFinite(value) :
  typeof value==='string' && value.trim()!=='' && Number.isFinite(Number(value));
const intOrNull = value => numeric(value)&&Number.isSafeInteger(Number(value)) ? Number(value) : null;
const integer = (value,name,max=65535) => {
  if (!numeric(value)) throw new XiaomaApiError(name);
  const parsed=Number(value);
  if (!Number.isSafeInteger(parsed)||parsed<0||parsed>max) throw new XiaomaApiError(name);
  return parsed;
};
const vendorTime = value => typeof value==='string' ? value : null;
const data = (response,kind) => {
  if (!response || typeof response!=='object') throw new XiaomaApiError('INVALID_RESPONSE');
  if (kind==='array'&&!Array.isArray(response.data)) throw new XiaomaApiError('INVALID_RESPONSE');
  if (kind==='object'&&(!response.data||typeof response.data!=='object'||Array.isArray(response.data))) throw new XiaomaApiError('INVALID_RESPONSE');
  return response.data;
};

// The request codes are documented by method, not inferred from device class IDs.
// A forward/reverse device does not automatically mean shade collapse/expand.
export function buildXiaomaControlPayload({mac,address,deviceClassId,method,action,value}) {
  const controlMethod=integer(method,'INVALID_METHOD',4);
  const controls={
    1: {percentage: () => integer(value,'INVALID_PERCENTAGE',100)},
    2: {open: () => 5,close: () => 6},
    3: {forward: () => 1,reverse: () => 2,stop: () => 3}
  };
  const control=Object.hasOwn(controls[controlMethod]||{},action)?controls[controlMethod][action]:null;
  if (!control) throw new XiaomaApiError('UNSUPPORTED_ACTION');
  return {
    mac:validMac(mac),
    address:integer(address,'INVALID_ADDRESS'),
    device_class_id:integer(deviceClassId,'INVALID_DEVICE_CLASS_ID'),
    control:control(),
    type:0
  };
}

// Check the stored channel against the supplier's current device catalogue.
// A matching MAC alone is not enough to authorize a control command.
export function matchesXiaomaControlIdentity(device,row) {
  if (!row || !device?.vendor_mac || !device.vendor_class_num) return false;
  const classCode=/^B\d{6}$/.test(device.vendor_class_num)
    ? Number(device.vendor_class_num.slice(1)) : NaN;
  const expectedClassId=classCode>=16&&classCode<=37 ? classCode+984 : NaN;
  return numeric(device.vendor_address) && numeric(row.address) && numeric(row.method)
    && row.mac===device.vendor_mac && Number(row.address)===Number(device.vendor_address)
    && row.classNum===device.vendor_class_num && Number(row.method)===Number(device.vendor_method)
    && Number(device.vendor_class_id)===expectedClassId
    && (row.deviceClassId==null || Number(row.deviceClassId)===expectedClassId);
}

export function matchesControlChannel(device,catalogue) {
  const key=[device.vendor_mac,device.vendor_address,device.vendor_class_num].join(':');
  if(device.vendor_device_id!==key) return false;
  const rows=catalogue.filter(row=>row.mac===device.vendor_mac&&Number(row.address)===device.vendor_address
    && row.classNum===device.vendor_class_num);
  return rows.length===1&&matchesXiaomaControlIdentity(device,rows[0]);
}

export function usableControlStatus(method,code) {
  // The vendor documents 0 as unknown. Switch channels must report a switch state.
  return Number(method)===2 ? [5,6].includes(code) : Number.isInteger(code)&&code>0;
}

export function createXiaomaProvider({appId,appKey,fetchImpl=fetch,now=()=>Date.now(),allowCommands=false,allowedDeviceIds=[]}={}) {
  if (!appId||!appKey) throw new ProviderUnavailable();
  const allowed=new Set(allowedDeviceIds);
  let cachedToken;
  let tokenUntil=0;
  let pendingToken;

  async function post(path,payload,token) {
    let response;
    try {
      response=await fetchImpl(HOST+path,{
        method:'POST',redirect:'error',
        headers:{'Content-Type':'application/json',...(token?{token}:{})},
        body:JSON.stringify(payload),
        signal:AbortSignal.timeout(10000)
      });
    } catch { throw new XiaomaApiError('VENDOR_UNREACHABLE'); }
    if (!response.ok) {
      if (token && response.status===401 && cachedToken===token) cachedToken=null;
      throw new XiaomaApiError('VENDOR_HTTP_ERROR');
    }
    let result;
    try { result=await response.json(); }
    catch { throw new XiaomaApiError('INVALID_RESPONSE'); }
    if (!result||intOrNull(result.error_code)===null) throw new XiaomaApiError('INVALID_RESPONSE');
    if (Number(result.error_code)!==0) {
      if(token && cachedToken===token && Number(result.error_code)===401) cachedToken=null;
      throw new XiaomaApiError('VENDOR_REJECTED');
    }
    return result;
  }
  async function token() {
    if (cachedToken && now()<tokenUntil) return cachedToken;
    if (!pendingToken) pendingToken=(async()=>{
      const result=await post('/v6/access_token/get',{appid:appId,key:appKey});
      const value=data(result,'object').token;
      if (typeof value!=='string'||!value.trim()) throw new XiaomaApiError('INVALID_TOKEN');
      cachedToken=value;
      tokenUntil=now()+TOKEN_LIFETIME_MS;
      return value;
    })().finally(()=>{pendingToken=null});
    return pendingToken;
  }
  const request=async (path,payload={})=>post(path,payload,await token());
  const isCommandAllowed=(vendorDeviceId,method)=>allowCommands&&allowed.has(vendorDeviceId)&&[1,2].includes(Number(method));
  const listDevices=async () => data(await request('/v6/device_chunk/all'),'array').map(device=>({
    mac:validMac(device.mac),
    address:integer(device.address,'INVALID_RESPONSE'),
    classNum:device.class_num ?? null,
    deviceClassId:device.device_class_id ?? null,
    method:device.method===null||device.method===undefined ? null : integer(device.method,'INVALID_RESPONSE',255),
    dataClass:device.data_class ?? null,
    name:device.name ?? null,
    unit:device.unit ?? null
  }));
  async function getOnlineStatus({mac}) {
    const result=data(await request('/v6/device_chunk/online',{mac:validMac(mac)}),'object');
    const code=intOrNull(result.is_online);
    if ((result.mac!=null && result.mac!==mac)||![0,1].includes(code)) throw new XiaomaApiError('INVALID_RESPONSE');
    return {mac,online:code===1,onlineTimeVendor:vendorTime(result.online_time)};
  }
  async function getControlStatus({mac,address,deviceClassId}) {
    const identity={mac:validMac(mac),address:integer(address,'INVALID_ADDRESS'),
      device_class_id:integer(deviceClassId,'INVALID_DEVICE_CLASS_ID')};
    const result=data(await request('/v6/device_chunk/status',identity),'object');
    const statusCode=intOrNull(result.status);
    if (statusCode===null || (result.mac!=null&&result.mac!==mac)
      || (result.address!=null&&intOrNull(result.address)!==identity.address)
      || (result.device_class_id!=null&&intOrNull(result.device_class_id)!==identity.device_class_id))
      throw new XiaomaApiError('INVALID_RESPONSE');
    return {statusCode};
  }
  async function dispatchCommand(command) {
    if (!isCommandAllowed(command.vendorDeviceId,command.method)) throw new ProviderUnavailable();
    if (command.vendorDeviceId!==`${command.mac}:${command.address}:${command.classNum}`) throw new XiaomaApiError('INVALID_DEVICE_IDENTITY');
    const payload=buildXiaomaControlPayload(command);
    let current;
    try { current=await listDevices(); }
    catch { throw new XiaomaApiError('PRECHECK_UNAVAILABLE'); }
    if (!matchesControlChannel({
      vendor_device_id:command.vendorDeviceId,vendor_mac:command.mac,vendor_address:payload.address,
      vendor_class_num:command.classNum,vendor_class_id:command.deviceClassId,vendor_method:command.method
    },current)) throw new XiaomaApiError('VENDOR_DEVICE_MISMATCH');
    let online,status,auth;
    try {
      [online,status]=await Promise.all([getOnlineStatus(command),getControlStatus(command)]);
      auth=await token();
    } catch { throw new XiaomaApiError('PRECHECK_UNAVAILABLE'); }
    if (!online.online) throw new XiaomaApiError('DEVICE_OFFLINE');
    if (!usableControlStatus(command.method,status.statusCode)) throw new XiaomaApiError('UNKNOWN_DEVICE_STATUS');
    if (!(Date.parse(command.expiresAt)>now())) throw new XiaomaApiError('COMMAND_EXPIRED');
    await post('/v6/device_chunk/unified_control',payload,auth);
    // API acceptance is not a device execution confirmation. No automatic retry is safe.
    return {accepted:true,confirmed:false,providerCommandId:null};
  }
  return {
    isCommandAllowed,
    listDevices,
    async inspectEquipment() {
      // Account inventory, owner only. No raw identifiers, images or user-supplied destinations.
      const checks=[];
      async function inspect(path,payload={},paged=false) {
        try {
          const result=data(await request(path,payload),paged?'object':'array');
          const items=paged?(result.items===null?[]:result.items):result;
          if (!Array.isArray(items)) throw new XiaomaApiError('INVALID_RESPONSE');
          checks.push({path,state:'ok',count:items.length});
          return items;
        } catch (cause) {
          checks.push({path,state:'error',code:cause instanceof XiaomaApiError?cause.code:'VENDOR_UNREACHABLE'});
          return null;
        }
      }
      const [detectors,lamps]=await Promise.all([
        inspect('/v6/special_device/insect_detection_all'),
        inspect('/v6/special_device/insect_kill_all')
      ]);
      await Promise.all([inspect('/v6/monitor/all'),inspect('/v6/special_device/all'),inspect('/v6/special_device/spore_all')]);
      const stamp=ms=>new Date(ms).toISOString().slice(0,19).replace('T',' ');
      const end=now();
      const range={start_time:stamp(end-86400000),stop_time:stamp(end),page:1,page_size:10};
      async function sample(devices,path,query,paged) {
        const mac=devices?.find(row=>typeof row?.mac==='string'&&macPattern.test(row.mac))?.mac;
        if (!mac) {
          checks.push({path,state:devices?.length===0?'no_device':'unavailable'});
          return;
        }
        await inspect(path,{mac,...query},paged);
      }
      await Promise.all([
        sample(detectors,'/v6/special_device/insect_detection_images',{datetime:stamp(end).slice(0,10)},false),
        sample(detectors,'/v6/special_device/insect_detection_images_list',range,true),
        sample(lamps,'/v6/special_device/insect_kill_log',range,true)
      ]);
      return checks.sort((a,b)=>a.path.localeCompare(b.path));
    },
    async fetchReadings({vendorDeviceId}) {
      const mac=validMac(vendorDeviceId);
      const result=data(await request('/v6/device_chunk/end_data/one',{mac}),'object');
      if (!Array.isArray(result.data)) throw new XiaomaApiError('INVALID_RESPONSE');
      return result.data.filter(row=>row?.mac===mac&&intOrNull(row.address)!==null&&numeric(row.number)).map(row=>({
        mac,
        address:row.address,
        dataClass:row.data_class,
        value:Number(row.number),
        measuredAtVendor:vendorTime(row.time)
      }));
    },
    getOnlineStatus,
    getControlStatus,
    async fetchControlLog({mac,address,deviceClassId,page=1}) {
      const identity={mac:validMac(mac),address:integer(address,'INVALID_ADDRESS'),
        deviceClassId:integer(deviceClassId,'INVALID_DEVICE_CLASS_ID')};
      const pageNumber=integer(page,'INVALID_PAGE',1000);
      if (pageNumber<1) throw new XiaomaApiError('INVALID_PAGE');
      const result=data(await request('/v6/device_chunk/unified_control/log',{
        mac:identity.mac,address:identity.address,device_class_id:identity.deviceClassId,
        page:pageNumber
      }),'object');
      if (result.items!==null&&!Array.isArray(result.items)) throw new XiaomaApiError('INVALID_RESPONSE');
      const items=(result.items||[]).filter(row=>row&&row.mac===identity.mac
        && intOrNull(row.address)===identity.address
        && Number(row.device_class_id)===identity.deviceClassId).slice(0,50).map(row=>({
          commandCode:intOrNull(row.command),
          count:intOrNull(row.count),
          timeVendor:vendorTime(row.create_time),
          targetNumber:numeric(row.target_number)?Number(row.target_number):null,
          type:intOrNull(row.type)
        }));
      return {items,pages:intOrNull(result.pages),
        total:intOrNull(result.total)};
    },
    async fetchHistory({mac,address,dataClass,startTime,stopTime,timeClass='m',timeNumber=30,highPrecision=false}) {
      validMac(mac);
      if (!/^[a-z_]{2,40}$/.test(dataClass)||!['m','h','d'].includes(timeClass)) throw new XiaomaApiError('INVALID_QUERY');
      if (highPrecision && timeClass==='d') throw new XiaomaApiError('INVALID_QUERY');
      const path=highPrecision?'/v6/device_chunk/interval_one':'/v6/device_chunk/interval_day_one';
      const result=data(await request(path,{
        mac,address:integer(address,'INVALID_ADDRESS'),data_class:dataClass,
        start_time:startTime,stop_time:stopTime,time_class:timeClass,
        time_number:integer(timeNumber,'INVALID_INTERVAL',10000)
      }),'array');
      return result.filter(row=>numeric(row?.mean_number)).map(row=>({
        value:Number(row.mean_number),timeVendor:vendorTime(row.time)
      }));
    },
    sendControl:dispatchCommand,
    sendCommand:dispatchCommand,
    async getCommandStatus() { throw new ProviderUnavailable(); }
  };
}
