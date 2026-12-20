// Read-only telemetry. An event tells the browser to fetch a fresh, authorized snapshot.
window.fieldWatch=(()=>{
  const t=(ar,en)=>window.migFarmLanguage?.current==='en'?en:ar;
  const esc=s=>escapeHtml(s);
  const scopedById=id=>sites.find(s=>s.id===id&&s.tenant_id===state.tenantId);
  const permitted=()=>owner()||['owner','engineer','worker'].includes(myRole());
  let sites=[],version=0,events,backup,expiry,keys,waiting=false,filter='all',lastIds=null,unavailable=false;
  const rank=['offline','limit','unknown','stale','unlinked','setup','ok'];
  const status=k=>({
    offline:t('انقطاع الاتصال','Offline'),limit:t('تجاوز الحدود','Outside limits'),unknown:t('الاتصال غير مؤكد','Unverified'),
    stale:t('قراءات متأخرة','Stale readings'),unlinked:t('بانتظار الربط','Not linked'),setup:t('الحدود غير مكتملة','Set crop limits'),ok:t('ضمن الحدود','In range')
  })[k]||t('جارٍ الفحص','Checking');
  function health(site){
    if(!site)return null;
    if(unavailable||site.checkedAt&&Date.now()-Date.parse(site.checkedAt)>90000)
      return {...site,reason:'unknown',samples:[],score:null,online:false,offline:false,links:null,issues:0};
    return site;
  }
  const here=()=>health(scopedById(state.siteId));
  const clear=()=>{
    version++;events?.close();events=null;clearInterval(backup);clearTimeout(expiry);
    sites=[];lastIds=null;keys=null;filter='all';unavailable=false;waiting=false;
  };
  function announce(a){
    const texts={
      stale_sensor:t('تأخر قياس الحساس','Stale measurement'),
      gateway_offline:t('انقطع اتصال لوحة التحكم','Controller offline'),
      limit_high:t('قراءة أعلى من الحد الأقصى','Above upper limit'),
      limit_low:t('قراءة أقل من الحد الأدنى','Below lower limit')
    };
    const what=texts[a.category];
    if(!what)return a.title;
    const sensor=state.devices.find(d=>d.id===a.device_id);
    const name=sensor?window.garden.label(sensor):deviceName(a.device_id);
    return a.category==='gateway_offline'?what:name+' · '+what;
  }
  function repaint(){
    if(state.view==='admin'){
      const node=$('#owner-home');if(node)node.innerHTML=directory();
    }else if(['overview','alerts'].includes(state.view))render();
    else window.garden?.sync();
  }
  async function update(initial=false){
    const active=++version,tenant=state.tenantId,actor=state.me?.id;
    if(!tenant||!actor)return;
    const current=()=>active===version&&state.me?.id===actor&&tenant===state.tenantId;
    try{
      const [page,report]=await Promise.all([api(owner()?'/api/admin/conditions':scope('conditions')),api(scope('alerts'))]);
      if(!current())return;
      const ids=new Set(report.alerts.filter(a=>!a.resolved_at).map(a=>a.id));
      const newAlerts=report.alerts.filter(a=>lastIds&&!lastIds.has(a.id)&&ids.has(a.id)&&!a.user_acknowledged_at);
      const urgent=page.sites.find(s=>['offline','limit'].includes(s.reason)&&sites.some(prev=>prev.id===s.id&&prev.reason!==s.reason));
      if(!initial&&newAlerts.length)toast(siteName(newAlerts[0].site_id)+' · '+announce(newAlerts[0])+(newAlerts.length>1?' +'+(newAlerts.length-1):''));
      else if(!initial&&owner()&&urgent)toast(urgent.customer+' · '+urgent.name+' · '+status(urgent.reason));
      lastIds=ids;sites=page.sites;state.alerts=report.alerts;unavailable=false;
      clearTimeout(expiry);expiry=setTimeout(()=>{if(current()){unavailable=true;repaint()}},91000);
      repaint();
    }catch(err){
      if(!current())return;
      if(['AUTH_REQUIRED','FORBIDDEN','NOT_FOUND'].includes(err.message)){showLogin();return}
      unavailable=true;repaint();
    }
  }
  function start(){
    clear();
    if(!state.me||!state.tenantId)return;
    const actor=state.me.id;
    void api('/api/notifications').then(data=>{if(state.me?.id===actor){keys=data;if(state.view==='alerts')render()}}).catch(()=>{});
    void update(true);
    if(window.EventSource){
      events=new EventSource('/api/watch');
      events.onmessage=()=>void update();
    }
    backup=setInterval(()=>{if(!events||events.readyState!==1||unavailable)void update()},30000);
  }
  function directory(){
    const customers=new Map(state.adminCustomers.map(c=>[c.id,c]));
    const ordered=sites.map(health);
    for(const c of customers.values())if(!ordered.some(s=>s.tenant_id===c.id))
      ordered.push({customer:c.name,name:t('لا توجد بيوت','No greenhouses'),tenant_id:c.id,devices:0,reason:'unlinked',score:null});
    ordered.sort((a,b)=>rank.indexOf(a.reason)-rank.indexOf(b.reason)||a.customer.localeCompare(b.customer)||a.name.localeCompare(b.name));
    const count=reason=>ordered.filter(s=>s.reason===reason&&s.id).length;
    const attention=ordered.filter(s=>s.reason!=='ok');
    const selected=filter==='all'?ordered:filter==='attention'?attention:ordered.filter(s=>s.reason===filter);
    const stats=[
      ['all',t('كل العملاء','Customers'),new Set(ordered.map(s=>s.tenant_id)).size,t('البيوت','Greenhouses')+' · '+sites.length,'users'],
      ['offline',t('انقطاع الاتصال','Offline'),count('offline'),t('فحص الشبكة','Check network'),'disconnected'],
      ['limit',t('تجاوز الحدود','Outside limits'),count('limit'),t('مراجعة القياسات','Check readings'),'temperature'],
      ['attention',t('تحتاج متابعة','Needs attention'),attention.length,t('تشمل الإعداد والربط','Includes setup'),'alerts']
    ];
    return `<section class="fw-owner">
      <div class="fw-title"><div><h2>${t('متابعة المزارع','Farm overview')}</h2>
      <p>${t('انقطاع الاتصال أولًا، ثم تجاوز حدود المحصول.','Offline sites first, followed by crop limit breaches.')}</p></div>
      <span class="fw-badge">${unavailable?t('التحديث غير متاح','Updates unavailable'):t('فحص كل ٣٠ ثانية','30-second checks')}</span></div>
      <div class="fw-stats">${stats.map(([key,title,n,hint,icon])=>`<button class="fw-stat ${key}" data-filter-farms="${key}" aria-pressed="${key===filter}"><span>${window.garden.icon(icon)}${title}</span><strong>${n}</strong><small>${hint}</small></button>`).join('')}</div>
      <div class="fw-directory">${selected.map(s=>`<button type="button" data-farm-tenant="${esc(s.tenant_id)}" data-farm-site="${esc(s.id||'')}" class="fw-row">
        <span class="fw-site"><strong>${esc(s.customer)}</strong><bdi>${esc(s.name)}</bdi></span>
        <span class="fw-state ${s.reason}">${status(s.reason)}${s.issues?' · '+s.issues:''}</span>
        <span>${esc(s.rules?.crop||t('المحصول غير محدد','No crop'))}<small>${t('توافق المناخ','Climate match')} · ${s.score==null?'—':s.score+'%'}</small></span>
        <span>${s.devices} ${t('أجهزة','devices')}<small>${s.checkedAt?esc(new Date(s.checkedAt).toLocaleTimeString(t('ar-EG','en-GB'))):'—'}</small></span>
        ${window.garden.icon('arrow')}</button>`).join('')||`<p>${t('لا توجد نتائج لهذا الفلتر.','No sites match this filter.')}</p>`}</div>
      </section>`;
  }
  function assessment(connection){
    const info=here(),rules=info?.rules||{};
    const blocked=connection!=='online'||!info?.online;
    const reason=connection==='offline'?'offline':!info?'loading':blocked&&info.reason!=='unlinked'&&!info.offline?'unknown':info.reason;
    const score=blocked?null:info.score;
    const lines=[];
    if(reason==='offline')lines.push(t('اللوحة غير متصلة. راجع الطاقة والشبكة ثم انتظر عودة القياسات.','Check power and network. Wait for fresh readings after reconnection.'));
    else if(reason==='unknown'||reason==='loading')lines.push(t('ننتظر تأكيد الاتصال قبل تقييم ظروف المحصول.','Waiting for a verified connection before assessing the crop environment.'));
    else if(reason==='unlinked')lines.push(t('لا توجد وحدة مرتبطة بهذا البيت.','No controller linked to this greenhouse.'));
    else{
      const samples=info.samples;
      const actions={
        temperature:[t('راجع التدفئة وتسرب الهواء البارد.','Inspect heating and cold drafts.'),t('افحص التهوية ولوح التبريد والتظليل.','Inspect ventilation, cooling pad and shade.')],
        humidity:[t('راجع التهوية ومصدر الرطوبة.','Review ventilation and humidification.'),t('راجع تجدد الهواء وأي تكاثف على الأوراق.','Check air exchange and leaf condensation.')],
        soil_humidity:[t('راجع آخر دورة ري وتدفق النقاطات.','Check the last irrigation cycle and dripper flow.'),t('افحص الصرف وتأكد من عدم وجود تسريب.','Check drainage and look for leaks.')],
        soil_temperature:[t('قارن بحرارة منطقة الجذور ومكان المجس.','Compare with root-zone temperature and check probe placement.'),t('افحص تعرض التربة للشمس وموضع المجس.','Inspect soil exposure and probe placement.')]
      };
      const bad=samples.filter(s=>['high','low'].includes(s.level));
      if(bad.some(s=>s.channel==='temperature'&&s.level==='high')&&bad.some(s=>s.channel==='humidity'&&s.level==='high'))
        lines.push(t('الحرارة والرطوبة مرتفعتان معًا. ابدأ بفحص سحب الهواء ومخارج التهوية.','Heat and humidity are both high. Inspect air extraction and vents first.'));
      for(const s of bad){
        const d=state.devices.find(x=>x.id===s.id&&x.site_id===state.siteId);
        if(!d)continue;
        const high=s.level==='high',limit=rules[s.id][s.level];
        const diff=displayReadingValue(Math.abs(s.value-limit));
        lines.push(`${window.garden.label(d)} · ${s.value} ${s.unit} ${high?t('أعلى من','above'):t('أقل من','below')} ${limit} ${s.unit} (${high?'+':'−'}${diff}). ${actions[s.channel]?.[high?1:0]||t('تحقّق من معايرة الحساس.','Check sensor calibration.')}`);
      }
      if(info.missing)lines.push(t(`${info.missing} حساسات بدون قياس صالح خلال آخر ساعة. راجع توقيت الرفع.`,`${info.missing} sensors lack a valid reading in the past hour. Check reporting times.`));
      if(!rules.crop||!info.targets)lines.push(t('حدّد اسم المحصول ونطاقاته لتفعيل المؤشر.','Set a crop name and its ranges to enable the index.'));
      if(score===100)lines.push(t('كل القياسات المحددة داخل النطاق. تابع التغيّر من سجل الحساسات.','All monitored readings are in range. Follow trends in sensor history.'));
    }
    const good=(info?.samples||[]).filter(s=>s.level==='ok').length;
    return `<section class="fw-health ${reason}">
      <div class="fw-score"><div class="fw-gauge">${score==null?'—':score+'%'}</div>
      <div><h3>${t('صحة الجرين','Greenhouse health')}</h3><strong>${status(reason)}</strong>
      <small>${score==null?t('التقييم غير متاح','Score unavailable'):t(`${good} من ${info.targets} ضمن النطاق · ${info.samples.length} حساسات`,`${good} of ${info.targets} in range · ${info.samples.length} sensors`)}</small></div></div>
      <div class="fw-assist"><div class="fw-title"><h3>${window.garden.icon('spark')}${t('مساعد المزرعة','Farm assistant')}${rules.crop?' · '+esc(rules.crop):''}</h3>
      ${permitted()&&state.devices.some(d=>d.site_id===state.siteId&&d.vendor_data_class)?`<button data-garden="limits" type="button">${window.garden.icon('control')}${t('إعدادات المحصول','Crop settings')}</button>`:''}</div>
      ${lines.map(line=>`<p>${esc(line)}</p>`).join('')}
      <small>${t('المؤشر يقيس توافق المناخ مع حدودك خلال آخر ساعة.','The index compares the latest samples from the last hour with your crop limits.')}</small></div></section>`;
  }

  function notificationPanel(){
    const canPush='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
    return `<section class="fw-notify"><div><strong>${t('إشعارات هذا الجهاز','Notifications on this device')}</strong>
      <p>${!canPush?t('التنبيهات متاحة داخل المنصة. جرّب تثبيت التطبيق على الشاشة الرئيسية لتفعيل إشعارات الجهاز.','In-app alerts are active. Try installing the app on your home screen for notifications.'):
      keys?.enabled?t('مفعّلة حتى انتهاء جلسة الدخول.','Enabled until this session ends.'):t('استقبل تنبيهًا عند انقطاع الاتصال أو تأخر القياس أو تجاوز حدود المحصول.','Get alerts for outages, stale readings and crop limit breaches.')}</p></div>
      ${canPush&&keys?`<button type="button" class="secondary" data-push ${waiting?'disabled':''}>${keys.enabled?t('إيقاف الإشعارات','Disable notifications'):t('تفعيل الإشعارات','Enable notifications')}</button>`:''}</section>`;
  }
  async function toggle(){
    if(waiting||!keys)return;
    const settings=keys;
    waiting=true;
    try{
      if(!settings.enabled&&await Notification.requestPermission()!=='granted'){
        toast(t('لم يُسمح بالإشعارات. راجع أذونات المتصفح.','Notifications blocked. Check browser permissions.'));return;
      }
      const sw=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,10000))]);
      if(settings!==keys)return;
      const old=await sw.pushManager.getSubscription();
      if(settings.enabled){
        await api('/api/notifications',{method:'DELETE'});
        settings.enabled=false;
        await old?.unsubscribe();
      }else{
        const raw=settings.publicKey.replace(/-/g,'+').replace(/_/g,'/');
        const key=Uint8Array.from(atob(raw),x=>x.charCodeAt(0));
        const sub=old||await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
        if(settings!==keys)return;
        await post('/api/notifications',{subscription:sub.toJSON(),language:t('ar','en')});
        settings.enabled=true;
      }
    }catch{toast(t('تعذر تغيير الإشعارات. راجع إذن المتصفح.','Could not update notifications. Check browser permission.'))}
    finally{waiting=false;if(state.me&&state.view==='alerts')render()}
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||!state.me)return;
    if(b.hasAttribute('data-push')){void toggle();return}
    if(!owner())return;
    const {filterFarms,farmTenant,farmSite}=b.dataset;
    if(filterFarms){filter=filterFarms;repaint();return}
    if(farmTenant){
      state.tenantId=farmTenant;state.siteId=farmSite||'';$('#tenant-select').value=farmTenant;
      try{
        await loadTenant();
        if(state.tenantId!==farmTenant||!owner())return;
        state.view=farmSite?'overview':'sites';render();window.scrollTo(0,0);
      }catch{toast(t('تعذر فتح البيت. أعد المحاولة.','Unable to load this greenhouse. Try again.'))}
    }
  });
  window.addEventListener('offline',()=>{if(state.me){unavailable=true;repaint()}});
  window.addEventListener('online',()=>void update());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state.me)void update()});
  async function openRequested(force=false,notice){
    const params=new URL(location.href).searchParams;
    if(!state.me||!state.tenantId||(!force&&params.get('view')!=='alerts'))return;
    const id=force?notice:params.get('notice'),actor=state.me.id;
    if(!force)history.replaceState(null,'',location.pathname);
    try{
      const dest=/^[a-f0-9]{32}$/.test(id)?await api('/api/notifications/'+id):null;
      if(state.me?.id!==actor)return;
      if(dest&&state.tenants.some(t=>t.id===dest.tenant_id)){
        state.tenantId=dest.tenant_id;$('#tenant-select').value=state.tenantId;
        state.siteId=dest.site_id;state.view='alerts';
        await loadTenant();
        if(state.me?.id!==actor||state.tenantId!==dest.tenant_id)return;
      }else{
        state.siteId='';state.view=owner()?'admin':'alerts';render();
      }
      window.scrollTo(0,0);
    }catch{if(state.me?.id===actor)toast(t('تعذر الوصول إلى التنبيه.','This alert is unavailable.'))}
  }
  navigator.serviceWorker?.addEventListener('message',e=>{
    if(e.data?.view==='alerts'||e.data==='view-alerts')void openRequested(true,e.data.id);
  });
  return {start,clear,here,permitted,update,assessment,announce,notificationPanel,directory,openRequested};
})();
