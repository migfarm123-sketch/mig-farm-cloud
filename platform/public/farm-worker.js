// Never cache customer data, queue requests, or replay commands.
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET'||r.mode!=='navigate'||new URL(r.url).origin!==location.origin)return;
  event.respondWith(fetch(r).catch(()=>new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mig Farm</title><h1>Mig Farm Cloud</h1><p dir="rtl">لا يوجد اتصال بالإنترنت. اتصل بالشبكة ثم أعد المحاولة.</p><p>Offline. Reconnect and try again.</p><a href="/">إعادة المحاولة · Retry</a>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
