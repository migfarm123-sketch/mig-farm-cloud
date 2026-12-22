// The customer view consumes the same permission and readiness checks as the full control page.
window.garden=(()=>{
  const en=()=>window.migFarmLanguage?.current==='en';
  const t=(ar,eng)=>en()?eng:ar;
  const esc=x=>escapeHtml(x);
  const paths={
    control:'<rect x="3" y="2" width="18" height="20" rx="2"/><path d="M7 6h10v6H7zM7 17h1m4 0h1m3 0h1"/>',
    enter:'<path d="M4 21V3h11v18H4Zm11-9h7m-3-3 3 3-3 3M8 7v10l7 4V3Z"/>',
    leave:'<path d="M9 4H4v16h5m-1-8h13m-5-5 5 5-5 5"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',up:'<path d="m6 15 6-6 6 6"/>',
    front:'<path d="M2 21h20V9L12 3 2 9v12Zm7 0v-9h6v9M5 12v3m14-3v3"/>',
    homeView:'<path d="M3 11a9 9 0 1 1 2.1 6M3 4v7h7"/>',
    share:'<path d="M12 2v13M7 7l5-5 5 5M6 10H4v11h16V10h-2"/>',
    sun:'<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    moon:'<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>',
    leaf:'<path d="M4 20C6 11 14 10 17 7M5 16C2 3 14 6 21 3c0 12-5 19-16 13Z"/>',
    trend:'<path d="M3 3v18h18M7 15l4-5 4 3 6-8"/>',
    temperature:'<path d="M9 13.5V5a3 3 0 1 1 6 0v8.5a5 5 0 1 1-6 0ZM12 9v8m6-11h2m-2 4h1"/><circle cx="12" cy="17" r="1.5"/>',
    humidity:'<path d="M12 2s-7 8-7 12a7 7 0 0 0 14 0c0-4-7-12-7-12ZM9 14a3 3 0 0 0 3 3"/>',
    soil_humidity:'<path d="M12 2S8 7 8 9a4 4 0 1 0 8 0c0-2-4-7-4-7ZM2 17q3-2 6 0t6 0 8 0M2 21q3-2 6 0t6 0 8 0"/>',
    soil_temperature:'<path d="M7 12V5a2.5 2.5 0 1 1 5 0v7a4.5 4.5 0 1 1-5 0ZM9.5 9v7M16 13h5m-4 4h4m-6 4h6"/>',
    fan:'<circle cx="12" cy="12" r="2"/><path d="M10 11C4-1 22 0 16 6l-3 4M13 10C25 4 24 22 18 16l-4-3M14 13c6 12-12 11-6 5l3-4M11 14C-1 20 0 2 6 8l4 3"/>',
    pad:'<path d="M12 2v20M3.4 7l17.2 10M3.4 17l17.2-10M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M4 13l4 1-1 4M20 11l-4-1 1-4"/>',
    shade:'<path d="M3 4h18v4H3zM5 8v12m14-12v12M6 12h12M6 16h12M6 20h12"/>',
    pump:'<circle cx="10" cy="13" r="6"/><path d="M10 7V4h10v5h-5M2 20h16M8 13h4m-2-2v4m10-3s-2 2.5-2 4a2 2 0 0 0 4 0c0-1.5-2-4-2-4Z"/>',
    power:'<path d="M12 2v10m-6-7a9 9 0 1 0 12 0"/>',
    arrow:'<path d="M9 6l6 6-6 6"/>',close:'<path d="M6 6l12 12M6 18 18 6"/>',
    refresh:'<path d="M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5M4 13a8 8 0 0 0 14 5l3-3m0 5v-5h-5"/>',
    model:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10M7 5l9 5"/>',
    expand:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
    photo:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m4 17 5-6 4 5 3-3 5 5"/><circle cx="15" cy="9" r="1.5"/>',
    rotate:'<path d="M4 14c-4-5 2-8 8-8s10 3 10 6-5 6-10 6H8m3-3-3 3 3 3"/><path d="M12 4v6"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    spark:'<path d="m10 4 2.5 7L19 13l-6.5 2L10 22l-2.5-7L1 13l6.5-2L10 4ZM19 2v6m-3-3h6"/>',
    wireless:'<path d="M3 8a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0m-9 4a4 4 0 0 1 6 0M12 20v.1"/>',
    disconnected:'<path d="M3 3l18 18M9 5q7-2 12 3M3 8l2-1m1 5 2-1m6-1 4 2m-9 4a4 4 0 0 1 6 0M12 20v.1"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18m-13 5h2m4 0h2"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>'
  };
  const icon=key=>`<svg class="g-ic g-${key}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]||navPaths[key]||paths.power}</svg>`;
  const iconButton=(key,action,label)=>`<button class="g-tool" type="button" data-garden-key="${action}" data-garden="${action}" aria-label="${label}" title="${label}">${icon(key)}</button>`;
  const dark=()=>document.documentElement.dataset.theme==='night';
  const readLocal=key=>{try{return localStorage.getItem(key)}catch{return null}};
  const storeLocal=(key,value)=>{try{localStorage.setItem(key,value);return true}catch{return false}};
  document.documentElement.dataset.theme=readLocal('mig-theme')==='night'?'night':'day';
  const sensorTypes={
    temperature:['حرارة الهواء','Air temperature'],humidity:['رطوبة الهواء','Air humidity'],
    soil_humidity:['رطوبة التربة','Soil moisture'],soil_temperature:['حرارة التربة','Soil temperature'],
    light:['شدة الإضاءة','Light intensity'],illumination:['شدة الإضاءة','Light intensity'],
    outdoor_temperature:['الحرارة الخارجية','Outdoor temperature']
  };
  const label=d=>sensorTypes[d.vendor_data_class]?t(...sensorTypes[d.vendor_data_class]):d.name;
  const type=d=>{
    if(d.vendor_data_class)return ['light','illumination'].includes(d.vendor_data_class)?'sun':sensorTypes[d.vendor_data_class]&&paths[d.vendor_data_class]?d.vendor_data_class:'leaf';
    if(/fan|مروح/i.test(d.name))return 'fan';
    if(/pump|مضخ|طلمب/i.test(d.name))return 'pump';
    if(/pad|cool|تبريد/i.test(d.name))return 'pad';
    return d.kind==='shade'||/shade|تظليل/i.test(d.name)?'shade':'power';
  };
  function getReading(d){
    const snapshot=state.liveSnapshot?.readings.find(x=>x.device_id===d.id&&x.site_id===d.site_id&&x.value!=null&&String(x.value).trim()!==''&&Number.isFinite(Number(x.value)));
    const latest=window.fieldWatch?.here()?.samples.find(x=>x.id===d.id);
    if(latest?.value!=null&&(!snapshot||Date.parse(latest.measured)>=Date.parse(snapshot.measured_at_vendor)))
      return {value:latest.value,unit:latest.unit,measured_at_vendor:latest.measured,online:latest.usable,serverFresh:latest.fresh};
    return snapshot;
  }
  const currentDevices=()=>scoped(state.devices);
  const sensors=()=>currentDevices().filter(d=>d.vendor_data_class);
  const controls=()=>currentDevices().filter(d=>!d.vendor_data_class);
  const notices=()=>scoped(state.alerts).filter(a=>!a.resolved_at&&!a.user_acknowledged_at);
  const stamp=x=>esc((x||'').replace('T',' ').slice(0,16));
  const name=()=>state.tenants.find(x=>x.id===state.tenantId)?.name||'';
  const modes=['overview','control','history','alerts','profile'];
  const freshPose=()=>window.greenhouseTour?.newPose()||{mode:'outside'};
  let photo=false,expanded=false,pose=freshPose(),dispose,installPrompt,activeDialog=null,previousFocus;
  let channelExpiry;
  let charts=new Map(),scopeVersion=0,refreshing=false;
  const profileKey=()=>['mig-limits',state.me.id||state.me.email,state.tenantId,state.siteId].join('.');
  function limits(){
    const saved=window.fieldWatch?.here()?.rules;
    if(saved&&Object.keys(saved).length)return saved;
    try{return JSON.parse(readLocal(profileKey()))||{}}catch{return {}}
  }
  function channel(d){
    const c=state.controlReadiness[d.id],report=window.fieldWatch?.here();
    if(navigator.onLine===false)return {text:t('غير مؤكد','Unverified')};
    if(report?.links?.[d.id]===false)return {text:t('غير متصل','Offline'),offline:true};
    if(!freshCheck(c)||c.online==null)return {text:t('غير معروف','Unknown')};
    if(!c.online)return {text:t('غير متصل','Offline'),offline:true};
    if(!c.vendorMatches||!c.statusAvailable||c.error||deviceStatus(d)!=='online')return {text:t('غير مؤكد','Unverified')};
    if(d.vendor_method===2&&[5,6].includes(c.statusCode)){
      const on=c.statusCode===5;
      return {on,text:on?t('يعمل','On'):t('متوقف','Off')};
    }
    if(d.vendor_method===3&&[1,2,3].includes(c.statusCode)){
      return {motion:c.statusCode,text:[null,t('اتجاه أمامي','Forward'),t('اتجاه عكسي','Reverse'),t('متوقف','Stopped')][c.statusCode]};
    }
    return {text:t('متصل','Online')};
  }
  function connection(){
    if(navigator.onLine===false)return ['unknown',t('تعذر التحقق','Check failed')];
    const report=window.fieldWatch?.here();
    if(report?.offline&&report.links&&!Object.values(report.links).includes(true))return ['offline',t('غير متصل','Offline')];
    const items=controls().filter(d=>d.vendor_mac);
    const statuses=items.map(d=>deviceStatus(d));
    if(!items.length)statuses.push(...sensors().map(d=>report?.links?.[d.id]===true?'online':deviceStatus(d)));
    if(statuses.length&&statuses.every(s=>s==='offline'))return ['offline',t('غير متصل','Offline')];
    if(statuses.length&&statuses.every(s=>s==='online'))return ['online',t('متصل','Online')];
    if(statuses.includes('online'))return ['partial',t('اتصال جزئي','Partial connection')];
    return ['unknown',monitor?.error||state.liveError?t('تعذر التحقق','Check failed'):monitor?.busy||(!monitor?.checked&&items.length)?t('جارٍ الفحص','Checking'):t('غير معروف','Unknown')];
  }
  function value(r){return r?`<bdi dir="ltr">${esc(displayReadingValue(r.value))}<small>${esc(r.unit)}</small></bdi>`:'—'}
  function spark(points,large=false){
    const ys=points.filter(p=>p.value!=null&&String(p.value).trim()!==''&&Number.isFinite(+p.value)).map(p=>+p.value);
    if(ys.length<2)return '';
    const lo=Math.min(...ys),hi=Math.max(...ys),w=large?700:104,h=large?146:36;
    const line=ys.map((y,i)=>`${(2+i*(w-4)/(ys.length-1)).toFixed(2)},${hi===lo?h/2:(h-3-(y-lo)*(h-6)/(hi-lo)).toFixed(2)}`).join(' ');
    return `<svg viewBox="0 0 ${w} ${h}" class="g-graph" aria-hidden="true" preserveAspectRatio="none"><polygon fill="currentColor" opacity=".1" points="2,${h} ${line} ${w-2},${h}"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function historyChart(){
    const p=state.historyPoints;
    if(!p?.length||!sensors().some(d=>d.id===state.historyDeviceId))return '';
    return `<figure class="g-history">${spark(p,true)}<figcaption><bdi>${stamp(p[0].timeVendor)}</bdi><bdi>${stamp(p.at(-1).timeVendor)}</bdi></figcaption></figure>`;
  }
  function plot(d,r){
    if(!r||!freshVendorReading(r))return '';
    const points=charts.get(d.id)?.points;
    return points?.length>1?`<span class="g-mini" title="${t('آخر ٢٤ ساعة','Last 24 hours')}">${spark(points)}</span>`:'';
  }
  async function loadCharts(){
    const version=scopeVersion;
    const queue=sensors().filter(d=>freshVendorReading(getReading(d))&&(!charts.has(d.id)||Date.now()-charts.get(d.id).time>300000));
    const now=Date.now(),iso=v=>new Date(v).toISOString().slice(0,19);
    const filter=new URLSearchParams({from:iso(now-86400000),to:iso(now),interval:'h'});
    for(const d of queue){
      if(version!==scopeVersion||state.view!=='overview'||document.hidden)return;
      if(charts.has(d.id)&&Date.now()-charts.get(d.id).time<300000)continue;
      charts.set(d.id,{time:now});
      try{
        const res=await api(scope('devices/'+encodeURIComponent(d.id)+'/history?'+filter));
        if(version!==scopeVersion||res.deviceId!==d.id)return;
        charts.set(d.id,{time:now,points:res.points});
        if(state.view==='overview'){
          const el=[...document.querySelectorAll('[data-spark]')].find(e=>e.dataset.spark===d.id);
          if(el)el.innerHTML=plot(d,getReading(d));
        }
      }catch{ /* A missing series never becomes a synthetic trend. */ }
    }
  }
  function sensorCard(d){
    const r=getReading(d),fresh=freshVendorReading(r);
    const status=!r?t('بلا قراءة','No reading'):fresh?t('حديثة','Recent'):t('قديمة','Outdated');
    return `<button type="button" class="g-metric tone-${type(d)}" data-sensor="${esc(d.id)}" data-garden-key="s${esc(d.id)}">
      <span class="g-metric-top"><span class="g-icon">${icon(type(d))}</span><strong>${esc(label(d))}</strong>${icon('arrow')}</span>
      <span class="g-number">${value(r)}<span data-spark="${esc(d.id)}">${plot(d,r)}</span></span>
      <span class="g-time"><span class="g-state ${fresh?'good':r?'old':''}">${status}</span><bdi dir="ltr">${stamp(r?.measured_at_vendor)}</bdi></span>
    </button>`;
  }
  function deviceRow(d){
    const s=channel(d);
    return `<button type="button" class="g-device ${s.on?'running':''}" data-detail="${esc(d.id)}" data-garden-key="d${esc(d.id)}">
      <span class="g-icon">${icon(type(d))}</span><bdi>${esc(d.name)}</bdi>
      <span class="g-state ${s.on?'good':''}">${s.text}</span>${icon('arrow')}
    </button>`;
  }
  function advice(){
    if(window.fieldWatch)return window.fieldWatch.assessment(connection()[0]);
    const rules=limits(),lines=[],stale=[],offline=connection()[0]==='offline';
    if(offline)lines.push(t('اللوحة غير متصلة. راجع اتصال الشبكة ومؤشر الطاقة قبل محاولة التحكم.','Controller offline. Check the network and power indicators before using controls.'));
    if(state.liveError)lines.push(t('تعذر تحميل القياسات. أعد التحديث.','Readings unavailable. Try refreshing.'));
    else if(state.liveSnapshot){
      for(const d of sensors()){
        const r=getReading(d);
        if(!freshVendorReading(r)){stale.push(d);continue}
        const rule=rules[d.id];
        if(!rule||connection()[0]!=='online'||r.online!==true||rule.unit!==r.unit)continue;
        const high=rule.high!=null&&+r.value>rule.high,low=rule.low!=null&&+r.value<rule.low;
        if(!high&&!low)continue;
        const note=type(d)==='soil_humidity'?t('راجع جدول الري وآخر دورة.','Review the irrigation schedule and last cycle.'):type(d)==='temperature'?t('راجع التهوية والتبريد.','Check ventilation and cooling.'):t('راجع القياس وإعدادات البيت.','Check the reading and greenhouse settings.');
        lines.push(`${label(d)} ${r.value} ${r.unit} ${high?t('أعلى من','above'):t('أقل من','below')} ${high?rule.high:rule.low} ${r.unit}. ${note}`);
      }
      if(stale.length)lines.push(t(`عدد الحساسات من غير قياس حديث ${stale.length}. انتظر تحديثها قبل اتخاذ قرار تشغيل.`,`${stale.length} sensors lack recent readings. Wait for an update before acting on them.`));
    }
    if(!lines.length){
      const bounded=sensors().some(d=>rules[d.id]?.low!=null||rules[d.id]?.high!=null);
      lines.push(!sensors().length?t('لا يوجد حساس في البيت المحدد.','No sensors in this greenhouse.'):
        !state.liveSnapshot?t('جارٍ جلب قراءات البيت…','Retrieving readings…'):
        !bounded?t('حدّد النطاقات المناسبة لمحصولك لمتابعة أي قراءات تتجاوزها.','Set ranges for your crop to flag readings outside them.'):
        connection()[0]!=='online'?t('انتظر تأكيد الاتصال لمراجعة الحدود.','Waiting for a verified connection.'):
        t('لم نرصد تجاوزًا للحدود في القياسات الحديثة المتاحة.','No configured limit exceeded in the available recent readings.'));
    }
    return `<section class="g-advice"><div class="g-aura">${icon('spark')}</div><div><h3>${t('مساعد المزرعة','Farm assistant')} ${rules.crop?' · '+esc(rules.crop):''}</h3>${lines.map(l=>`<p>${esc(l)}</p>`).join('')}</div>${sensors().length?`<button data-garden="limits" type="button">${icon('control')} ${t('إعدادات المحصول','Crop settings')}</button>`:''}</section>`;
  }
  function scene(){
    const [status,word]=connection(),site=state.sites.find(s=>s.id===state.siteId);
    const chips=sensors().slice(0,4).map((d,i)=>{
      const r=getReading(d),fresh=freshVendorReading(r);
      return `<button type="button" class="g-chip pos-${i} tone-${type(d)}" data-sensor="${esc(d.id)}" data-garden-key="p${esc(d.id)}" title="${esc(label(d))} ${stamp(r?.measured_at_vendor)}">
        ${icon(type(d))}${value(r)}${r&&!fresh?`<small>${t('قديمة','Old')}</small>`:''}</button>`;
    }).join('');
    const inside=pose.mode!=='outside';
    const action=(name,glyph,label,active=false)=>`<button type="button" data-garden="${name}" data-garden-key="${name}" ${active?'aria-current="true" ':''}class="tour-action ${active?'is-active':''}">${icon(glyph)}<span>${label}</span></button>`;
    const sections=[['fans','fan',t('المراوح','Fans')],['panel','control',t('لوحة التحكم','Panel')],['cooling','pad',t('خلايا التبريد','Cooling pad')]];
    const viewLabel=inside?sections.find(r=>r[0]===pose.mode)[2]:t('مجسم الجرين من الخارج','Greenhouse exterior');
    return `<section ${expanded?'role="dialog" aria-modal="true" ':''}class="g-scene tour ${inside?'tour-inside':''} ${expanded?'expanded':''} ${photo?'show-photo':''}" aria-label="${viewLabel}">
      <header><div><h3>${icon('sites')} <bdi>${esc(site?.name)}</bdi></h3><span class="g-status ${status}">${icon(status==='online'?'wireless':'disconnected')}${word}</span></div>
        <div class="g-scene-tools">${inside?action('exit','leave',t('خروج من الجرين','Exit tour')):`
        ${iconButton(photo?'model':'photo','photo',photo?t('عرض المجسم','3D view'):t('صورة توضيحية','Illustrative photo'))}
        ${iconButton(expanded?'close':'expand','expand',expanded?t('تصغير','Exit full view'):t('تكبير','Expand view'))}`}</div></header>
      ${photo?`<div class="g-reference"><span>${t('صورة توضيحية للبيوت المحمية','Illustrative greenhouse photo')}</span></div>`:`<div class="g-world">
      <canvas tabindex="0" data-garden-key="tour-canvas" role="img" aria-label="${viewLabel} · ${t('اسحب أو استخدم الأسهم لتغيير زاوية النظر','Drag or use arrow keys to look around')}"></canvas>
      ${inside?'':chips}</div>`}
      ${!photo&&(expanded||inside)?`<div class="tour-lens">
        ${iconButton('plus','zoom-in',t('تقريب','Zoom in'))}
        ${iconButton('minus','zoom-out',t('إبعاد','Zoom out'))}
        ${inside?iconButton('rotate','rotate',t('استدارة ربع دورة','Turn 90 degrees'))+iconButton('homeView','reset',t('إعادة الضبط','Reset view')):''}
      </div>`:''}
      ${inside?`<div class="tour-walk">${iconButton('up','forward',t('تقدم خطوة','Move forward'))}${iconButton('down','backward',t('ارجع خطوة','Move back'))}</div>`:''}
      <footer>${inside?`<div class="tour-nav" role="group" aria-label="${t('زوايا الجولة','Tour views')}">${sections.map(([key,glyph,title])=>action(key,glyph,title,key===pose.mode)).join('')}</div>
        <small>${t('اسحب للنظر حولك · ترتيب المراوح توضيحي','Drag to look around · Fan channel order is illustrative')}</small>`:photo? action('photo','model',t('رجوع للمجسم','3D view')):`
        ${action('enter','enter',t('دخول الجرين','Enter greenhouse'))}
        <div>${iconButton('front','front',t('الواجهة الأمامية','Front view'))}${iconButton('rotate','rotate',t('تدوير المجسم','Rotate model'))}${iconButton('homeView','reset',t('إعادة الضبط','Reset view'))}</div>`}
      </footer>
    </section>`;
  }
  function overview(){
    const now=new Date(),morning=now.getHours()<12;
    const greeting=morning?t('صباح الخير','Good morning'):now.getHours()<18?t('أهلًا','Good afternoon'):t('مساء الخير','Good evening');
    const when=now.toLocaleDateString(t('ar-EG','en-GB'),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    const checked=monitor?monitor.checked:state.liveCheckedAt;
    const select=state.sites.length>1?`<select id="site-filter" aria-label="${t('اختر البيت','Select greenhouse')}">${state.sites.map(s=>`<option value="${esc(s.id)}" ${s.id===state.siteId?'selected':''}>${esc(s.name)}</option>`).join('')}</select>`:'';
    const head=`<div class="g-heading"><div><h2>${greeting}${name()?t('، ',', '):''}<bdi>${esc(name())}</bdi>${icon(now.getHours()<18?'sun':'moon')}</h2>
      <small>${icon('calendar')} ${when}</small></div>
      <div>${select}<button type="button" data-garden="refresh" data-garden-key="refresh" ${refreshing?'disabled':''}>${icon('refresh')}${refreshing?t('جارٍ التحديث','Refreshing'):t('تحديث','Refresh')}</button></div></div>`;
    if(!state.siteId)return `<div class="garden">${head}<p class="g-empty">${t('لا يوجد بيت محدد','No greenhouse selected')}</p></div>`;
    const list=controls().sort((a,b)=>type(a)===type(b)?a.name.localeCompare(b.name,undefined,{numeric:true}):['fan','pump','pad','shade','power'].indexOf(type(a))-['fan','pump','pad','shade','power'].indexOf(type(b)));
    return `<div class="garden">
      ${head}
      ${advice()}
      <div class="g-layout">${scene()}
        <section class="g-quick"><div class="g-row"><h3>${t('التحكم السريع','Quick controls')}</h3><button type="button" data-view="control">${t('كل الأجهزة','All devices')}${icon('arrow')}</button></div>
          <div class="g-devices">${list.map(deviceRow).join('')||`<p class="g-empty">${t('لا توجد أجهزة تحكم','No controls assigned')}</p>`}</div>
          <div class="g-checked">${icon('history')} ${checked?t('آخر فحص','Last check')+' '+new Date(checked).toLocaleTimeString(t('ar-EG','en-GB')):t('بانتظار التحديث','Waiting for update')} ${monitor?`<span>${t('كل ٣٠ ثانية','Every 30 s')}</span>`:''}</div>
        </section>
      </div>
      <div class="g-row g-section"><h3>${t('قراءات الحساسات','Sensor readings')}</h3><button type="button" data-view="monitoring">${t('تفاصيل القراءات','View readings')}${icon('arrow')}</button></div>
      <section class="g-metrics">${sensors().map(sensorCard).join('')||`<p>${t('لا توجد حساسات مخصصة','No sensors assigned')}</p>`}</section>
      ${notices().length?`<button type="button" class="g-unread" data-view="alerts">${icon('alerts')} ${t('تنبيهات غير مقروءة','Unread alerts')} (${notices().length}) ${icon('arrow')}</button>`:''}
    </div>`;
  }
  function dialogContent(which,id){
    const d=currentDevices().find(x=>x.id===id);
    let title='',body='';
    if(which==='limits'){
      const rules=limits();
      title=t('إعدادات المحصول','Crop settings');
      body=`<form id="g-rules"><p>${t('الإعدادات مشتركة لهذا البيت. اترك الحد فارغًا لإلغائه. لا تُرسل أي أوامر تلقائية.','Shared for this greenhouse. Leave limits blank to clear them. No automatic commands.')}</p>
        <label>${t('اسم المحصول','Crop name')}<input name="crop" maxlength="60" value="${esc(rules.crop)}"></label>
        ${sensors().map(d=>`<fieldset><legend>${esc(label(d))} ${esc(d.vendor_unit)}</legend><div>${['low','high'].map((k,i)=>`<label>${i?t('أقصى قيمة','Maximum'):t('أقل قيمة','Minimum')}<input name="${k}-${esc(d.id)}" type="number" step="any" value="${esc(rules[d.id]?.[k])}"></label>`).join('')}</div></fieldset>`).join('')}
        <p role="alert"></p><button class="primary">${t('حفظ الإعدادات','Save settings')}</button></form>`;
    }else if(d?.vendor_data_class){
      const r=getReading(d),points=charts.get(d.id)?.points||[];
      title=esc(label(d));
      body=`<p><bdi>${esc(siteName(d.site_id))} · ${esc(d.name)}</bdi></p>
      <strong class="g-number">${value(r)}</strong><p>${r?(freshVendorReading(r)?t('قياس حديث','Recent reading'):t('قياس قديم','Old reading')):t('لا توجد قراءة','No reading')} <bdi>${stamp(r?.measured_at_vendor)}</bdi></p>
      ${points.length>1&&freshVendorReading(r)?`<p>${t('آخر ٢٤ ساعة','Last 24 hours')}</p>${spark(points,true)}`:''}
      <button type="button" class="primary" data-garden="history">${t('تحليل سجل الحساس','Explore sensor history')}</button>`;
    }else if(d){
      const s=channel(d),last=state.commands.find(c=>c.device_id===id);
      const actions=d.capabilities.filter(a=>['open','close','collapse','stop','expand'].includes(a));
      title=`<bdi>${esc(d.name)}</bdi>`;
      body=`<p>${esc(siteName(d.site_id))} · ${s.text}</p><p>${controlGuidance(d)}</p>
        <div class="command-actions">${actions.map(a=>`<button type="button" class="command-button ${a}" data-quick-command="${a}" ${canSend(d,a)?'':'disabled'}>${a==='open'?t('تشغيل','Turn on'):a==='close'?t('إيقاف','Turn off'):commandLabel(a)}</button>`).join('')}</div>
        ${last?`<p>${t('آخر طلب','Last request')} · ${commandLabel(last.action)} · ${date(last.created_at)}</p><p>${commandOutcome(last)}</p>`:''}
        <button class="secondary" type="button" data-garden="full">${t('تفاصيل التحكم والسجل','Controls and log')}</button>`;
    }
    return `<header><h3 id="g-dialog-title">${title}</h3>${iconButton('close','dismiss',t('إغلاق','Close'))}</header>${body}`;
  }
  function dismiss(){
    if(!activeDialog)return;
    const {el}=activeDialog;
    activeDialog=null;
    el.close();el.remove();
    if(previousFocus)restoreFocus(previousFocus);
    previousFocus=null;
  }
  function openDialog(which,id,button){
    dismiss();
    previousFocus=button?.dataset.gardenKey;
    const el=document.createElement('dialog');
    activeDialog={el,which,id};el.className='g-dialog';el.setAttribute('aria-labelledby','g-dialog-title');
    el.innerHTML=dialogContent(which,id);
    el.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
    document.body.append(el);el.showModal();
    el.addEventListener('submit',async e=>{
      e.stopPropagation();e.preventDefault();
      const data=new FormData(e.target),rules={crop:String(data.get('crop')||'').trim()};
      const error=el.querySelector('[role="alert"]');
      for(const d of sensors()){
        const bound=k=>{const s=data.get(k+'-'+d.id);return s===''||s==null?null:Number(s)};
        const low=bound('low'),high=bound('high');
        if(low!=null&&high!=null&&low>=high){error.textContent=t('الحد الأدنى لازم يكون أصغر من الحد الأقصى.','Minimum must be less than maximum.');return}
        rules[d.id]={low,high,unit:d.vendor_unit||''};
      }
      if(!window.fieldWatch?.permitted()||activeDialog?.el!==el)return;
      const save=el.querySelector('.primary'),version=scopeVersion;
      if(save.disabled)return;
      save.disabled=true;
      try{
        const limits=sensors().map(d=>({id:d.id,...rules[d.id]}));
        await api(scope(`sites/${state.siteId}/crop`),{method:'PUT',body:JSON.stringify({crop:rules.crop,limits})});
        if(version!==scopeVersion)return;
        if(activeDialog?.el===el)dismiss();
        toast(t('تم حفظ إعدادات المحصول لهذا البيت.','Crop settings saved for this greenhouse.'));
        await window.fieldWatch.update();
      }catch(err){save.disabled=false;error.textContent=err.message==='INVALID_LIMITS'?t('راجع الحدود ونسب الرطوبة من ٠ إلى ١٠٠.','Check the limits and use 0–100 for humidity.'):t('تعذر الحفظ. راجع صلاحياتك والاتصال.','Could not save. Check permissions and connection.')}

    });
  }
  function restoreFocus(key){
    [...document.querySelectorAll('[data-garden-key]')].find(b=>b.dataset.gardenKey===key)?.focus({preventScroll:true});
  }
  function reset(){
    scopeVersion++;charts.clear();photo=false;expanded=false;pose=freshPose();refreshing=false;
    clearTimeout(channelExpiry);dispose?.();dispose=null;dismiss();
    document.body.classList.remove('g-expanded');
  }
  function clear(){
    reset();$('#garden-tools').innerHTML='';$('#garden-dock').hidden=true;
    $('#app-screen').classList.remove('customer');
  }
  // Safari on iOS uses the system Share menu rather than beforeinstallprompt.
  const appleTablet=/iPad/.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1);
  const appleDevice=appleTablet||/iPhone|iPod/.test(navigator.userAgent);
  const showAppleInstall=()=>appleDevice&&!navigator.standalone&&!window.matchMedia?.('(display-mode: standalone)').matches;
  function installLabel(){
    return appleTablet?t('تثبيت التطبيق على الآيباد','Install on iPad'):t('تثبيت التطبيق على الآيفون','Install on iPhone');
  }
  function appleInstallButton(root){
    if(!appleDevice||!root)return;
    let button=root.querySelector('[data-apple-install]');
    if(!showAppleInstall()){button?.remove();return}
    if(!button){
      button=document.createElement('button');
      button.type='button';button.dataset.appleInstall='';
      button.setAttribute('aria-haspopup','dialog');
      button.addEventListener('click',appleInstallGuide);
      if(root.id==='content')root.prepend(button);else root.append(button);
    }
    button.innerHTML=icon('share')+'<span>'+installLabel()+'</span>';
  }
  function appleInstallGuide(){
    if(!showAppleInstall()||document.getElementById('apple-guide'))return;
    const guide=document.createElement('dialog');
    guide.id='apple-guide';guide.className='g-dialog';
    guide.setAttribute('aria-labelledby','apple-title');
    guide.innerHTML=`<header><h2 id="apple-title">${installLabel()}</h2>
      <button type="button" class="g-tool" aria-label="${t('إغلاق','Close')}">${icon('close')}</button></header>
      <ol>
        <li>${t('افتح رابط المنصة في سفاري. لو فاتحه من واتساب أو تطبيق تاني، انسخ الرابط وافتحه في سفاري.','Open the site in Safari. If you’re in WhatsApp or another app, copy the link and paste it into Safari.')}</li>
        <li>${t('اضغط على','Tap')} <strong>${icon('share')} ${t('مشاركة','Share')}</strong> ${t('في شريط سفاري أو من قائمة الصفحة.','in the Safari toolbar or page menu.')}</li>
        <li>${t('انزل في القائمة واختار','Scroll down and choose')} <strong>${t('إضافة إلى الشاشة الرئيسية','Add to Home Screen')}</strong>.</li>
        <li>${t('فعّل «فتح كتطبيق ويب» لو ظهر، واضغط «إضافة».','Turn on “Open as Web App” if shown, then tap “Add”.')}</li>
      </ol>
      <p>${t('الاختيار مش ظاهر؟ من آخر قائمة المشاركة افتح «تعديل الإجراءات»، واضغط + جنب «إضافة إلى الشاشة الرئيسية».','Option missing? At the bottom of the Share menu, tap “Edit Actions” and select + next to “Add to Home Screen”.')}</p>
      <button class="primary" type="button" data-copy-home>${t('نسخ رابط المنصة','Copy site link')}</button>
      <div role="status"></div>`;
    const close=()=>{if(guide.open)guide.close();guide.remove()};
    guide.querySelector('.g-tool').addEventListener('click',close);
    guide.addEventListener('close',()=>guide.remove());
    guide.querySelector('[data-copy-home]').addEventListener('click',async()=>{
      const home=location.origin+'/',result=guide.querySelector('[role=status]');
      try{
        await navigator.clipboard.writeText(home);
        result.textContent=t('تم النسخ. الصق الرابط في سفاري.','Copied. Paste the link into Safari.');
      }catch{
        result.textContent=t('اضغط مطولًا لنسخ الرابط','Press and hold to copy the link');
        const link=document.createElement('bdi');link.dir='ltr';link.textContent=home;result.append(link);
      }
    });
    document.body.append(guide);
    if(typeof guide.showModal==='function')guide.showModal();else guide.setAttribute('open','');
  }
  const syncAppleInstall=()=>{
    if(appleDevice)appleInstallButton(document.querySelector('.login-brand'));
  };
  window.addEventListener('DOMContentLoaded',syncAppleInstall);
  window.addEventListener('migfarm:languagechange',syncAppleInstall);
  window.addEventListener('pageshow',syncAppleInstall);
  function sync(focusKey){
    const customer=!owner();
    if(appleDevice&&['overview','admin','profile'].includes(state.view))appleInstallButton($('#content'));
    $('#app-screen').classList.toggle('customer',customer);
    const holder=$('#garden-tools'),dock=$('#garden-dock');
    holder.innerHTML=iconButton(dark()?'sun':'moon','theme',dark()?t('الوضع النهاري','Light theme'):t('الوضع الليلي','Dark theme'))+
      (!appleDevice&&installPrompt?iconButton('download','install',t('تثبيت التطبيق','Install app')):'')+
      `<button type="button" data-view="alerts" class="g-tool g-bell" aria-label="${t('التنبيهات','Alerts')}">${icon('alerts')}${notices().length?`<b>${notices().length}</b>`:''}</button>`;
    dock.hidden=false;
    if(!customer){
      const tabs=['admin','overview','users','alerts'];
      const names=[t('المزارع','Farms'),t('البيت','House'),t('الحسابات','Users'),t('التنبيهات','Alerts')];
      dock.innerHTML=tabs.map((v,i)=>'<button type="button" data-view="'+v+'" '+(state.view===v?'aria-current="page"':'')+'>'+icon(v)+names[i]+'</button>').join('');
    }
    if(customer){
      const labels=[t('الرئيسية','Home'),t('التحكم','Controls'),t('التحليلات','Analytics'),t('التنبيهات','Alerts'),t('حسابي','Account')];
      dock.innerHTML=modes.map((m,i)=>`<button type="button" data-view="${m}" ${state.view===m||m==='history'&&state.view==='monitoring'?'aria-current="page"':''}>${icon(m==='history'?'trend':m)}${labels[i]}</button>`).join('');
      if(state.view==='profile'){
        const identity=$('.g-identity')||document.createElement('p');identity.className='g-identity';identity.textContent=state.me.email;
        $('#content').prepend(identity);
      }
    }
    clearTimeout(channelExpiry);dispose?.();dispose=null;
    if(state.view!=='overview'){expanded=false;pose=freshPose();dismiss()}
    document.body.classList.toggle('g-expanded',expanded);
    if(state.view==='overview'){
      if(activeDialog&&activeDialog.which!=='limits'){
        const {el,which,id}=activeDialog,action=document.activeElement?.dataset?.quickCommand;
        if(!currentDevices().some(d=>d.id===id))dismiss();
        else{
          el.innerHTML=dialogContent(which,id);
          const target=[...el.querySelectorAll('[data-quick-command]')].find(b=>b.dataset.quickCommand===action&&!b.disabled);
          (target||el.querySelector('button'))?.focus({preventScroll:true});
        }
      }
      const deadlines=controls().map(d=>state.controlReadiness[d.id]).filter(freshCheck).map(c=>c.receivedAt+MAX_CHECK_AGE);
      if(deadlines.length)channelExpiry=setTimeout(()=>{if(state.me&&state.view==='overview')render()},Math.max(0,Math.min(...deadlines)-Date.now()+5));
      const world=$('.g-world');
      if(world&&window.mountGreenhouse){
        const devices=controls().map(d=>({id:d.id,name:d.name,type:type(d),...channel(d),
          validUntil:(state.controlReadiness[d.id]?.receivedAt||0)+MAX_CHECK_AGE}));
        dispose=window.mountGreenhouse(world,{pose,devices});
      }
      void loadCharts();
    }
    if(!activeDialog){
      if(focusKey)restoreFocus(focusKey);
      if(expanded&&!document.activeElement?.closest('.tour'))restoreFocus(pose.mode==='outside'?'expand':'exit');
      if(!expanded&&focusKey==='exit')restoreFocus('enter');
    }
  }
  document.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(!button||!state.me)return;
    const {detail,sensor,garden:action,quickCommand}=button.dataset;
    if(action==='theme'){
      const theme=dark()?'day':'night';storeLocal('mig-theme',theme);document.documentElement.dataset.theme=theme;
      if(state.view==='overview')render();else sync();
      return;
    }
    if(action==='install'&&installPrompt){
      const prompt=installPrompt;installPrompt=null;
      await prompt.prompt();if(state.me)sync();return;
    }
    if(state.view!=='overview')return;
    if(detail||sensor){openDialog(detail?'device':'sensor',detail||sensor,button);return}
    if(action==='dismiss'){dismiss();return}
    if(action==='limits'){openDialog('limits',null,button);return}
    if(activeDialog){
      const d=currentDevices().find(d=>d.id===activeDialog.id);
      if(!d)return;
      if(action==='full'){
        state.controlMode=supportsControlMode(d,'shade')?'shade':supportsControlMode(d,'percentage')?'percentage':'switch';
        state.selectedDeviceIds.clear();dismiss();state.view='control';render();window.scrollTo(0,0);
      }else if(action==='history'){
        state.historyPoints=null;state.historyError='';state.historyDeviceId=d.id;dismiss();state.view='history';render();window.scrollTo(0,0);
      }else if(quickCommand&&canSend(d,quickCommand)){
        dismiss();await sendDeviceCommands([d],quickCommand);
      }
      return;
    }
    if(action==='refresh'&&!refreshing){
      const version=scopeVersion;
      refreshing=true;render();
      await Promise.all([refreshVendorReadings(),refreshAlertState(),pollControls(monitor),window.fieldWatch?.update()]);
      if(version===scopeVersion&&state.me){refreshing=false;render()}
      return;
    }
    if(action==='photo')photo=!photo;
    else if(action==='expand')expanded=!expanded;
    else if(['enter','exit','rotate','reset','front','fans','panel','cooling','zoom-in','zoom-out','forward','backward'].includes(action)){
      if(!window.greenhouseTour)return;
      if(action==='enter')expanded=true;
      if(action==='exit')expanded=false;
      window.greenhouseTour.navigate(pose,action);
    }
    else return;
    render();
  });
  document.addEventListener('keydown',e=>{
    if(!expanded||activeDialog)return;
    if(e.key==='Escape'){
      const inside=pose.mode!=='outside';
      expanded=false;if(inside)pose=freshPose();render();restoreFocus(inside?'enter':'expand');
    }
    if(e.key==='Tab'){
      const choices=[...document.querySelectorAll('.tour.expanded :is(button,canvas)')];
      const i=choices.indexOf(document.activeElement),last=choices.length-1;
      if(i<0||i===(e.shiftKey?0:last)){
        e.preventDefault();choices[e.shiftKey?last:0]?.focus({preventScroll:true});
      }
    }
  });
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(window.migFarmLanguage&&state.me)sync()});
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/farm-worker.js').catch(()=>{});
  return {overview,sync,clear,reset,historyChart,channel,advice,icon,label};
})();
