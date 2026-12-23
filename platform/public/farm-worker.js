// Never cache customer data, queue requests, or replay commands.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET'||r.mode!=='navigate'||new URL(r.url).origin!==location.origin)return;
  event.respondWith(fetch(r).catch(()=>new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mig Farm</title><h1>Mig Farm Cloud</h1><p dir="rtl">لا يوجد اتصال بالإنترنت. اتصل بالشبكة ثم أعد المحاولة.</p><p>Offline. Reconnect and try again.</p><a href="/">إعادة المحاولة · Retry</a>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});

self.addEventListener('push',event=>{
  if(!event.data)return;
  const {category,lang,id}=event.data.json();
  const en=lang==='en';
  const message={
    gateway_offline:en?'A greenhouse controller is offline.':'انقطع اتصال إحدى لوحات التحكم.',
    stale_sensor:en?'A sensor stopped reporting.':'تأخر وصول قراءة حساس.',
    limit_high:en?'A crop reading exceeded its upper limit.':'تجاوزت قراءة الحد الأعلى للمحصول.',
    limit_low:en?'A crop reading fell below its lower limit.':'انخفضت قراءة عن الحد الأدنى للمحصول.'
  }[category];
  if(message)event.waitUntil(self.registration.showNotification('Mig Farm Cloud',{
    data:{id},body:message,tag:'farm-'+id,icon:'/farm-192.png?v=mig-farm',dir:en?'ltr':'rtl',lang:en?'en':'ar'
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const page=pages.find(p=>new URL(p.url).origin===self.location.origin);
    const id=event.notification.data?.id||'';
    if(page){await page.focus();page.postMessage({view:'alerts',id})}
    else await self.clients.openWindow('/?view=alerts&notice='+encodeURIComponent(id));
  })());
});

