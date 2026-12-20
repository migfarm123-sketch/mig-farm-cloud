const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const labels={admin:'لوحة إدارة MIG Farm',overview:'لوحة العميل',sites:'المزارع والبيوت',monitoring:'القراءات',control:'التحكم',alerts:'التنبيهات',history:'السجل',users:'المستخدمون',equipment:'الأجهزة الخارجية',media:'الكاميرات والنمو',integration:'الربط والتشخيص',profile:'حسابي'};
const roleLabels={owner:'وصول كامل للعميل',engineer:'فني',worker:'عميل',viewer:'مشاهد',support:'دعم MIG'};
const navPaths={
  admin:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  overview:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/>',
  sites:'<path d="M3 21V7l9-4 9 4v14"/><path d="M9 21v-7h6v7M7 10h.01M17 10h.01"/>',
  monitoring:'<path d="M3 17h4l3-8 4 11 3-7h4"/><path d="M3 4h18v16H3"/>',
  control:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  alerts:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/>',
  equipment:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h4M7 13h2M15 9h2M15 13h2"/>',
  media:'<rect x="3" y="5" width="15" height="14" rx="2"/><path d="m18 9 3-2v10l-3-2"/><circle cx="10.5" cy="12" r="2.5"/>',
  integration:'<path d="M8 4H5a2 2 0 0 0-2 2v4m13-6h3a2 2 0 0 1 2 2v4M3 14v4a2 2 0 0 0 2 2h3m13-6v4a2 2 0 0 1-2 2h-3"/><path d="M8 12h8M12 8v8"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
};
const navIcon=key=>`<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${navPaths[key]||navPaths.overview}</svg>`;
const state={me:null,tenants:[],adminCustomers:[],vendorDevices:null,live:null,liveSnapshot:null,liveCheckedAt:null,liveError:'',diagnosis:null,diagnosisError:'',diagnosisLoading:false,historyDeviceId:'',historyFrom:'',historyTo:'',historyInterval:'d',historyPoints:null,historyUnit:'',historyError:'',historyLoading:false,tenantId:null,view:'overview',siteId:'',controlMode:'switch',controlStatuses:{},controlReadiness:{},controlLogs:{},selectedDeviceIds:new Set(),openingDegree:100,farms:[],sites:[],devices:[],readings:[],alerts:[],commands:[],audit:[],users:[]};
let toastTimer;
function toast(message){const node=$('#toast');node.textContent=message;node.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.hidden=true,5000)}
async function api(path,options={}){
  const response=await fetch(path,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...options.headers}});
  let result;try{result=await response.json()}catch{result={error:'INVALID_RESPONSE'}}
  if(!response.ok||result?.error==='INVALID_RESPONSE')throw new Error(result?.error||`HTTP_${response.status}`);
  return result;
}
const scope=path=>`/api/tenants/${state.tenantId}/${path}`;
const post=(path,body,headers={})=>api(path,{method:'POST',headers,body:JSON.stringify(body)});
const page=(title,description,body)=>`<div class="page-head"><span class="eyebrow">MIG FARM CLOUD</span><h2>${title}</h2><p>${description}</p></div>${body}`;
const panel=(title,content)=>`<section class="panel"><h3>${title}</h3>${content}</section>`;
const table=(heads,rows)=>`<div class="table-scroll"><table class="data-table"><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td class="empty" colspan="${heads.length}">لا توجد بيانات متاحة بعد.</td></tr>`}</tbody></table></div>`;
const badge=value=>`<span class="badge ${escapeHtml(value)}">${escapeHtml(({online:'متصل',offline:'غير متصل',unknown:'غير معروف',confirmed:'تأكد التنفيذ',sent:'أُرسل',submitting:'جارٍ الإرسال',failed:'فشل',unconfirmed:'غير مؤكد',expired:'انتهت المهلة'})[value]||value)}</span>`;
const date=value=>value?new Date(value).toLocaleString(window.migFarmLanguage?.current==='en'?'en-GB':'ar-EG'):'—';
const displayReadingValue=value=>Number.isFinite(Number(value))?Number(value).toLocaleString('en-US',{maximumFractionDigits:2,useGrouping:false}):String(value??'—');
const myRole=()=>state.tenants.find(t=>t.id===state.tenantId)?.role;
const owner=()=>state.me?.platformOwner===true;
const siteName=id=>state.sites.find(s=>s.id===id)?.name||'بيت غير متاح';
const deviceName=id=>state.devices.find(d=>d.id===id)?.name||'جهاز غير متاح';
const scoped=items=>state.siteId?items.filter(x=>x.site_id===state.siteId):items;
const watchesControls=()=>state.view==='control'||(state.view==='overview'&&Boolean(window.garden));
const deviceStatus=device=>{
  if(!device.vendor_mac)return device.connection_status;
  if(watchesControls()&&!device.vendor_data_class){
    const check=state.controlReadiness[device.id];
    if(!freshCheck(check))return 'unknown';
    if(check.online!==true)return check.online===false?'offline':'unknown';
    if(state.controlStatuses[device.id]?.connection?.online===false)return 'offline';
    return 'online';
  }
  if(state.liveError)return 'unknown';
  const connection=state.liveSnapshot?.connections.find(item=>item.mac===device.vendor_mac);
  return connection?.online===true?'online':connection?.online===false?'offline':'unknown';
};
function showLogin(){window.fieldWatch?.clear();$('#customer-password')?.close?.();tenantGeneration++;refreshGeneration++;window.garden?.clear();stopMonitor();resetApiReport();state.me=null;state.tenantId=null;state.siteId='';state.view='overview';state.controlMode='switch';state.controlStatuses={};state.controlReadiness={};state.controlLogs={};state.selectedDeviceIds.clear();state.tenants=[];state.adminCustomers=[];state.vendorDevices=null;state.live=null;state.liveSnapshot=null;state.liveCheckedAt=null;state.liveError='';state.diagnosis=null;state.diagnosisError='';state.historyPoints=null;state.historyDeviceId='';state.historyError='';state.farms=[];state.sites=[];state.devices=[];state.readings=[];state.alerts=[];state.commands=[];state.audit=[];state.users=[];$('#content').innerHTML='';$('#nav').innerHTML='';$('#login-screen').hidden=false;$('#app-screen').hidden=true}
function showApp(){ $('#login-screen').hidden=true;$('#app-screen').hidden=false;$('#user-email').textContent=state.me.email;}
async function boot(){
  try{state.me=await api('/api/me');state.view=owner()?'admin':'overview';showApp();await loadTenants();window.fieldWatch?.openRequested()}catch{showLogin()}
}
async function loadTenants(){
  const result=await api('/api/tenants');state.tenants=result.tenants;
  if(owner())state.adminCustomers=(await api('/api/admin/customers')).customers;
  if(!state.tenants.some(t=>t.id===state.tenantId))state.tenantId=state.tenants[0]?.id||null;
  $('#tenant-select').innerHTML=state.tenants.map(t=>`<option value="${t.id}">${escapeHtml(t.name)} · MIG Farm</option>`).join('');
  $('#tenant-select').value=state.tenantId||'';
  $('#tenant-select').hidden=!owner()||state.tenants.length===0;
  if(state.tenantId)await loadTenant();else if(owner())render();else {$('#nav').innerHTML='';$('#content').innerHTML=page('لا توجد أجهزة مخصصة لك','تواصل مع إدارة MIG Farm لإضافة جهازك إلى حسابك.','')}
}
let tenantGeneration=0,refreshGeneration=0;
async function loadTenant(){
  window.fieldWatch?.clear();
  window.garden?.reset();
  const generation=++tenantGeneration,tenantId=state.tenantId;
  const current=()=>state.tenantId===tenantId&&tenantGeneration===generation;
  resetApiReport();refreshGeneration++;
  state.live=null;
  state.liveSnapshot=null;state.liveCheckedAt=null;state.liveError='';
  state.controlStatuses={};
  state.controlReadiness={};
  state.controlLogs={};
  state.diagnosis=null;state.diagnosisError='';
  state.historyPoints=null;state.historyDeviceId='';state.historyError='';
  const paths=['farms','sites','devices','readings','alerts','commands'];
  if(owner())paths.push('audit','users');
  for(const key of ['farms','sites','devices','readings','alerts','commands','audit','users'])state[key]=[];
  render();
  const results=await Promise.all(paths.map(path=>api(scope(path))));
  if(!current())return;
  for(let i=0;i<paths.length;i++)state[paths[i]]=results[i][paths[i]==='audit'?'events':paths[i]];
  if(!state.sites.some(s=>s.id===state.siteId))state.siteId='';
  state.selectedDeviceIds=new Set([...state.selectedDeviceIds].filter(id=>state.devices.some(d=>d.id===id)));
  render();
  window.fieldWatch?.start();
  if(state.devices.some(device=>device.vendor_mac)) void refreshVendorReadings();
}
async function refreshVendorReadings(){
  const tenantId=state.tenantId,generation=++refreshGeneration;
  try {
    const snapshot=await api(`/api/tenants/${tenantId}/live`);
    if(state.tenantId!==tenantId||generation!==refreshGeneration)return;
    state.liveSnapshot=snapshot;state.liveCheckedAt=new Date().toISOString();state.liveError='';render();
  } catch(error) {
    if(state.tenantId!==tenantId||generation!==refreshGeneration)return;
    state.liveSnapshot=null;state.liveError=error.message;render();
  }
}
async function refreshAlertState(){
  if(!state.me||!state.tenantId)return;
  const tenantId=state.tenantId;
  try{
    const [alerts,customers]=await Promise.all([api(`/api/tenants/${tenantId}/alerts`),owner()?api('/api/admin/customers'):Promise.resolve(null)]);
    if(state.tenantId!==tenantId)return;
    state.alerts=alerts.alerts;
    if(customers)state.adminCustomers=customers.customers;
    render();
  }catch(error){console.warn('Alert refresh failed:',error.message)}
}
let auditGeneration=0;
async function inspectVendorApis(){
  if(!owner()||!state.tenantId||state.checkingApis)return;
  const tenantId=state.tenantId,siteId=state.siteId,sequence=++auditGeneration;
  const current=()=>sequence===auditGeneration&&owner()&&tenantId===state.tenantId&&siteId===state.siteId;
  const devices=scoped(state.devices).filter(d=>d.vendor_mac&&!d.vendor_data_class);
  state.checkingApis=true;state.apiReport=null;render();
  const controls=[];
  const check=path=>api(path).catch(error=>({error:error.message}));
  try{
    const equipment=await check('/api/admin/vendor/equipment-check');
    for(const device of devices){
      if(!current())return;
      const root=`/api/tenants/${tenantId}/devices/${device.id}/`;
      const [ready,log]=await Promise.all([check(root+'command-readiness'),check(root+'control-log')]);
      if(!current())return;
      controls.push({name:device.name,site:siteName(device.site_id),ready,log});
      rememberChannel(device,ready);
      state.controlLogs[device.id]=log;
    }
    if(current())state.apiReport={equipment,controls,checkedAt:new Date().toISOString()};
  }finally{
    if(sequence===auditGeneration){state.checkingApis=false;if(owner())render()}
  }
}
function apiCheckPanel(){
  const report=state.apiReport;
  const toolbar=`<div class="toolbar"><button type="button" id="check-apis" class="secondary" ${state.checkingApis?'disabled':''}>${state.checkingApis?'جارٍ فحص الربط…':'فحص قنوات التحكم والمعدات'}</button></div>
    <p class="details">فحص للقراءة فقط يقارن كل قناة بقائمة المورد ويقرأ حالتها وسجلها. لا يرسل أي أمر.</p>`;
  if(!report)return panel('جاهزية الربط',toolbar);
  const yesNo=v=>v===true?'نعم':v===false?'لا':'—';
  const controls=report.controls.map(({site,name,ready:r,log})=>`<tr>
    <td>${escapeHtml(site)}</td><td>${escapeHtml(name)}</td>
    <td>${yesNo(r.vendorMatches)}</td><td>${yesNo(r.online)}</td>
    <td>${escapeHtml(r.error??r.statusCode??'—')}</td><td>${yesNo(r.commandEnabled)}</td>
    <td>${escapeHtml(log.error??log.items?.length??'—')}</td>
    <td><span class="badge ${r.ready?'online':'unknown'}">${r.ready?'جاهز للإرسال':'غير جاهز'}</span></td></tr>`);
  const states={ok:'استجاب',error:'فشل',no_device:'لا يوجد جهاز مطابق',unavailable:'تعذر تحديد الجهاز'};
  const equipment=(report.equipment.checks||[]).map(item=>`<tr>
    <td dir="ltr">${escapeHtml(item.path)}</td><td>${states[item.state]}</td>
    <td>${escapeHtml(item.code??item.count??'—')}</td></tr>`);
  return panel('جاهزية الربط',toolbar+`<p class="details"><span>وقت الفحص</span> · ${date(report.checkedAt)}</p>
    ${table(['البيت','الجهاز','تطابق القناة','متصل','كود الحالة','سماح الخادم','صفوف سجل المورد','جاهزية الإرسال'],controls)}
    <h4>المعدات الخارجية في حساب المورد</h4>
    <p class="details">فحص القوائم لكل الحساب. تُفحص سجلات وصور عينة من أول جهاز متاح من كل نوع، وتظهر الأعداد فقط.</p>
    ${report.equipment.error?`<div class="notice warn">${escapeHtml(report.equipment.error)}</div>`:table(['API','الحالة','عدد النتائج أو الخطأ'],equipment)}`);
}
function resetApiReport(){auditGeneration++;state.checkingApis=false;state.apiReport=null}
async function diagnoseVendor(){
  if(!owner()||!state.tenantId)return;
  const tenantId=state.tenantId,siteId=state.siteId;
  const sensors=scoped(state.devices).filter(device=>device.vendor_mac&&device.vendor_data_class);
  if(!sensors.length)return;
  state.diagnosisLoading=true;state.diagnosis=null;state.diagnosisError='';render();
  try{
    const snapshot=await api(`/api/tenants/${tenantId}/live${siteId?`?siteId=${encodeURIComponent(siteId)}`:''}`);
    const end=new Date(),start=new Date(end.getTime()-7*24*60*60*1000);
    const query=new URLSearchParams({from:start.toISOString().slice(0,19),to:end.toISOString().slice(0,19),interval:'d'});
    const preciseStart=new Date(end.getTime()-12*60*60*1000);
    const preciseQuery=new URLSearchParams({from:preciseStart.toISOString().slice(0,19),to:end.toISOString().slice(0,19),interval:'h',precision:'1'});
    const sourceQuery=new URLSearchParams({tenantId,...(siteId?{siteId}:{})});
    const [histories,sourceResult]=await Promise.all([Promise.all(sensors.map(async device=>{
      const path=`/api/tenants/${tenantId}/devices/${device.id}/history?`;
      const [daily,precise]=await Promise.allSettled([api(path+query),api(path+preciseQuery)]);
      return {recentCount:daily.status==='fulfilled'?daily.value.points.length:null,
        historyError:daily.status==='rejected'?daily.reason.message:'',
        preciseCount:precise.status==='fulfilled'?precise.value.points.length:null,
        preciseError:precise.status==='rejected'?precise.reason.message:''};
    })),Promise.allSettled([api(`/api/admin/vendor/telemetry?${sourceQuery}`)])]);
    if(state.tenantId!==tenantId||state.siteId!==siteId)return;
    if(!siteId){state.liveSnapshot=snapshot;state.liveCheckedAt=new Date().toISOString();state.liveError=''}
    state.diagnosis={checkedAt:new Date().toISOString(),source:sourceResult[0].status==='fulfilled'?sourceResult[0].value:null,
      sourceError:sourceResult[0].status==='rejected'?sourceResult[0].reason.message:'',rows:sensors.map((device,index)=>{
      const reading=snapshot.readings.find(item=>item.device_id===device.id);
      const connection=snapshot.connections.find(item=>item.mac===device.vendor_mac);
      const measuredAt=reading?.measured_at_vendor||null;
      return {siteName:siteName(device.site_id),name:device.name,mac:device.vendor_mac,
        online:connection?.online??null,onlineTime:connection?.onlineTimeVendor||null,measuredAt,
        isStale:Boolean(measuredAt)&&staleVendorReading(reading),...histories[index]};
    })};
  }catch(error){if(state.tenantId===tenantId&&state.siteId===siteId)state.diagnosisError=`تعذر إكمال الفحص: ${error.message}`}
  finally{state.diagnosisLoading=false;render()}
}
function nav(){
  const groups=owner()?[
    ['الإدارة',['admin','sites','users','integration']],
    ['المتابعة',['overview','monitoring','alerts','history']],
    ['التشغيل',['control','equipment','media']],
    ['الحساب',['profile']]
  ]:[
    ['المتابعة',['overview','monitoring','alerts','history']],
    ['التشغيل',['control']],
    ['الحساب',['profile']]
  ];
  $('#nav').innerHTML=groups.map(([title,views])=>`<div class="nav-group"><p class="nav-group-title">${title}</p>${views.map(key=>`<button type="button" data-view="${key}" class="${state.view===key?'active':''}" ${state.view===key?'aria-current="page"':''}>${navIcon(key)}<span>${labels[key]}</span></button>`).join('')}</div>`).join('');
}
function setMobileMenu(open){
  $('.sidebar').classList.toggle('mobile-open',open);
  const toggle=$('#mobile-menu-toggle');
  toggle.setAttribute('aria-expanded',String(open));
  const label=open?'أغلق القائمة':'افتح القائمة';
  toggle.setAttribute('aria-label',window.migFarmLanguage?.current==='en'?window.migFarmLanguage.translate(label):label);
  toggle.querySelector('span').textContent=open?'إغلاق':'القائمة';
}
function siteSelect(){return `<select id="site-filter" aria-label="تصفية حسب البيت"><option value="">كل البيوت المصرح بها</option>${state.sites.map(site=>`<option value="${site.id}" ${site.id===state.siteId?'selected':''}>${escapeHtml(site.name)}</option>`).join('')}</select>`}
function freshness(reading){if(!reading)return 'لا توجد قراءة';const age=Date.now()-Date.parse(reading.measured_at);return age>60*60*1000?`قديمة · ${date(reading.measured_at)}`:`${date(reading.measured_at)}`}
function staleVendorReading(reading){return Boolean(reading)&&!freshVendorReading(reading)}
function freshVendorReading(reading){if(typeof reading?.serverFresh==='boolean')return reading.serverFresh;const measured=Date.parse(reading?.measured_at_vendor);const age=Date.now()-measured;return Number.isFinite(measured)&&age>=-5*60*1000&&age<=60*60*1000}
function vendorReadingsPanel(showNotice=true){
  const visible=scoped(state.liveSnapshot?.readings||[]);
  const rows=visible.map(r=>`<tr><td>${escapeHtml(siteName(r.site_id))}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.channel)}</td><td><strong dir="ltr">${escapeHtml(displayReadingValue(r.value))} ${escapeHtml(r.unit)}</strong></td><td><span class="vendor-time">${escapeHtml(r.measured_at_vendor||'—')}</span> ${freshVendorReading(r)?'<span class="badge online">حديثة</span>':'<span class="badge sent">قديمة</span>'}</td><td>${badge(r.online===true?'online':r.online===false?'offline':'unknown')}</td></tr>`);
  const staleNotice=showNotice&&visible.some(staleVendorReading)?'<div class="notice warn">القياسات المعروضة قديمة. راجع وقت القياس؛ اتصال الوحدة لا يثبت وصول بيانات جديدة.</div>':'';
  const message=state.liveError?`<p class="details">تعذر تحديث قراءات Xiaoma: ${escapeHtml(state.liveError)}</p>`:state.liveSnapshot?'':'<p class="details">جارٍ طلب آخر قراءات المورد…</p>';
  return panel('آخر قراءات Xiaoma',`<div class="toolbar"><button id="refresh-vendor-readings" class="secondary" type="button">تحديث القراءات</button></div>${message}${staleNotice}${table(['البيت','الحساس','النوع','القيمة','وقت القياس لدى المورد','اتصال الوحدة'],rows)}<p class="details">وقت القياس من المورد هو المرجع، حتى لو ظهرت القيمة الآن على الشاشة.</p>`);
}
function overview(){
  if(window.garden)return window.garden.overview();
  return page('لوحة العميل','',vendorReadingsPanel());
}
function vendorDiagnosisPanel(){
  const sensors=scoped(state.devices).filter(device=>device.vendor_mac&&device.vendor_data_class);
  const button=`<button id="diagnose-vendor" class="secondary" type="button" ${!sensors.length||state.diagnosisLoading?'disabled':''}>${state.diagnosisLoading?'جارٍ فحص الحساسات…':'فحص قراءات Xiaoma'}</button>`;
  const rows=(state.diagnosis?.rows||[]).map(row=>`<tr><td>${escapeHtml(row.siteName)}</td><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.mac)}</td><td>${row.online===true?'متصل':row.online===false?'غير متصل':'غير معروف'}</td><td>${escapeHtml(row.onlineTime||'—')}</td><td>${escapeHtml(row.measuredAt||'—')}</td><td>${row.historyError?escapeHtml(row.historyError):escapeHtml(row.recentCount)}</td><td>${row.preciseError?escapeHtml(row.preciseError):escapeHtml(row.preciseCount)}</td><td><span class="badge ${row.isStale?'failed':row.measuredAt?'online':'unknown'}">${row.isStale?'قراءة قديمة':row.measuredAt?'قراءة حديثة':'بلا قراءة'}</span></td></tr>`);
  const warning=state.diagnosis?.rows?.some(row=>row.isStale)?'<div class="notice warn">بعض القياسات قديمة. راجع توقيت كل حساس ونتيجة استعلام السجل.</div>':'';
  const source=state.diagnosis?.source;
  const sourceRows=(source?.gateways||[]).map(gateway=>`<tr><td>${escapeHtml(gateway.siteName)}</td><td>${escapeHtml(gateway.mac)}</td><td>${gateway.online===true?'متصل':gateway.online===false?'غير متصل':'غير معروف'}</td><td>${gateway.vendorReadingCount}</td><td>${gateway.sensorCount}</td><td>${gateway.matchedSensorCount}</td><td>${escapeHtml(gateway.latestVendorTime||'—')}</td><td>${escapeHtml(gateway.latestMappedTime||'—')}</td><td>${gateway.unmappedReadingCount}</td></tr>`);
  const sourceWarning=source?.gateways?.some(gateway=>gateway.latestVendorTime&&!freshVendorReading({measured_at_vendor:gateway.latestVendorTime}))
    ?'<div class="notice warn">آخر قياس في رد Xiaoma نفسه قديم. المشكلة سابقة لعرضه في منصتنا؛ راجع إرسال الحساسات إلى المورد.</div>':'';
  const sourcePanel=source?`${sourceWarning}<h4>مقارنة رد Xiaoma بالحساسات المسجلة</h4><p class="details">عدد القراءات الرقمية من المورد يشمل القنوات غير المخصصة. لا نعرضها للعميل قبل تأكيد تعريفها.</p>${table(['البيت','MAC','اتصال الوحدة','القراءات الرقمية لدى Xiaoma','الحساسات المسجلة','حساسات لها قياس','آخر قياس في رد Xiaoma','آخر قياس للحساسات المسجلة','قراءات غير مرتبطة'],sourceRows)}`:'';
  return panel('تشخيص تحديث البيانات',`<div class="toolbar">${button}</div><p class="details">الفحص يقرأ آخر قياس، سجل 7 أيام، وسجل 12 ساعة عالي الدقة للحساسات المرتبطة بهذا العميل. لا يرسل أوامر للجهاز.</p>${state.diagnosisError?`<div class="notice warn">${escapeHtml(state.diagnosisError)}</div>`:''}${state.diagnosis?`<p class="details">وقت الفحص: ${date(state.diagnosis.checkedAt)}</p>${warning}${table(['البيت','الحساس','MAC','الاتصال','وقت الاتصال لدى المورد','آخر قياس','صفوف 7 أيام','صفوف 12 ساعة','الحالة'],rows)}${state.diagnosis.sourceError?`<div class="notice warn">تعذر فحص رد Xiaoma المباشر: ${escapeHtml(state.diagnosis.sourceError)}</div>`:''}${sourcePanel}`:''}`);
}
function adminView(){
  const customerRows=state.adminCustomers.map(c=>`<tr><td>${escapeHtml(c.name)}</td><td>${c.user_count}</td><td>${c.device_count}</td><td>${c.active_sensor_alerts||0}</td><td><button class="secondary" type="button" data-open-customer="${c.id}">فتح العميل</button></td></tr>`);
  return page('لوحة إدارة MIG Farm','إدارة العملاء وربط الأجهزة بحساباتهم. كل عميل يدخل إلى بياناته فقط.',
    `<div id="owner-home">${window.fieldWatch?.directory()||''}</div><div class="grid fw-legacy-stats"><div class="card"><small>العملاء</small><strong>${state.adminCustomers.length}</strong></div><div class="card"><small>الأجهزة المسجلة</small><strong>${state.adminCustomers.reduce((n,c)=>n+c.device_count,0)}</strong></div><div class="card"><small>تنبيهات القياس القائمة</small><strong>${state.adminCustomers.reduce((n,c)=>n+Number(c.active_sensor_alerts||0),0)}</strong></div></div>
    <details class="fw-more"><summary>${window.migFarmLanguage?.current==='en'?'Customer accounts and devices':'حسابات العملاء والأجهزة'}</summary>${panel('العملاء',table(['العميل','الحسابات','الأجهزة','تنبيهات قائمة','الإجراء'],customerRows))}</details>
    ${state.tenantId?vendorDiagnosisPanel()+apiCheckPanel():''}
    ${panel('أجهزة Xiaoma المتاحة',`<button id="load-vendor-devices" class="secondary" type="button">جلب الأجهزة</button><p class="details">اختَر الوحدة والبيت الصحيح قبل تخصيصها. الاستيراد يجلب أسماء الحساسات وأجهزة التحكم من المورد، ولا يرسل أوامر تشغيل.</p>${state.vendorDevices===null?'':table(['MAC','Address','Class','Method','Name'],state.vendorDevices.map(d=>`<tr><td>${escapeHtml(d.mac)}</td><td>${escapeHtml(d.address)}</td><td>${escapeHtml(d.classNum)}</td><td>${escapeHtml(d.method)}</td><td>${escapeHtml(d.name)}</td></tr>`))}${state.vendorDevices?.length&&state.tenantId?`<form id="vendor-import-form" class="form-grid"><label>وحدة Xiaoma (MAC)<select name="mac" required>${[...new Set(state.vendorDevices.map(d=>d.mac))].map(mac=>`<option value="${escapeHtml(mac)}">${escapeHtml(mac)} · ${state.vendorDevices.filter(d=>d.mac===mac).length} أجهزة</option>`).join('')}</select></label><label>البيت الخاص بالعميل<select name="siteId" required>${state.sites.map(s=>`<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}</select></label><div class="actions"><button class="primary">ربط الأجهزة بهذا العميل</button></div></form>`:''}`)}
    ${panel('إضافة عميل بعد البيع',`<form id="customer-form" class="form-grid"><label>اسم العميل أو المزرعة<input name="name" required maxlength="120"></label><label>بريد العميل<input type="email" name="email" required></label><label>اسم البيت<input name="siteName" maxlength="120" placeholder="مثال: Greenhouse-03" required></label><label>كلمة مرور أولية<input type="password" name="password" minlength="12" autocomplete="new-password" required></label><div class="actions"><button class="primary">إنشاء حساب العميل</button></div></form>`)}
    ${state.tenantId?panel(`تخصيص جهاز إلى ${escapeHtml(state.tenants.find(t=>t.id===state.tenantId)?.name||'العميل')}`,`<form id="device-form" class="form-grid"><label>اسم الجهاز<input name="name" required maxlength="120"></label><label>النوع أو الموديل<input name="kind" required maxlength="80"></label><label>MAC الجهاز لدى المورد<input name="vendorDeviceId" maxlength="120"></label><label>الموقع<select name="siteId" required>${state.sites.map(s=>`<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}</select></label><div class="actions"><button class="primary">تخصيص الجهاز</button></div></form><p class="details">إضافة الجهاز لا تفعّل الأوامر. يلزم تأكيد الموديل وبيانات الإنتاج أولًا.</p>`):''}`);
}
function sitesView(){
  const farms=table(['المزرعة','البيوت'],state.farms.map(f=>`<tr><td>${escapeHtml(f.name)}</td><td>${state.sites.filter(s=>s.farm_id===f.id).length}</td></tr>`));
  const sites=table(['البيت','المزرعة','الإجراء'],state.sites.map(s=>`<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(state.farms.find(f=>f.id===s.farm_id)?.name||'—')}</td><td><button class="secondary" type="button" data-select-site="${s.id}">فتح</button></td></tr>`));
  const visualSites=state.sites.length?`<div class="site-visual-grid">${state.sites.map(s=>`<button class="site-visual" type="button" data-select-site="${s.id}"><span>${escapeHtml(s.name)}</span></button>`).join('')}</div>`:'';
  return page('المزارع والبيوت','تقسيم واضح لكل عميل، مع صلاحيات على مستوى البيت.',visualSites+panel('المزارع',farms)+panel('البيوت',sites)+(owner()?panel('إضافة مزرعة',`<form id="farm-form" class="form-grid"><label>اسم المزرعة<input name="name" required maxlength="120"></label><div class="actions"><button class="primary">حفظ المزرعة</button></div></form>`)+panel('إضافة بيت',`<form id="site-form" class="form-grid"><label>المزرعة<select name="farmId" required>${state.farms.map(f=>`<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('')}</select></label><label>اسم البيت<input name="name" required maxlength="120"></label><div class="actions"><button class="primary" ${state.farms.length?'':'disabled'}>حفظ البيت</button></div></form>`):''));
}
function monitoring(){
  const rows=scoped(state.readings).map(r=>`<tr><td>${escapeHtml(siteName(r.site_id))}</td><td>${escapeHtml(deviceName(r.device_id))}</td><td>${escapeHtml(r.channel)}</td><td>${escapeHtml(r.value)} ${escapeHtml(r.unit)}</td><td>${date(r.measured_at)}</td><td>${date(r.received_at)}</td></tr>`);
  return page('مراقبة الحساسات','راجع وقت القياس وحالة الاتصال قبل الاعتماد على آخر قراءة.',`<div class="toolbar">${siteSelect()}</div>${vendorReadingsPanel()}${panel('القراءات المسجلة',table(['البيت','الجهاز','الحساس','القراءة','وقت القياس','وقت الوصول'],rows))}`);
}
const controlModes={switch:{label:'فتح وغلق',actions:[['open','فتح'],['close','غلق']]},shade:{label:'طي وفرد',actions:[['collapse','طي'],['stop','إيقاف'],['expand','فرد']]},percentage:{label:'نسبة الفتح',actions:[['percentage','إرسال النسبة'],['close','غلق']]}};
let sending=false;
const POLL_MS=30000,MAX_CHECK_AGE=60000;
let monitor=null;
function stopMonitor(){
  if(!monitor)return;
  clearTimeout(monitor.timer);
  monitor.controller?.abort();
  monitor=null;
}
function syncMonitor(){
  const active=state.me&&watchesControls()&&state.tenantId&&!document.hidden&&!sending
    &&scoped(state.devices).some(d=>d.vendor_mac&&!d.vendor_data_class);
  const key=active?[tenantGeneration,state.tenantId,state.siteId].join('/'):'';
  if((monitor?.key||'')===key)return;
  stopMonitor();
  if(!active)return;
  const session={key,checked:null,error:false,busy:false};
  monitor=session;
  state.controlReadiness={};
  state.controlStatuses={};
  session.timer=setTimeout(()=>pollControls(session),0);
}
async function pollControls(session){
  if(!session||monitor!==session||session.busy)return;
  clearTimeout(session.timer);
  const started=Date.now();
  session.busy=true;
  const controller=new AbortController();
  session.controller=controller;
  const timeout=setTimeout(()=>controller.abort(),25000);
  const targets=scoped(state.devices).filter(d=>d.vendor_mac&&!d.vendor_data_class);
  const previous=new Map(targets.map(d=>[d.id,[state.controlReadiness[d.id],state.controlStatuses[d.id]]]));
  try{
    const filter=state.siteId?'?site_id='+encodeURIComponent(state.siteId):'';
    const result=await api(scope('control-readiness')+filter,{signal:controller.signal});
    if(monitor!==session)return;
    if(!Array.isArray(result.checks)||Date.now()-started>=MAX_CHECK_AGE)throw Error('INVALID_RESPONSE');
    const checks=new Map(result.checks.map(check=>[check.deviceId,check]));
    for(const device of targets){
      const [readiness,status]=previous.get(device.id);
      if(readiness!==state.controlReadiness[device.id]||status!==state.controlStatuses[device.id]
        ||readiness?.loading||status?.loading)continue;
      const check=checks.get(device.id);
      rememberChannel(device,check||{ready:false,error:'CONTROL_NOT_LINKED'});
    }
    session.checked=new Date().toISOString();
    session.error=targets.some(device=>checks.get(device.id)?.online==null);
  }catch(error){
    if(monitor!==session)return;
    if(error.message==='AUTH_REQUIRED'){showLogin();return}
    session.error=true;
    for(const device of targets)rememberChannel(device,{ready:false,error:'CONNECTION_UNKNOWN'});
  }finally{
    clearTimeout(timeout);
    if(monitor===session){
      session.busy=false;
      session.controller=null;
      session.timer=setTimeout(()=>pollControls(session),Math.max(1000,POLL_MS-(Date.now()-started)));
      render();
    }
  }
}
function monitorPanel(devices){
  if(!monitor)return '';
  const ready=devices.filter(d=>d.capabilities.some(action=>canSend(d,action))).length;
  const offline=devices.length>0&&devices.every(d=>deviceStatus(d)==='offline');
  const label=monitor.error?'تعذر تحديث الاتصال':!monitor.checked?'جارٍ التحقق من الاتصال…':
    offline?'اللوحة غير متصلة':ready?'جاهز للإرسال':'لا توجد قنوات جاهزة';
  return `<section class="connection-watch" aria-live="polite">
    <div><strong>${label}</strong> <bdi>${ready} / ${devices.length}</bdi>
    <p class="details"><span>فحص تلقائي كل 30 ثانية</span>${monitor.checked?` · <span>آخر فحص</span> <bdi>${date(monitor.checked)}</bdi>`:''}</p></div>
    <button type="button" class="secondary" id="refresh-controls">تحديث الاتصال</button>
  </section>`;
}
function freshCheck(check){
  const age=Date.now()-check?.receivedAt;
  return age>=0&&age<MAX_CHECK_AGE;
}

function rememberChannel(device,check){
  if(!device)return;
  state.controlReadiness[device.id]={...check,receivedAt:Date.now()};
  state.controlStatuses[device.id]=check.skipped?null:check.error?{error:check.error}:{
    statusCode:check.statusCode,checkedAt:check.checkedAt,connection:{online:check.online},
    error:check.statusAvailable===false?'STATUS_UNAVAILABLE':''
  };
  rememberConnection(device,check);
}
function rememberConnection(device,check){
  if(!device||!state.liveSnapshot)return;
  const row=state.liveSnapshot.connections.find(item=>item.mac===device.vendor_mac);
  if(!row)return;
  row.online=check.online??null;
  if(check.onlineTimeVendor)row.onlineTimeVendor=check.onlineTimeVendor;
  for(const reading of state.liveSnapshot.readings){
    if(state.devices.some(d=>d.id===reading.device_id&&d.vendor_mac===device.vendor_mac))reading.online=row.online;
  }
}
function usableStatus(device){
  const status=state.controlStatuses[device.id];
  if(!status)return true;
  if(status.loading||status.error||status.connection?.online!==true)return false;
  return device.vendor_method===2?[5,6].includes(status.statusCode):status.statusCode>0;
}
function controlGuidance(device){
  if(!device.command_enabled)return 'أوامر هذا الجهاز غير مفعلة.';
  if(monitor&&!monitor.checked&&!monitor.error&&!freshCheck(state.controlReadiness[device.id]))return 'جارٍ التحقق من الاتصال…';
  if(deviceStatus(device)==='offline')return 'اللوحة غير متصلة. سيُعاد فحص المفتاح تلقائيًا عند رجوعها.';
  if(deviceStatus(device)!=='online')return 'جارٍ متابعة الاتصال. لن يُرسل أي أمر تلقائيًا.';
  if(!usableStatus(device)||state.controlReadiness[device.id]?.ready===false||state.controlReadiness[device.id]?.error)
    return 'الإرسال متوقف. أعد فحص ربط الأمر للتحقق من القناة والحالة.';
  return 'الزر يرسل أمرًا حقيقيًا إلى Xiaoma بعد تأكيدك.';
}
const canSend=(device,action)=>!sending&&!document.hidden&&usableStatus(device)&&freshCheck(state.controlReadiness[device.id])&&state.controlReadiness[device.id].ready===true&&Boolean(device.command_enabled)&&['owner','engineer','worker'].includes(myRole())&&deviceStatus(device)==='online'&&Array.isArray(device.capabilities)&&device.capabilities.includes(action);
const commandLabel=action=>({open:'فتح',close:'غلق',collapse:'طي',stop:'إيقاف',expand:'فرد',percentage:'نسبة الفتح'})[action]||action;
// A close capability is shared by switches and percentage devices, so it cannot classify either mode alone.
const supportsControlMode=(device,mode)=>Array.isArray(device.capabilities)&&({switch:device.capabilities.includes('open'),shade:['collapse','stop','expand'].some(action=>device.capabilities.includes(action)),percentage:device.capabilities.includes('percentage')})[mode];
const visibleControlDevices=()=>scoped(state.devices).filter(device=>supportsControlMode(device,state.controlMode));
function controlStatusMarkup(device){
  if(state.controlReadiness[device.id]?.skipped&&!state.controlStatuses[device.id]?.checkedAt)return '';
  const status=state.controlStatuses[device.id];
  if(!status)return '<p class="details">حالة Xiaoma لم تُفحص بعد.</p>';
  if(status.loading)return '<p class="details">جارٍ قراءة حالة الجهاز…</p>';
  if(status.error)return `<p class="details">تعذر قراءة حالة الجهاز: ${escapeHtml(status.error)}</p>`;
  if(status.connection?.online!==true||deviceStatus(device)!=='online')return `<p class="details"><span>آخر كود من المورد</span> · ${escapeHtml(status.statusCode??'—')} · ${date(status.checkedAt)}<br><span>لا يمكن تأكيد الحالة الفعلية أثناء انقطاع الاتصال.</span></p>`;
  const meanings=Number(device.vendor_method)===2?{5:'مفتوح',6:'مغلق'}:Number(device.vendor_method)===3?{1:'اتجاه أمامي',2:'اتجاه عكسي',3:'متوقف'}:{};
  const meaning=meanings[status.statusCode]||'غير معروف';
  return `<p class="details">حالة Xiaoma: <strong>${escapeHtml(meaning)}</strong> · كود ${escapeHtml(status.statusCode??'—')} · ${date(status.checkedAt)}<br>دي قراءة حالة حالية، مش تأكيد لتنفيذ آخر أمر.</p>`;
}
function commandOutcome(command){
  return ({submitting:'الطلب قيد الإرسال',sent:'قبل Xiaoma الطلب؛ تنفيذ الجهاز غير مؤكد',confirmed:'أكد المورد تنفيذ الجهاز',failed:'رفض المورد الطلب أو فشل قبل الإرسال',unconfirmed:'انتهت مهلة التأكيد؛ نتيجة الجهاز غير معروفة',expired:'انتهت مهلة التحقق قبل إرسال الأمر'})[command.state]||'الحالة غير معروفة';
}
function readinessMarkup(device){
  const check=state.controlReadiness[device.id];
  if(!check)return '<p class="details">لم يُفحص تطابق بيانات الجهاز مع قائمة Xiaoma الحالية.</p>';
  if(check.skipped)return '';
  if(check.loading)return '<p class="details">جارٍ فحص قائمة Xiaoma والاتصال والحالة…</p>';
  if(check.error)return `<p class="details">تعذر فحص الربط: ${escapeHtml(check.error)}</p>`;
  const actions=check.actions.map(item=>`${escapeHtml(commandLabel(item.action))}: ${item.action==='percentage'?'0–100%':item.controlCode??'غير موثق'}`).join(' · ');
  const ready=check.ready&&deviceStatus(device)==='online'&&usableStatus(device);
  return `<div class="command-readiness ${ready?'is-ready':'is-blocked'}"><strong>${ready?'الربط مطابق والاتصال متاح':'الأمر غير جاهز للإرسال'}</strong><small>تطابق قائمة المورد: ${check.vendorMatches?'نعم':'لا'} · سماح الخادم: ${check.commandEnabled?'نعم':'لا'} · اتصال الوحدة: ${check.online===true?'متصل':check.online===false?'غير متصل':'غير معروف'}</small><small>مسار الإرسال: Xiaoma unified_control · الأكواد: ${actions||'لا يوجد'} · <span>آخر كود من المورد</span> · ${escapeHtml(check.statusCode??'غير متاح')}</small><small>فُحص ${date(check.checkedAt)}. ده فحص قراءة فقط، ولا يؤكد تنفيذ أمر سابق.</small></div>`;
}
function vendorControlLogMarkup(device){
  const log=state.controlLogs[device.id];
  if(!log)return '';
  if(log.loading)return '<div class="vendor-control-log"><p class="details">جارٍ قراءة سجل Xiaoma…</p></div>';
  if(log.error)return `<div class="vendor-control-log"><p class="details">تعذر قراءة سجل Xiaoma: ${escapeHtml(log.error)}</p></div>`;
  const rows=log.items.map(item=>`<li><span>${escapeHtml(item.timeVendor||'—')}</span><strong>كود ${escapeHtml(item.commandCode??'—')}</strong>${item.targetNumber===null?'':`<span>هدف ${escapeHtml(item.targetNumber)}</span>`}</li>`).join('');
  return `<div class="vendor-control-log"><strong>سجل Xiaoma لهذا الجهاز</strong><small>طلبات تحكم مسجلة عند المورد. السجل لا يثبت حركة الجهاز ولا يربط الطلب بأمر MIG بعينه.</small>${rows?`<ol>${rows}</ol>`:'<p class="details">لا توجد طلبات في الصفحة الأولى من سجل المورد.</p>'}</div>`;
}
function control(){
  const devices=visibleControlDevices(),mode=controlModes[state.controlMode],selected=devices.filter(d=>state.selectedDeviceIds.has(d.id));
  const modeTabs=Object.entries(controlModes).map(([key,item])=>`<button type="button" class="control-tab ${state.controlMode===key?'active':''}" data-control-mode="${key}" aria-pressed="${state.controlMode===key}">${item.label}</button>`).join('');
  const bulkButtons=mode.actions.map(([action,label])=>`<button type="button" class="command-button ${action}" data-bulk-action="${action}" ${selected.length&&selected.every(d=>canSend(d,action))?'':'disabled'}>${label}</button>`).join('');
  const cards=devices.map(d=>{
    const last=state.commands.find(command=>command.device_id===d.id);
    return `<article class="command-card"><div class="row"><label class="device-picker"><input type="checkbox" data-select-device="${d.id}" ${state.selectedDeviceIds.has(d.id)?'checked':''}> <strong>${escapeHtml(d.name)}</strong></label>${badge(deviceStatus(d))}</div><p class="details">${escapeHtml(siteName(d.site_id))} · ${escapeHtml(d.kind)}</p><div class="command-actions">${mode.actions.map(([action,label])=>`<button type="button" class="command-button ${action}" data-command="${d.id}" data-action="${action}" ${canSend(d,action)?'':'disabled'}>${label}</button>`).join('')}</div><p class="details">${controlGuidance(d)}</p>${last?`<div class="command-last">آخر طلب: <strong>${escapeHtml(commandLabel(last.action))}</strong> · ${badge(last.state)}<br><small>${date(last.created_at)} · ${commandOutcome(last)}</small></div>`:''}<div class="command-checks"><button type="button" class="secondary" data-control-readiness="${d.id}" ${d.vendor_mac?'':'disabled'}>فحص ربط الأمر</button><button type="button" class="secondary" data-control-status="${d.id}" ${d.vendor_mac?'':'disabled'}>فحص حالة الجهاز</button><button type="button" class="secondary" data-control-log="${d.id}" ${d.vendor_mac?'':'disabled'}>سجل Xiaoma</button></div>${readinessMarkup(d)}${controlStatusMarkup(d)}${vendorControlLogMarkup(d)}<button type="button" class="ghost" disabled title="بانتظار توثيق أتمتة الجهاز من المورد">ضبط الأتمتة</button></article>`;
  }).join('');
  const recentCommands=scoped(state.commands).slice(0,30);
  const commandRows=recentCommands.map(c=>`<tr><td>${escapeHtml(siteName(c.site_id))}</td><td>${escapeHtml(deviceName(c.device_id))}</td><td>${escapeHtml(commandLabel(c.action))}${c.value_json&&c.action==='percentage'?` · ${escapeHtml(JSON.parse(c.value_json))}%`:''}</td><td>${escapeHtml(c.initiated_by_email||'—')}</td><td>${badge(c.state)}<small class="command-hint">${commandOutcome(c)}</small></td><td>${date(c.created_at)}</td><td><button class="secondary" type="button" data-command-status="${c.id}">تحديث النتيجة</button></td></tr>`);
  const mobileCommandLog=recentCommands.length?recentCommands.map(c=>`<article class="command-log-card"><div class="row"><strong>${escapeHtml(deviceName(c.device_id))}</strong>${badge(c.state)}</div><p class="command-log-action">${escapeHtml(commandLabel(c.action))}${c.value_json&&c.action==='percentage'?` · ${escapeHtml(JSON.parse(c.value_json))}%`:''}</p><small class="command-hint">${commandOutcome(c)}</small><dl><div><dt>البيت</dt><dd>${escapeHtml(siteName(c.site_id))}</dd></div><div><dt>طلبه</dt><dd>${escapeHtml(c.initiated_by_email||'—')}</dd></div><div><dt>التوقيت</dt><dd>${date(c.created_at)}</dd></div></dl><button class="secondary" type="button" data-command-status="${c.id}">تحديث النتيجة</button></article>`).join(''):'<p class="empty">لا توجد بيانات متاحة بعد.</p>';
  return page('التحكم بالأجهزة','الأوامر المتاحة مرتبطة بصلاحية حسابك والبيت والجهاز المحدد.',`<div class="notice warn">زراير الأجهزة المفعلة ممكن تشغل معدات حقيقية بعد التأكيد. افحص ربط الأمر بالقراءة فقط قبل الاستخدام. قبول Xiaoma للطلب لا يثبت حركة الجهاز.</div><div class="toolbar">${siteSelect()}</div>${monitorPanel(devices)}<div class="control-tabs" role="group" aria-label="نوع التحكم">${modeTabs}</div><div class="control-toolbar"><label class="device-picker"><input type="checkbox" id="select-all-devices" ${devices.length&&devices.every(d=>state.selectedDeviceIds.has(d.id))?'checked':''} ${devices.length?'':'disabled'}> تحديد الكل</label>${state.controlMode==='percentage'?`<label class="degree-input">نسبة الفتح <input id="opening-degree" type="number" min="0" max="100" step="1" value="${escapeHtml(state.openingDegree)}"> %</label>`:''}<div class="command-actions">${bulkButtons}</div></div><div class="command-grid">${cards||'<p class="details">لا توجد أجهزة تدعم نوع التحكم المحدد في هذا البيت.</p>'}</div>${panel('سجل الأوامر',`<div class="command-log-desktop">${table(['البيت','الجهاز','الأمر','طلبه','النتيجة','التوقيت','المراجعة'],commandRows)}</div><div class="command-log-mobile">${mobileCommandLog}</div>`)}`);
}
function alertCards(){
  const t=(a,b)=>window.migFarmLanguage?.current==='en'?b:a;
  const all=scoped(state.alerts).slice().sort((a,b)=>Number(!!a.resolved_at)-Number(!!b.resolved_at));
  return page(t('التنبيهات','Alerts'),t('تظهر المشاكل القائمة أولًا. تأكيد الاطلاع خاص بحسابك.','Open issues first. Acknowledgements are personal.'),
    window.fieldWatch.notificationPanel()+siteSelect()+`<div class="fw-alerts">${all.map(a=>`<article class="fw-alert">
      <div><small>${escapeHtml(siteName(a.site_id))} · ${date(a.occurred_at)}</small><strong>${escapeHtml(window.fieldWatch.announce(a))}</strong></div>
      <span class="fw-state ${a.resolved_at?'ok':a.severity==='critical'?'offline':'limit'}">${a.resolved_at?t('انتهى','Resolved'):t('قائم','Open')}</span>
      ${a.user_acknowledged_at?t('اطلعت','Seen'):['viewer','support'].includes(myRole())?'':`<button class="secondary" type="button" data-ack="${a.id}">${t('تأكيد الاطلاع','Acknowledge')}</button>`}</article>`).join('')||t('لا توجد تنبيهات','No alerts')}</div>`);
}
function alertsView(){
  if(window.fieldWatch)return alertCards();
  const severityLabels={info:'معلومة',warning:'تحذير',critical:'حرج'};
  return page('التنبيهات','تظهر تنبيهات تأخر القياس لكل حساس حتى ترجع قراءة حديثة. تأكيد الاطلاع خاص بحسابك.',`<div class="toolbar">${siteSelect()}</div>${panel('التنبيهات',table(['البيت','البلاغ','الأهمية','وقت التنبيه','حالة القياس','اطلاعي'],scoped(state.alerts).map(a=>`<tr><td>${escapeHtml(siteName(a.site_id))}</td><td>${escapeHtml(a.title)}</td><td>${escapeHtml(severityLabels[a.severity]||a.severity)}</td><td>${date(a.occurred_at)}</td><td>${a.category==='stale_sensor'?(a.resolved_at?'عادت القراءة':'القياس متأخر'):'حدث'}</td><td>${a.user_acknowledged_at?'اطلعت':myRole()==='viewer'||myRole()==='support'?'جديد':`<button class="secondary" data-ack="${a.id}" type="button">تأكيد الاطلاع</button>`}</td></tr>`)))}`);
}
function historyView(){
  const readings=scoped(state.readings).map(r=>`<tr><td>قراءة ${escapeHtml(r.channel)}</td><td>${escapeHtml(siteName(r.site_id))}</td><td>${date(r.measured_at)}</td><td>${escapeHtml(r.value)} ${escapeHtml(r.unit)}</td></tr>`);
  const commands=scoped(state.commands).map(c=>`<tr><td>أمر ${escapeHtml(commandLabel(c.action))} · ${escapeHtml(deviceName(c.device_id))} · ${escapeHtml(c.initiated_by_email||'—')}</td><td>${escapeHtml(siteName(c.site_id))}</td><td>${date(c.created_at)}</td><td>${badge(c.state)} ${escapeHtml(commandOutcome(c))}</td></tr>`);
  const sensors=scoped(state.devices).filter(device=>device.vendor_data_class);
  const today=new Date(),start=new Date(today.getTime()-7*24*60*60*1000);
  const from=state.historyFrom||start.toISOString().slice(0,10),to=state.historyTo||today.toISOString().slice(0,10);
  const historyForm=sensors.length?`<form id="vendor-history-form" class="form-grid"><label>الحساس / Sensor<select name="deviceId" required>${sensors.map(device=>`<option value="${device.id}" ${device.id===state.historyDeviceId?'selected':''}>${escapeHtml(siteName(device.site_id))} · ${escapeHtml(device.name)}</option>`).join('')}</select></label><label>من / From<input type="date" name="from" value="${escapeHtml(from)}" required></label><label>إلى / To<input type="date" name="to" value="${escapeHtml(to)}" required></label><label>التجميع / Interval<select name="interval"><option value="d" ${state.historyInterval==='d'?'selected':''}>يومي / Daily</option><option value="h" ${state.historyInterval==='h'?'selected':''}>كل ساعة / Hourly</option></select></label><div class="actions"><button class="primary" ${state.historyLoading?'disabled':''}>${state.historyLoading?'جارٍ التحميل…':'عرض سجل المورد / Load history'}</button></div></form>`:'<p class="details">لا توجد حساسات Xiaoma مرتبطة بهذا البيت.</p>';
  const points=state.historyPoints?.map(point=>`<tr><td>${escapeHtml(point.timeVendor||'—')}</td><td>${escapeHtml(point.value)} ${escapeHtml(state.historyUnit)}</td></tr>`)||[];
  const historyBody=historyForm+(window.garden?.historyChart()||'')+(state.historyError?`<div class="notice warn">${escapeHtml(state.historyError)}</div>`:'')+(state.historyPoints?table(['وقت القياس لدى المورد','القيمة'],points):'');
  return page('السجل','القراءات والأوامر المتاحة لحسابك فقط.',`<div class="toolbar">${siteSelect()}<button id="export-csv" class="secondary" type="button">تصدير القراءات CSV</button></div>${panel('سجل الحساسات من Xiaoma / Sensor history',historyBody)}${panel('الأحداث',table(['الحدث','البيت','التوقيت','النتيجة'],[...readings,...commands]))}${owner()?panel('سجل التدقيق',table(['الإجراء','المستخدم','الوقت'],state.audit.map(a=>`<tr><td>${a.action==='user.password.reset'?(window.migFarmLanguage?.current==='en'?'Customer password reset':'إعادة تعيين كلمة مرور العميل'):escapeHtml(a.action)}</td><td>${escapeHtml(a.actor_user_id)}</td><td>${date(a.created_at)}</td></tr>`))):''}`);
}
function openCustomerPassword(userId){
  const member=state.users.find(user=>user.id===userId);
  if(!owner()||!member?.canResetPassword||member.id===state.me.id||$('#customer-password'))return;
  const tenantId=state.tenantId,actorId=state.me.id;
  const t=(ar,en)=>window.migFarmLanguage?.current==='en'?en:ar;
  const dialog=document.createElement('dialog');
  dialog.id='customer-password';
  dialog.className='g-dialog';
  dialog.setAttribute('aria-labelledby','reset-title');
  dialog.setAttribute('aria-describedby','reset-warning');
  dialog.innerHTML=`<h3 id="reset-title">${t('إعادة تعيين كلمة المرور','Reset password')}</h3>
    <bdi dir="ltr">${escapeHtml(member.email)}</bdi>
    <p id="reset-warning">${t('سيتم تسجيل خروج العميل من كل الأجهزة عند الحفظ. تظل صلاحياته والبيوت المتاحة له كما هي.','Saving signs the customer out on all devices. Their permissions and greenhouse access stay the same.')}</p>
    <form>
      <label>${t('كلمة مرور المالك الحالية','Your current owner password')}<input name="currentPassword" type="password" autocomplete="current-password" required autofocus></label>
      <label>${t('كلمة مرور جديدة للعميل (١٢ حرفًا على الأقل)','New customer password (at least 12 characters)')}<input name="newPassword" type="password" autocomplete="new-password" minlength="12" required></label>
      <label>${t('تأكيد كلمة المرور الجديدة','Confirm new password')}<input name="confirmPassword" type="password" autocomplete="new-password" minlength="12" required></label>
      <div role="alert"></div>
      <div class="reset-actions"><button class="primary" type="submit">${t('حفظ كلمة المرور','Save password')}</button>
      <button class="secondary" type="button">${t('إلغاء','Cancel')}</button></div>
    </form>`;
  const form=dialog.querySelector('form'),notice=form.querySelector('[role="alert"]');
  const cancel=form.querySelector('.secondary'),save=form.querySelector('.primary');
  const current=()=>state.tenantId===tenantId&&state.me?.id===actorId&&owner();
  cancel.onclick=()=>dialog.close();
  dialog.addEventListener('cancel',event=>{if(save.disabled)event.preventDefault()});
  dialog.addEventListener('close',()=>{form.reset();dialog.remove()},{once:true});
  form.addEventListener('submit',async event=>{
    event.preventDefault();event.stopPropagation();
    if(save.disabled||!dialog.open)return;
    if(!current()){dialog.close();return}
    const {currentPassword,newPassword,confirmPassword}=formData(form);
    if(newPassword!==confirmPassword){
      notice.textContent=t('كلمتا المرور غير متطابقتين.','The passwords do not match.');
      form.elements.confirmPassword.focus();return;
    }
    save.disabled=cancel.disabled=true;
    notice.textContent='';
    save.textContent=t('جارٍ الحفظ…','Saving…');
    try{
      await post(scope(`users/${member.id}/reset-password`),{currentPassword,newPassword});
      dialog.close();
      if(!current())return;
      toast(t('تم تغيير كلمة مرور العميل وتسجيل خروجه من كل الأجهزة.','Password reset. The customer was signed out of all devices.'));
      void api(scope('audit')).then(data=>{if(current())state.audit=data.events}).catch(()=>{});
    }catch(error){
      if(!current()){dialog.close();return}
      if(error.message==='AUTH_REQUIRED'){dialog.close();showLogin();toast(t('سجّل الدخول مرة أخرى.','Please sign in again.'));return}
      const errors={
        INVALID_PASSWORD:t('كلمة مرور المالك غير صحيحة.','Incorrect owner password.'),
        WEAK_PASSWORD:t('استخدم ١٢ حرفًا على الأقل بدون مسافات في البداية أو النهاية.','Use at least 12 characters excluding surrounding spaces.'),
        CHOOSE_DIFFERENT_PASSWORD:t('اختَر كلمة مرور جديدة تختلف عن كلمتَي مرور المالك والعميل.','Choose a different password from the existing owner and customer passwords.'),
        NOT_FOUND:t('الحساب غير متاح لإعادة التعيين. حدّث الصفحة.','This account cannot be reset. Refresh the page.'),
        ACCOUNT_CHANGED:t('تغيّرت بيانات الحساب. حدّث الصفحة.','Account changed. Refresh the page.')
      };
      notice.textContent=errors[error.message]||t('تعذر تأكيد تغيير كلمة المرور. تحقّق من الاتصال وسجل التدقيق.','Could not confirm the password change. Check the connection and audit log.');
      form.elements.currentPassword.value='';
      form.elements.currentPassword.focus();
      save.disabled=cancel.disabled=false;
      save.textContent=t('حفظ كلمة المرور','Save password');
    }
  });
  document.body.append(dialog);
  dialog.showModal();
}
function usersView(){
  if(!owner())return page('المستخدمون','لا توجد صلاحية لهذه الصفحة.','');
  const members=state.users.map(member=>`<section class="panel"><div class="row member-heading"><div><strong>${escapeHtml(member.email)}</strong><p class="details">${roleLabels[member.role]||member.role}${member.expires_at?` · ينتهي ${date(member.expires_at)}`:''}</p></div>${member.id===state.me.id?'<span class="badge">حسابك</span>':`<div class="member-actions">${member.canResetPassword?`<button class="secondary" type="button" data-reset-password="${member.id}" aria-haspopup="dialog">${window.migFarmLanguage?.current==='en'?'Reset password':'إعادة تعيين كلمة المرور'}</button>`:''}<button class="ghost" type="button" data-remove-user="${member.id}" data-remove-email="${escapeHtml(member.email)}">سحب الوصول</button></div>`}</div>${member.id===state.me.id||member.role==='support'?'':`<form data-user-scope="${member.id}"><div class="form-grid"><label>الدور<select name="role">${['viewer','worker','engineer'].map(role=>`<option value="${role}" ${role===member.role?'selected':''}>${roleLabels[role]}</option>`).join('')}</select></label></div><div class="check-grid">${state.sites.map(site=>`<label><input type="checkbox" name="siteIds" value="${site.id}" ${member.siteIds.includes(site.id)?'checked':''}> ${escapeHtml(site.name)}</label>`).join('')}</div><div class="actions"><button class="secondary">حفظ الصلاحيات</button></div></form>`}</section>`).join('');
  return page('المستخدمون والصلاحيات','أنشئ حسابًا وحدد دوره والبيوت التي يراها. دخول الدعم محدود بمدة ويسجل في التدقيق.',panel('أعضاء العميل',members||'<p class="details">لا توجد حسابات.</p>')+panel('إضافة مستخدم',`<form id="user-form"><div class="form-grid"><label>البريد الإلكتروني<input type="email" name="email" required></label><label>كلمة مرور أولية<input type="password" name="password" minlength="12" required></label><label>الدور<select name="role"><option value="viewer">مشاهد</option><option value="worker">عميل</option><option value="engineer">فني</option></select></label></div><h4>البيوت المتاحة</h4><div class="check-grid">${state.sites.map(s=>`<label><input type="checkbox" name="siteIds" value="${s.id}"> ${escapeHtml(s.name)}</label>`).join('')||'أنشئ بيتًا أولًا.'}</div><div class="actions"><button class="primary">إنشاء الحساب</button></div></form>`)+panel('إذن دعم مؤقت',`<form id="support-form" class="form-grid"><label>بريد موظف الدعم المسجل<input type="email" name="email" required></label><label>المدة بالدقائق<input type="number" name="minutes" min="1" max="1440" value="30" required></label><div class="actions"><button class="secondary">منح الوصول</button></div></form>`));
}
function equipment(){return page('الأجهزة الخارجية','الري، رصد الآفات، محطة الطقس، رطوبة التربة، ومراقبة الشتلات.',`<div class="notice">يمكن للمالك فحص قوائم المعدات الخارجية من لوحة الإدارة. ظهور جهاز في قائمة المورد لا يخصصه تلقائيًا لعميل.</div><div class="grid">${['نظام الري','رصد الآفات','محطة الطقس','رطوبة التربة','مراقبة الشتلات'].map(name=>`<div class="card"><small>بانتظار الربط</small><strong>${name}</strong></div>`).join('')}</div>`)}
function media(){return page('الكاميرات ونمو المحصول','الفيديو المباشر، تحريك الكاميرا، وصور تتبع نمو المحصول تعتمد على قدرات أجهزة التصوير.',panel('الكاميرات','<p class="details">لا توجد كاميرات مرتبطة.</p>')+panel('نمو المحصول','<p class="details">لا توجد إطارات أو فيديو نمو مرتبط.</p>'))}
function integration(){return page('الربط والتشخيص','نقطة جمع الجهاز والبيت، ومعرفة حالة الاتصال والقدرات التي يسمح بها الموديل.',`<div class="notice warn">راجع جاهزية كل قناة في لوحة الإدارة. قبول الطلب لا يؤكد حركة الجهاز. يظل التظليل مقفولًا حتى تأكيد اتجاه الحركة.</div>${panel('الأجهزة المسجلة',table(['البيت','الاسم','النوع','معرف المورد','الاتصال','آخر اتصال'],state.devices.map(d=>`<tr><td>${escapeHtml(siteName(d.site_id))}</td><td>${escapeHtml(d.name)}</td><td>${escapeHtml(d.kind)}</td><td>${escapeHtml(d.vendor_device_id||'—')}</td><td>${badge(deviceStatus(d))}</td><td>${escapeHtml(state.liveSnapshot?.connections.find(item=>item.mac===d.vendor_mac)?.onlineTimeVendor||date(d.last_seen_at))}</td></tr>`)))}${panel('وحدات قيد التجهيز','<p class="details">قواعد التنبيه الأربع، سجل الأتمتة، شرائح الاتصال، محرر LED، وتصدير البيانات تحتاج توثيقًا إضافيًا أو تحققًا مع موديل الجهاز.</p>')}`)}
function profile(){return page('حسابي','غيّر كلمة المرور الأولية بعد أول دخول، واحتفظ بها في مكان آمن.',panel('تغيير كلمة المرور',`<form id="password-form" class="form-grid"><label>كلمة المرور الحالية<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>كلمة المرور الجديدة<input name="newPassword" type="password" autocomplete="new-password" minlength="12" required></label><div class="actions"><button class="primary">تحديث كلمة المرور</button></div></form>`))}
const views={admin:adminView,overview,sites:sitesView,monitoring,control,alerts:alertsView,history:historyView,users:usersView,equipment,media,integration,profile};
function render(){if(!owner()&&!new Set(['overview','monitoring','control','alerts','history','profile']).has(state.view))state.view='overview';
  if(window.garden&&state.view==='overview'&&!state.siteId)state.siteId=state.sites[0]?.id||'';
  syncMonitor();
  nav();
  $('#page-title').textContent=labels[state.view];
  $('#current-tab-title').textContent=labels[state.view];
  const focusKey=document.activeElement?.dataset?.gardenKey;
  $('#content').innerHTML=views[state.view]();
  window.garden?.sync(focusKey);
}
function formData(form){return Object.fromEntries(new FormData(form).entries())}
async function submitForm(event){
  event.preventDefault();const form=event.target;
  try{
    if(form.id==='vendor-history-form'){
      const values=formData(form),sensor=scoped(state.devices).find(device=>device.id===values.deviceId&&device.vendor_data_class);
      if(!sensor)throw new Error('الحساس غير متاح لهذا البيت');
      const fromDate=new Date(`${values.from}T00:00:00Z`),toDate=new Date(`${values.to}T00:00:00Z`);
      toDate.setUTCDate(toDate.getUTCDate()+1);
      if(!Number.isFinite(fromDate.getTime())||!Number.isFinite(toDate.getTime())||toDate<=fromDate||toDate-fromDate>14*24*60*60*1000)throw new Error('اختَر فترة من يوم إلى 14 يومًا');
      const tenantId=state.tenantId;
      state.historyDeviceId=sensor.id;state.historyFrom=values.from;state.historyTo=values.to;state.historyInterval=values.interval;state.historyPoints=null;state.historyError='';state.historyLoading=true;render();
      try{
        const query=new URLSearchParams({from:`${values.from}T00:00:00`,to:toDate.toISOString().slice(0,19),interval:values.interval});
        const result=await api(`/api/tenants/${tenantId}/devices/${sensor.id}/history?${query}`);
        if(state.tenantId===tenantId&&sensor.id===state.historyDeviceId){state.historyPoints=result.points;state.historyUnit=result.unit}
      }catch(error){if(state.tenantId===tenantId&&sensor.id===state.historyDeviceId)state.historyError=`تعذر جلب سجل المورد: ${error.message}`}
      finally{state.historyLoading=false;render()}
      return;
    }
    if(form.id==='login-form'){
      const credentials=formData(form);await post('/api/login',credentials);$('#login-error').textContent='';form.reset();state.me=await api('/api/me');state.view=owner()?'admin':'overview';showApp();await loadTenants();window.fieldWatch?.openRequested();return;
    }
    if(form.id==='customer-form'){
      await post('/api/admin/customers',formData(form));toast('تم إنشاء حساب العميل. أرسل بيانات الدخول له بطريقة آمنة.');form.reset();state.view='admin';await loadTenants();return;
    }
    if(form.id==='device-form'){
      await post('/api/admin/devices',{...formData(form),tenantId:state.tenantId});toast('تم تخصيص الجهاز للعميل.');form.reset();await loadTenants();return;
    }
    if(form.id==='vendor-import-form'){
      const result=await post('/api/admin/vendor/import',{...formData(form),tenantId:state.tenantId});
      toast(`تم ربط ${result.imported} جهازًا بالبيت. لا توجد أوامر تشغيل مفعلة.`);
      await loadTenants();return;
    }
    if(form.id==='farm-form'){await post(scope('farms'),formData(form));toast('تمت إضافة المزرعة');}
    if(form.id==='site-form'){await post(scope('sites'),formData(form));toast('تمت إضافة البيت');}
    if(form.id==='user-form'){
      const data=formData(form);data.siteIds=[...form.querySelectorAll('input[name="siteIds"]:checked')].map(x=>x.value);
      await post(scope('users'),data);toast('تم إنشاء الحساب. شارك بيانات الدخول بطريقة آمنة.');
    }
    if(form.id==='support-form'){await post(scope('support-grants'),formData(form));toast('تم منح وصول الدعم المؤقت');}
    if(form.id==='password-form'){await post('/api/me/password',formData(form));toast('تم تغيير كلمة المرور');}
    if(form.dataset.userScope){
      const data={role:form.elements.role.value,siteIds:[...form.querySelectorAll('input[name="siteIds"]:checked')].map(x=>x.value)};
      await api(scope(`users/${form.dataset.userScope}/scope`),{method:'PUT',body:JSON.stringify(data)});toast('تم تحديث الصلاحيات');
    }
    form.reset();await loadTenant();
  }catch(error){if(form.id==='login-form')$('#login-error').textContent='تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.';else toast(`تعذر الحفظ: ${error.message}`)}
}
function downloadCsv(){
  const rows=[['البيت','الجهاز','الحساس','القراءة','الوحدة','وقت القياس','وقت الوصول'],...scoped(state.readings).map(r=>[siteName(r.site_id),deviceName(r.device_id),r.channel,r.value,r.unit,r.measured_at,r.received_at])];
  const content='\uFEFF'+rows.map(row=>row.map(value=>`"${String(value??'').replaceAll('"','""')}"`).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='mig-farm-readings.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function sendDeviceCommands(devices,action){
  if(!devices.length||!devices.every(device=>canSend(device,action))){toast('الأمر غير متاح لجهاز واحد أو أكثر.');return}
  const value=action==='percentage'?Number(state.openingDegree):undefined;
  if(action==='percentage'&&(state.openingDegree===''||!Number.isInteger(value)||value<0||value>100)){toast('أدخل نسبة فتح من 0 إلى 100.');return}
  const quickLabel=state.view==='overview'&&({open:'تشغيل',close:'إيقاف'})[action];
  const description=`${quickLabel||commandLabel(action)}${action==='percentage'?` ${value}%`:''}`;
  const confirmation=window.migFarmLanguage?.current==='en'
    ?`Send “${quickLabel?(action==='open'?'Turn on':'Turn off'):window.migFarmLanguage?.translate(description)??description}” to ${devices.length===1?`“${devices[0].name}”`:`${devices.length} devices` }?`
    :`إرسال «${description}» إلى ${devices.length===1?`«${devices[0].name}»`:`${devices.length} أجهزة`}؟`;
  if(!window.confirm(confirmation))return;
  if(!devices.every(device=>canSend(device,action))){toast('انتهت صلاحية الفحص. حدّث الاتصال ثم أعد المحاولة.');return}
  const tenantId=state.tenantId,siteId=state.siteId;
  let accepted=0,failed=0,unconfigured=false,uncertain=false;
  sending=true;render();
  try{
    for(const device of devices){
      if(state.tenantId!==tenantId||state.siteId!==siteId||!state.me)break;
      try{
        const result=await post(`/api/tenants/${tenantId}/commands`,{deviceId:device.id,action,...(value===undefined?{}:{value})},{'Idempotency-Key':crypto.randomUUID()});
        if(!['sent','confirmed'].includes(result.command?.state)){uncertain=true;break}
        accepted++;
      }catch(error){
        failed++;
        if(error.message==='PROVIDER_NOT_CONFIGURED')unconfigured=true;
        if(error instanceof TypeError||error.message==='INVALID_RESPONSE'||error.message==='INTERNAL_ERROR'){uncertain=true;break}
      }
    }
    if(tenantId!==state.tenantId||!state.me)return;
    try{await loadTenant()}catch{uncertain=true}
  }finally{sending=false;if(state.me)render()}
  if(uncertain){toast('نتيجة الطلب غير مؤكدة. راجع السجل وحالة الجهاز قبل تكراره.');return}
  toast(unconfigured?'موصل Xiaoma غير متاح؛ لم يُنفذ أي أمر فعلي.':`سُجل ${accepted} طلب، وتعذر ${failed}. إرسال الطلب لا يؤكد حركة الجهاز؛ راجع حالة Xiaoma.`);
}
document.addEventListener('submit',submitForm);
window.addEventListener('migfarm:languagechange',()=>{if(state.me&&!$('#app-screen').hidden)render()});
document.addEventListener('input',event=>{if(event.target.id==='opening-degree')state.openingDegree=event.target.value});
document.addEventListener('change',async event=>{
  if(event.target.id==='tenant-select'){state.tenantId=event.target.value;state.siteId='';try{await loadTenant()}catch(error){toast(error.message)}}
  if(event.target.id==='site-filter'){window.garden?.reset();resetApiReport();state.siteId=event.target.value;state.live=null;state.diagnosis=null;state.diagnosisError='';state.historyPoints=null;state.historyDeviceId='';state.historyError='';state.selectedDeviceIds.clear();render()}
  if(event.target.id==='select-all-devices'){state.selectedDeviceIds=event.target.checked?new Set(visibleControlDevices().map(d=>d.id)):new Set();render()}
  if(event.target.matches('[data-select-device]')){if(event.target.checked)state.selectedDeviceIds.add(event.target.dataset.selectDevice);else state.selectedDeviceIds.delete(event.target.dataset.selectDevice);render()}
});
document.addEventListener('click',async event=>{
  if(event.target.closest('#mobile-menu-toggle')){setMobileMenu(!$('.sidebar').classList.contains('mobile-open'));return}
  if(event.target.closest('#refresh-controls')){await pollControls(monitor);return}
  if(event.target.closest('#check-apis')){await inspectVendorApis();return}
  if(event.target.closest('#diagnose-vendor')){await diagnoseVendor();return}
  if(event.target.closest('#refresh-vendor-readings')){await refreshVendorReadings();return}
  const controlStatus=event.target.closest('[data-control-status]');
  if(controlStatus){
    const deviceId=controlStatus.dataset.controlStatus,tenantId=state.tenantId;
    state.controlStatuses[deviceId]={loading:true};render();
    try{const result=await api(`/api/tenants/${tenantId}/devices/${deviceId}/control-status`);if(state.tenantId===tenantId){state.controlStatuses[deviceId]={statusCode:result.statusCode,checkedAt:new Date().toISOString(),connection:result.connection};rememberConnection(state.devices.find(d=>d.id===deviceId),result.connection)}}
    catch(error){if(state.tenantId===tenantId)state.controlStatuses[deviceId]={error:error.message}}
    if(state.tenantId===tenantId)render();return;
  }
  const readinessButton=event.target.closest('[data-control-readiness]');
  if(readinessButton){
    const deviceId=readinessButton.dataset.controlReadiness,tenantId=state.tenantId;
    state.controlReadiness[deviceId]={loading:true};render();
    try{const result=await api(`/api/tenants/${tenantId}/devices/${deviceId}/command-readiness`);if(state.tenantId===tenantId)rememberChannel(state.devices.find(d=>d.id===deviceId),result)}
    catch(error){if(state.tenantId===tenantId)state.controlReadiness[deviceId]={error:error.message}}
    if(state.tenantId===tenantId)render();return;
  }
  const logButton=event.target.closest('[data-control-log]');
  if(logButton){
    const deviceId=logButton.dataset.controlLog,tenantId=state.tenantId;
    state.controlLogs[deviceId]={loading:true};render();
    try{const result=await api(`/api/tenants/${tenantId}/devices/${deviceId}/control-log`);if(state.tenantId===tenantId)state.controlLogs[deviceId]=result}
    catch(error){if(state.tenantId===tenantId)state.controlLogs[deviceId]={error:error.message}}
    if(state.tenantId===tenantId)render();return;
  }
  const commandStatus=event.target.closest('[data-command-status]');
  if(commandStatus){
    try{
      const result=await api(scope(`commands/${commandStatus.dataset.commandStatus}`));
      const index=state.commands.findIndex(item=>item.id===result.command.id);
      if(index>=0)state.commands[index]=result.command;
      render();toast(commandOutcome(result.command));
    }catch(error){toast(`تعذر فحص نتيجة الأمر: ${error.message}`)}return;
  }
  if(event.target.closest('#load-vendor-devices')){
    try{state.vendorDevices=(await api('/api/admin/vendor/devices')).devices;render();toast(`تم جلب ${state.vendorDevices.length} جهازًا`)}
    catch(error){toast(`تعذر جلب الأجهزة: ${error.message}`)}return;
  }
  const liveButton=event.target.closest('[data-live-device]');
  if(liveButton){
    try{state.live=await api(scope(`devices/${liveButton.dataset.liveDevice}/live`));render();toast('تم تحديث القراءة الحية')}
    catch(error){toast(`تعذر جلب القراءة: ${error.message}`)}return;
  }
  const customer=event.target.closest('[data-open-customer]');if(customer){state.tenantId=customer.dataset.openCustomer;state.siteId='';$('#tenant-select').value=state.tenantId;await loadTenant();state.view='admin';render();return}
  const mode=event.target.closest('[data-control-mode]');if(mode){state.controlMode=mode.dataset.controlMode;state.selectedDeviceIds.clear();render();return}
  const bulk=event.target.closest('[data-bulk-action]');if(bulk){await sendDeviceCommands(visibleControlDevices().filter(d=>state.selectedDeviceIds.has(d.id)),bulk.dataset.bulkAction);return}
  const view=event.target.closest('[data-view]');if(view){state.view=view.dataset.view;setMobileMenu(false);render();$('#content').focus({preventScroll:true});window.scrollTo(0,0);return}
  const site=event.target.closest('[data-select-site]');if(site){window.garden?.reset();state.historyPoints=null;state.historyDeviceId='';state.selectedDeviceIds.clear();resetApiReport();state.diagnosis=null;state.siteId=site.dataset.selectSite;state.view='monitoring';render();return}
  if(event.target.closest('#export-csv')){downloadCsv();return}
  if(event.target.closest('#logout')){try{await post('/api/logout',{})}finally{showLogin()};return}
  const reset=event.target.closest('[data-reset-password]');
  if(reset){openCustomerPassword(reset.dataset.resetPassword);return}
  const remove=event.target.closest('[data-remove-user]');if(remove){
    if(!window.confirm(window.migFarmLanguage?.current==='en'
      ?`Remove access for “${remove.dataset.removeEmail}” from this customer?`
      :`سحب وصول «${remove.dataset.removeEmail}» من هذا العميل؟`))return;
    try{await api(scope(`users/${remove.dataset.removeUser}`),{method:'DELETE'});await loadTenant();toast('تم سحب الوصول')}
    catch(error){toast(`تعذر سحب الوصول: ${error.message}`)}return;
  }
  const acknowledge=event.target.closest('[data-ack]');if(acknowledge){try{await post(scope(`alerts/${acknowledge.dataset.ack}/ack`),{});await refreshAlertState();toast('تم تسجيل الاطلاع')}catch(error){toast(error.message)}return}
  const command=event.target.closest('[data-command]');if(command){
    const device=state.devices.find(d=>d.id===command.dataset.command);if(device)await sendDeviceCommands([device],command.dataset.action);
  }
});
function resumeMonitor(){
  if(state.me&&watchesControls()){stopMonitor();render()}
}
document.addEventListener('visibilitychange',resumeMonitor);
window.addEventListener('online',resumeMonitor);
window.addEventListener('offline',resumeMonitor);
boot();
setInterval(()=>{if(state.me&&state.tenantId){void refreshVendorReadings();void refreshAlertState()}},5*60*1000);
