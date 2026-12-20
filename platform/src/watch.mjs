import { uid } from './security.mjs';

export const WATCH_MS=30000, RECENT_MS=60*60000;
const numeric=x=>typeof x==='number'&&Number.isFinite(x);
export function validateProfile(input,sensors) {
  const crop=typeof input?.crop==='string'?input.crop.trim():'';
  if(crop.length>60||!Array.isArray(input?.limits))return null;
  const result={crop};
  for(const row of input.limits){
    const sensor=sensors.find(d=>d.id===row?.id&&d.vendor_data_class);
    if(!sensor||Object.hasOwn(result,row.id))return null;
    const {low,high}=row;
    if(![low,high].every(x=>x===null||numeric(x)))return null;
    if(low!=null&&high!=null&&low>=high)return null;
    if((sensor.vendor_unit==='%'||sensor.vendor_data_class==='humidity')&&[low,high].some(x=>x!=null&&(x<0||x>100)))return null;
    result[row.id]={low,high,unit:sensor.vendor_unit||''};
  }
  return result;
}
export function evaluateSite(devices,readings,connections,rules,now) {
  const gateways=[...new Set(devices.map(d=>d.vendor_mac).filter(Boolean))];
  const offline=gateways.some(mac=>connections.get(mac)===false);
  const online=gateways.length>0&&gateways.every(mac=>connections.get(mac)===true);
  const samples=devices.filter(d=>d.vendor_data_class).map(d=>{
    const matches=(readings.get(d.vendor_mac)||[]).filter(r=>
      (!r.mac||r.mac===d.vendor_mac)&&r.address!=null&&Number(r.address)===d.vendor_address&&r.dataClass===d.vendor_data_class
      &&Number.isFinite(Date.parse(r.measuredAtVendor))).sort((a,b)=>Date.parse(b.measuredAtVendor)-Date.parse(a.measuredAtVendor));
    const row=matches[0],age=now-Date.parse(row?.measuredAtVendor);
    const valid=row&&['string','number'].includes(typeof row.value)&&String(row.value).trim()!==''&&numeric(+row.value);
    const fresh=!!valid&&age>=-300000&&age<=RECENT_MS;
    const bound=rules[d.id],unit=d.vendor_unit||'';
    const configured=bound?.unit===unit&&(numeric(bound.low)||numeric(bound.high));
    const usable=fresh&&connections.get(d.vendor_mac)===true;
    const level=!usable||!configured?null:bound.low!=null&&+row.value<bound.low?'low':bound.high!=null&&+row.value>bound.high?'high':'ok';
    return {id:d.id,channel:d.vendor_data_class,unit,fresh,usable,configured,level,
      value:valid?+row.value:null,measured:row?.measuredAtVendor||null};
  });
  const targets=samples.filter(s=>s.configured),evaluated=targets.filter(s=>s.level);
  const issues=evaluated.filter(s=>s.level!=='ok').length;
  const missing=samples.filter(s=>!s.fresh).length;
  // Count only the configured ranges. Never average in an unknown measurement.
  const score=online&&rules.crop&&targets.length&&targets.length===evaluated.length&&missing===0
    ?Math.round(100*(targets.length-issues)/targets.length):null;
  const reason=offline?'offline':issues?'limit':!gateways.length?'unlinked':!online?'unknown':
    missing?'stale':score===null?'setup':'ok';
  const links=Object.fromEntries(devices.map(d=>[d.id,connections.get(d.vendor_mac)??null]));
  return {reason,online,offline,links,samples,issues,missing,score,targets:targets.length,checkedAt:new Date(now).toISOString()};
}

export function createWatch({db,provider,now=Date.now,send=async()=>{}}){
  const cache=new Map(),listeners=new Set();
  let pending,again=false;
  const broadcast=()=>{for(const notify of listeners)notify()};
  function listen(res){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'});
    res.write('retry: 5000\n\n');
    const notify=()=>res.write('data: refresh\n\n');
    listeners.add(notify);
    const timer=setInterval(()=>res.write(': keep-alive\n\n'),18000);
    res.on('close',()=>{clearInterval(timer);listeners.delete(notify)});
  }
  async function setup(){
    await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS active_watch_alert ON alerts(tenant_id,site_id,device_id,category)
      WHERE resolved_at IS NULL AND category IN ('gateway_offline','limit_low','limit_high')`).run();
  }
  async function profiles(){
    return new Map((await db.prepare('SELECT * FROM site_profiles').all()).map(r=>[r.site_id,JSON.parse(r.profile_json)]));
  }
  async function scan(){
    if(!provider?.getOnlineStatus)return;
    const all=await db.prepare('SELECT * FROM devices WHERE vendor_mac IS NOT NULL ORDER BY id').all();
    const groups=new Map(),connections=new Map(),readings=new Map();
    for(const d of all){
      if(!groups.has(d.site_id))groups.set(d.site_id,[]);
      groups.get(d.site_id).push(d);
    }
    const macs=[...new Set(all.map(d=>d.vendor_mac))];
    for(let i=0;i<macs.length;i+=4)await Promise.all(macs.slice(i,i+4).map(async mac=>{
      const [c,r]=await Promise.allSettled([provider.getOnlineStatus({mac}),provider.fetchReadings({vendorDeviceId:mac})]);
      connections.set(mac,c.value?.online??null);
      if(Array.isArray(r.value))readings.set(mac,r.value);
    }));
    const saved=await profiles(),at=now(),timestamp=new Date(at).toISOString();
    const notify=[];
    const active=await db.prepare(`SELECT id,site_id,device_id,category FROM alerts WHERE resolved_at IS NULL AND
      category IN ('gateway_offline','limit_low','limit_high','stale_sensor')`).all();
    const key=(id,category)=>id+'/'+category;
    const open=new Map(active.map(a=>[key(a.device_id,a.category),a]));
    async function incident(d,category,raised,title){
      const id=key(d.id,category),old=open.get(id);
      open.delete(id);
      if(raised==null||Boolean(old)===raised)return;
      if(!raised){
        await db.prepare('UPDATE alerts SET resolved_at=? WHERE id=? AND resolved_at IS NULL').run(timestamp,old.id);
        return;
      }
      const alertId=uid();
      const inserted=await db.prepare(`INSERT INTO alerts (id,tenant_id,site_id,device_id,category,severity,title,occurred_at)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`).run(alertId,d.tenant_id,d.site_id,d.id,category,category==='gateway_offline'?'critical':'warning',title,timestamp);
      if(inserted.changes)notify.push({id:alertId,tenantId:d.tenant_id,siteId:d.site_id,category});
    }
    for(const [site,list] of groups){
      const rules=saved.get(site)||{};
      const result=evaluateSite(list,readings,connections,rules,at);
      for(const mac of new Set(list.map(d=>d.vendor_mac))){
        const group=list.filter(d=>d.vendor_mac===mac);
        const anchor=group.find(d=>open.has(key(d.id,'gateway_offline')))||group[0];
        const state=connections.get(mac);
        await incident(anchor,'gateway_offline',state==null?null:!state,'انقطع اتصال لوحة التحكم');
      }
      for(const s of result.samples){
        const d=list.find(d=>d.id===s.id);
        const seen=readings.has(d.vendor_mac);
        await incident(d,'stale_sensor',seen?!s.fresh:null,'تأخر قياس الحساس · '+d.name);
        for(const side of ['low','high']){
          const raised=!s.configured?false:s.level===null?null:s.level===side;
          await incident(d,'limit_'+side,raised,d.name+' · '+(side==='low'?'أقل من':'أعلى من')+' '+rules[d.id]?.[side]+' '+s.unit);
        }
      }
      cache.set(site,{...result,rules});
    }
    for(const a of open.values())await db.prepare('UPDATE alerts SET resolved_at=? WHERE id=?').run(timestamp,a.id);
    for(const id of cache.keys())if(!groups.has(id))cache.delete(id);
    broadcast();
    if(notify.length)void send(notify).catch(()=>console.warn('Notification delivery unavailable'));
  }
  function refresh(force=false){
    if(pending){if(force)again=true;return pending}
    pending=scan().finally(()=>{pending=null;if(again){again=false;return refresh()}});
    return pending;
  }
  async function sites(tenantId,ids){
    if(ids&&!ids.length)return [];
    const rows=await db.prepare(`SELECT s.id,s.name,s.tenant_id,t.name AS customer,
      (SELECT COUNT(*) FROM devices d WHERE d.site_id=s.id AND d.tenant_id=s.tenant_id) AS devices
      FROM sites s JOIN tenants t ON t.id=s.tenant_id ${ids?'WHERE s.tenant_id=? AND s.id IN ('+ids.map(()=>'?').join(',')+')':''} ORDER BY t.name,s.name`)
      .all(...(ids?[tenantId,...ids]:[]));
    const saved=await profiles();
    return rows.map(site=>{
      const rules=saved.get(site.id)||{};
      const data=cache.get(site.id);
      const valid=data&&now()-Date.parse(data.checkedAt)<3*WATCH_MS&&JSON.stringify(rules)===JSON.stringify(data.rules);
      const health=valid?data:{rules,reason:site.devices?'unknown':'unlinked',samples:[],score:null};
      return {...site,...health};
    });
  }
  return {refresh,sites,listen,setup};
}
