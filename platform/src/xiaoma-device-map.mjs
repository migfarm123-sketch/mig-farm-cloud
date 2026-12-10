import { XiaomaApiError } from './xiaoma-provider.mjs';

// The supplier's class table maps B000016..B000037 to class IDs 1000..1021.
// This identifies a device class; it does not establish a safe command/status mapping.
function classId(classNum) {
  if (!/^B\d{6}$/.test(classNum)) return null;
  const code=Number(classNum.slice(1));
  return code>=16&&code<=37 ? code+984 : null;
}

export function vendorDeviceSpecs(rows,mac) {
  if (!Array.isArray(rows)||typeof mac!=='string'||!/^[-a-zA-Z0-9:]{6,64}$/.test(mac)) throw new XiaomaApiError('INVALID_VENDOR_DEVICE');
  const selected=rows.filter(row=>row.mac===mac);
  if (!selected.length) throw new XiaomaApiError('VENDOR_DEVICE_NOT_FOUND');
  if (selected.length>100) throw new XiaomaApiError('TOO_MANY_VENDOR_DEVICES');
  const identities=new Set();
  return selected.map(row=>{
    const {address,classNum,method,dataClass,unit}=row;
    if (!Number.isSafeInteger(address)||address<0||address>65535||typeof classNum!=='string'||!/^[AB]\d{6}$/.test(classNum)||!Number.isInteger(method)||method<0||method>255) throw new XiaomaApiError('INVALID_VENDOR_DEVICE');
    const identity=`${mac}:${address}:${classNum}`;
    if (identities.has(identity)) throw new XiaomaApiError('DUPLICATE_VENDOR_DEVICE');
    identities.add(identity);
    const sensor=classNum.startsWith('A');
    if (sensor && (typeof dataClass!=='string'||!dataClass)) throw new XiaomaApiError('INVALID_VENDOR_DEVICE');
    const name=typeof row.name==='string'&&row.name.trim()?row.name.trim().slice(0,120):identity;
    const shade=method===3&&/shade|تظليل/i.test(name);
    const capabilities=sensor?[]:method===2?['open','close']:method===3?(shade?['collapse','expand','stop']:['forward','reverse','stop']):method===1?['percentage']:[];
    return {
      identity,mac,address,classNum,classId:classId(classNum),method,
      dataClass:sensor?dataClass:null,unit:typeof unit==='string'?unit.slice(0,32):null,
      name,kind:sensor?'sensor':shade?'shade':method===2?'switch':'control',capabilities
    };
  });
}
