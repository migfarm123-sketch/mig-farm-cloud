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
const integer = (value,name,max=65535) => {
  if (value===null||value===undefined||value==='') throw new XiaomaApiError(name);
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
  const control=controls[controlMethod]?.[action];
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
  return row.mac===device.vendor_mac && Number(row.address)===Number(device.vendor_address)
    && row.classNum===device.vendor_class_num && Number(row.method)===Number(device.vendor_method)
    && Number(device.vendor_class_id)===expectedClassId
    && (row.deviceClassId==null || Number(row.deviceClassId)===expectedClassId);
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
        method:'POST',
        headers:{'Content-Type':'application/json',...(token?{token}:{})},
        body:JSON.stringify(payload),
        signal:AbortSignal.timeout(10000)
      });
    } catch { throw new XiaomaApiError('VENDOR_UNREACHABLE'); }
    if (!response.ok) throw new XiaomaApiError('VENDOR_HTTP_ERROR');
    let result;
    try { result=await response.json(); }
    catch { throw new XiaomaApiError('INVALID_RESPONSE'); }
    if (!result||Number(result.error_code)!==0) throw new XiaomaApiError('VENDOR_REJECTED');
    return result;
  }
  async function token() {
    if (cachedToken && now()<tokenUntil) return cachedToken;
    if (!pendingToken) pendingToken=(async()=>{
      const result=await post('/v6/access_token/get',{appid:appId,key:appKey});
      const value=data(result,'object').token;
      if (typeof value!=='string'||!value) throw new XiaomaApiError('INVALID_TOKEN');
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
  async function dispatchCommand(command) {
    if (!isCommandAllowed(command.vendorDeviceId,command.method)) throw new ProviderUnavailable();
    if (command.vendorDeviceId!==`${command.mac}:${command.address}:${command.classNum}`) throw new XiaomaApiError('INVALID_DEVICE_IDENTITY');
    const payload=buildXiaomaControlPayload(command);
    let current;
    try { current=await listDevices(); }
    catch { throw new XiaomaApiError('PRECHECK_UNAVAILABLE'); }
    if (!current.some(row=>matchesXiaomaControlIdentity({
      vendor_mac:command.mac,vendor_address:command.address,vendor_class_num:command.classNum,
      vendor_class_id:command.deviceClassId,vendor_method:command.method
    },row))) throw new XiaomaApiError('VENDOR_DEVICE_MISMATCH');
    let online;
    try { online=data(await request('/v6/device_chunk/online',{mac:payload.mac}),'object'); }
    catch { throw new XiaomaApiError('PRECHECK_UNAVAILABLE'); }
    if (Number(online.is_online)!==1) throw new XiaomaApiError('DEVICE_OFFLINE');
    await request('/v6/device_chunk/unified_control',payload);
    // API acceptance is not a device execution confirmation. No automatic retry is safe.
    return {accepted:true,confirmed:false,providerCommandId:null};
  }
  return {
    isCommandAllowed,
    listDevices,
    async fetchReadings({vendorDeviceId}) {
      const mac=validMac(vendorDeviceId);
      const result=data(await request('/v6/device_chunk/end_data/one',{mac}),'object');
      if (!Array.isArray(result.data)) throw new XiaomaApiError('INVALID_RESPONSE');
      return result.data.filter(row=>row.mac===mac&&row.number!==null&&row.number!==''&&Number.isFinite(Number(row.number))).map(row=>({
        mac,
        address:row.address,
        dataClass:row.data_class,
        value:Number(row.number),
        measuredAtVendor:vendorTime(row.time)
      }));
    },
    async getOnlineStatus({mac}) {
      const result=data(await request('/v6/device_chunk/online',{mac:validMac(mac)}),'object');
      return {
        mac,
        online:Number(result.is_online)===1?true:Number(result.is_online)===0?false:null,
        onlineTimeVendor:vendorTime(result.online_time)
      };
    },
    async getControlStatus({mac,address,deviceClassId}) {
      const result=data(await request('/v6/device_chunk/status',{
        mac:validMac(mac),
        address:integer(address,'INVALID_ADDRESS'),
        device_class_id:integer(deviceClassId,'INVALID_DEVICE_CLASS_ID')
      }),'object');
      // The document contradicts itself about 1006/1007. Keep the raw code.
      return {statusCode:Number.isInteger(Number(result.status))?Number(result.status):null};
    },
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
        && Number(row.address)===identity.address
        && Number(row.device_class_id)===identity.deviceClassId).slice(0,50).map(row=>({
          commandCode:Number.isSafeInteger(Number(row.command))?Number(row.command):null,
          count:Number.isSafeInteger(Number(row.count))?Number(row.count):null,
          timeVendor:vendorTime(row.create_time),
          targetNumber:Number.isFinite(Number(row.target_number))&&row.target_number!==null&&row.target_number!==''?Number(row.target_number):null,
          type:Number.isSafeInteger(Number(row.type))?Number(row.type):null
        }));
      return {items,pages:Number.isSafeInteger(Number(result.pages))?Number(result.pages):null,
        total:Number.isSafeInteger(Number(result.total))?Number(result.total):null};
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
      return result.filter(row=>row.mean_number!==null&&row.mean_number!==undefined&&row.mean_number!==''&&Number.isFinite(Number(row.mean_number))).map(row=>({
        value:Number(row.mean_number),timeVendor:vendorTime(row.time)
      }));
    },
    sendControl:dispatchCommand,
    sendCommand:dispatchCommand,
    async getCommandStatus() { throw new ProviderUnavailable(); }
  };
}
