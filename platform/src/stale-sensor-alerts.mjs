import { uid } from './security.mjs';

export const STALE_SENSOR_MS = 24 * 60 * 60 * 1000;
export const ALERT_CHECK_MS = 15 * 60 * 1000;

export async function checkStaleSensorAlerts({db,provider,now=()=>Date.now(),thresholdMs=STALE_SENSOR_MS}) {
  if (!provider?.fetchReadings) return {checked:0,created:0,resolved:0,failedGateways:0};
  const sensors=await db.prepare(`SELECT id,tenant_id,site_id,name,vendor_mac,vendor_address,vendor_data_class,created_at
    FROM devices WHERE vendor_mac IS NOT NULL AND vendor_data_class IS NOT NULL`).all();
  const groups=new Map();
  for (const sensor of sensors) {
    if (!groups.has(sensor.vendor_mac)) groups.set(sensor.vendor_mac,[]);
    groups.get(sensor.vendor_mac).push(sensor);
  }
  const checkedAt=now(),timestamp=new Date(checkedAt).toISOString();
  const report={checked:0,created:0,resolved:0,failedGateways:0};
  for (const [mac,assigned] of groups) {
    let readings;
    try { readings=await provider.fetchReadings({vendorDeviceId:mac}); }
    catch { report.failedGateways++; continue; }
    for (const sensor of assigned) {
      const matching=readings.filter(row=>Number(row.address)===sensor.vendor_address&&row.dataClass===sensor.vendor_data_class);
      const measuredAt=Math.max(...matching.map(row=>Date.parse(row.measuredAtVendor)).filter(Number.isFinite));
      if (!matching.length && checkedAt-Date.parse(sensor.created_at)<thresholdMs) continue;
      const stale=!Number.isFinite(measuredAt)||measuredAt>checkedAt+5*60*1000||checkedAt-measuredAt>thresholdMs;
      report.checked++;
      if (stale) {
        const result=await db.prepare(`INSERT INTO alerts
          (id,tenant_id,site_id,device_id,category,severity,title,occurred_at)
          VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`).run(
          uid(),sensor.tenant_id,sensor.site_id,sensor.id,'stale_sensor','warning',`تأخر قياس الحساس: ${sensor.name}`,timestamp
        );
        report.created+=result.changes;
      } else {
        const result=await db.prepare(`UPDATE alerts SET resolved_at=?
          WHERE tenant_id=? AND device_id=? AND category='stale_sensor' AND resolved_at IS NULL`).run(timestamp,sensor.tenant_id,sensor.id);
        report.resolved+=result.changes;
      }
    }
  }
  return report;
}

export function createStaleSensorMonitor(options) {
  let lastAttempt=0,pending=null,lastResult=null;
  return {
    async refresh({force=false}={}) {
      if (pending) return pending;
      const current=options.now?.()??Date.now();
      if (!force && lastResult && current-lastAttempt<ALERT_CHECK_MS) return lastResult;
      lastAttempt=current;
      pending=checkStaleSensorAlerts(options).then(result=>{lastResult=result;return result}).finally(()=>{pending=null});
      return pending;
    }
  };
}
