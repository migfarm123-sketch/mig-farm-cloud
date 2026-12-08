const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const labels={admin:'لوحة إدارة MIG Farm',overview:'لوحة العميل',sites:'المزارع والبيوت',monitoring:'القراءات',control:'التحكم',alerts:'التنبيهات',history:'السجل',users:'المستخدمون',equipment:'الأجهزة الخارجية',media:'الكاميرات والنمو',integration:'الربط والتشخيص',profile:'حسابي'};
const roleLabels={owner:'وصول كامل للعميل',engineer:'فني',worker:'عميل',viewer:'مشاهد',support:'دعم MIG'};
const state={me:null,tenants:[],adminCustomers:[],tenantId:null,view:'overview',siteId:'',farms:[],sites:[],devices:[],readings:[],alerts:[],commands:[],audit:[],users:[]};
let toastTimer;
function toast(message){const node=$('#toast');node.textContent=message;node.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.hidden=true,5000)}
async function api(path,options={}){
  const response=await fetch(path,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...options.headers}});
  let result;try{result=await response.json()}catch{result={error:'INVALID_RESPONSE'}}
  if(!response.ok)throw new Error(result.error||`HTTP_${response.status}`);
  return result;
}
const scope=path=>`/api/tenants/${state.tenantId}/${path}`;
const post=(path,body,headers={})=>api(path,{method:'POST',headers,body:JSON.stringify(body)});
const page=(title,description,body)=>`<div class="page-head"><span class="eyebrow">MIG FARM CLOUD</span><h2>${title}</h2><p>${description}</p></div>${body}`;
const panel=(title,content)=>`<section class="panel"><h3>${title}</h3>${content}</section>`;
const table=(heads,rows)=>`<div class="table-scroll"><table class="data-table"><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td class="empty" colspan="${heads.length}">لا توجد بيانات متاحة بعد.</td></tr>`}</tbody></table></div>`;
const badge=value=>`<span class="badge ${escapeHtml(value)}">${escapeHtml(({online:'متصل',offline:'غير متصل',unknown:'غير معروف',confirmed:'تأكد التنفيذ',sent:'أُرسل',submitting:'جارٍ الإرسال',failed:'فشل',unconfirmed:'غير مؤكد',expired:'انتهت المهلة'})[value]||value)}</span>`;
const date=value=>value?new Date(value).toLocaleString('ar-EG'):'—';
const myRole=()=>state.tenants.find(t=>t.id===state.tenantId)?.role;
const owner=()=>state.me?.platformOwner===true;
const siteName=id=>state.sites.find(s=>s.id===id)?.name||'بيت غير متاح';
const deviceName=id=>state.devices.find(d=>d.id===id)?.name||'جهاز غير متاح';
const scoped=items=>state.siteId?items.filter(x=>x.site_id===state.siteId):items;
function showLogin(){state.me=null;state.tenantId=null;state.siteId='';state.view='overview';state.tenants=[];state.adminCustomers=[];state.farms=[];state.sites=[];state.devices=[];state.readings=[];state.alerts=[];state.commands=[];state.audit=[];state.users=[];$('#content').innerHTML='';$('#nav').innerHTML='';$('#login-screen').hidden=false;$('#app-screen').hidden=true}
function showApp(){ $('#login-screen').hidden=true;$('#app-screen').hidden=false;$('#user-email').textContent=state.me.email;}
async function boot(){
  try{state.me=await api('/api/me');state.view=owner()?'admin':'overview';showApp();await loadTenants()}catch{showLogin()}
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
async function loadTenant(){
  const paths=['farms','sites','devices','readings','alerts','commands'];
  const results=await Promise.all(paths.map(path=>api(scope(path))));
  for(let i=0;i<paths.length;i++)state[paths[i]]=results[i][paths[i]];
  if(!state.sites.some(s=>s.id===state.siteId))state.siteId='';
  if(owner()){
    const [audit,users]=await Promise.all([api(scope('audit')),api(scope('users'))]);
    state.audit=audit.events;state.users=users.users;
  }else{state.audit=[];state.users=[]}
  render();
}
function nav(){
  const customerViews=new Set(['overview','monitoring','control','alerts','history','profile']);
  $('#nav').innerHTML=Object.entries(labels).filter(([key])=>owner()?true:customerViews.has(key)).map(([key,title])=>`<button type="button" data-view="${key}" class="${state.view===key?'active':''}">${title}</button>`).join('');
}
function siteSelect(){return `<select id="site-filter" aria-label="تصفية حسب البيت"><option value="">كل البيوت المصرح بها</option>${state.sites.map(site=>`<option value="${site.id}" ${site.id===state.siteId?'selected':''}>${escapeHtml(site.name)}</option>`).join('')}</select>`}
function freshness(reading){if(!reading)return 'لا توجد قراءة';const age=Date.now()-Date.parse(reading.measured_at);return age>60*60*1000?`قديمة · ${date(reading.measured_at)}`:`${date(reading.measured_at)}`}
function overview(){
  const latest=scoped(state.readings)[0];
  return page('أجهزتي وقراءاتي','القراءات والأوامر الخاصة بالأجهزة المسجلة على حسابك فقط.',
    `<div class="notice warn">${latest?'راجع توقيت كل قراءة قبل اتخاذ قرار تشغيل.':'بانتظار وصول قراءات جهازك بعد ربط API الرسمي.'}</div><div class="grid">
    <div class="card"><small>أجهزتي</small><strong>${state.devices.length}</strong></div><div class="card"><small>القراءات المسجلة</small><strong>${state.readings.length}</strong></div><div class="card"><small>الأجهزة المتصلة</small><strong>${state.devices.filter(d=>d.connection_status==='online').length}</strong></div><div class="card"><small>التنبيهات غير المقروءة</small><strong>${state.alerts.filter(a=>!a.acknowledged_at).length}</strong></div></div>
    ${panel('آخر قراءة',latest?`<div class="row"><strong>${escapeHtml(latest.channel)}: ${escapeHtml(latest.value)} ${escapeHtml(latest.unit)}</strong><span class="details">${freshness(latest)}</span></div><p class="details">${escapeHtml(siteName(latest.site_id))} · وصولها: ${date(latest.received_at)}</p>`:'<p class="details">بانتظار ربط الجهاز والحساس.</p>')}
    ${panel('أجهزتي',state.devices.length?`<div class="grid">${state.devices.map(d=>`<div class="card site-card"><small>${escapeHtml(siteName(d.site_id))} · ${escapeHtml(d.kind)}</small><strong>${escapeHtml(d.name)}</strong><p>${badge(d.connection_status)}</p><button class="secondary" type="button" data-view="monitoring">عرض القراءات</button></div>`).join('')}</div>`:'<p class="details">لم تُخصص لك أجهزة بعد.</p>')}`);
}
function adminView(){
  const customerRows=state.adminCustomers.map(c=>`<tr><td>${escapeHtml(c.name)}</td><td>${c.user_count}</td><td>${c.device_count}</td><td><button class="secondary" type="button" data-open-customer="${c.id}">فتح العميل</button></td></tr>`);
  return page('لوحة إدارة MIG Farm','إدارة العملاء وربط الأجهزة بحساباتهم. كل عميل يدخل إلى بياناته فقط.',
    `<div class="grid"><div class="card"><small>العملاء</small><strong>${state.adminCustomers.length}</strong></div><div class="card"><small>الأجهزة المسجلة</small><strong>${state.adminCustomers.reduce((n,c)=>n+c.device_count,0)}</strong></div></div>
    ${panel('العملاء',table(['العميل','الحسابات','الأجهزة','الإجراء'],customerRows))}
    ${panel('إضافة عميل بعد البيع',`<form id="customer-form" class="form-grid"><label>اسم العميل أو المزرعة<input name="name" required maxlength="120"></label><label>بريد العميل<input type="email" name="email" required></label><label>كلمة مرور أولية<input type="password" name="password" minlength="12" autocomplete="new-password" required></label><div class="actions"><button class="primary">إنشاء حساب العميل</button></div></form>`)}
    ${state.tenantId?panel(`تخصيص جهاز إلى ${escapeHtml(state.tenants.find(t=>t.id===state.tenantId)?.name||'العميل')}`,`<form id="device-form" class="form-grid"><label>اسم الجهاز<input name="name" required maxlength="120"></label><label>النوع أو الموديل<input name="kind" required maxlength="80"></label><label>معرف الجهاز لدى المورد، إن وجد<input name="vendorDeviceId" maxlength="120"></label><label>الموقع<select name="siteId" required>${state.sites.map(s=>`<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}</select></label><div class="actions"><button class="primary">تخصيص الجهاز</button></div></form><p class="details">إضافة الجهاز لا تفعّل الاتصال أو الأوامر حتى يصل توثيق API الرسمي.</p>`):''}`);
}
function sitesView(){
  const farms=table(['المزرعة','البيوت'],state.farms.map(f=>`<tr><td>${escapeHtml(f.name)}</td><td>${state.sites.filter(s=>s.farm_id===f.id).length}</td></tr>`));
  const sites=table(['البيت','المزرعة','الإجراء'],state.sites.map(s=>`<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(state.farms.find(f=>f.id===s.farm_id)?.name||'—')}</td><td><button class="secondary" type="button" data-select-site="${s.id}">فتح</button></td></tr>`));
  return page('المزارع والبيوت','تقسيم واضح لكل عميل، مع صلاحيات على مستوى البيت.',panel('المزارع',farms)+panel('البيوت',sites)+(owner()?panel('إضافة مزرعة',`<form id="farm-form" class="form-grid"><label>اسم المزرعة<input name="name" required maxlength="120"></label><div class="actions"><button class="primary">حفظ المزرعة</button></div></form>`)+panel('إضافة بيت',`<form id="site-form" class="form-grid"><label>المزرعة<select name="farmId" required>${state.farms.map(f=>`<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('')}</select></label><label>اسم البيت<input name="name" required maxlength="120"></label><div class="actions"><button class="primary" ${state.farms.length?'':'disabled'}>حفظ البيت</button></div></form>`):''));
}
function monitoring(){
  const rows=scoped(state.readings).map(r=>`<tr><td>${escapeHtml(siteName(r.site_id))}</td><td>${escapeHtml(deviceName(r.device_id))}</td><td>${escapeHtml(r.channel)}</td><td>${escapeHtml(r.value)} ${escapeHtml(r.unit)}</td><td>${date(r.measured_at)}</td><td>${date(r.received_at)}</td></tr>`);
  return page('مراقبة الحساسات','وقت القياس ووقت وصول القراءة منفصلان لتمييز البيانات المتأخرة.',`<div class="toolbar">${siteSelect()}</div>${panel('القراءات',table(['البيت','الجهاز','الحساس','القراءة','وقت القياس','وقت الوصول'],rows))}`);
}
function control(){
  const canControl=['owner','engineer','worker'].includes(myRole());
  const devices=scoped(state.devices);
  return page('التحكم بالأجهزة','الأوامر تُسجل قبل الإرسال، ثم يُعرض تأكيد الجهاز منفصلًا عن قبول الطلب.',`<div class="notice warn">لا تُرسل أوامر فعلية قبل إعداد API الرسمي، معرفات الجهاز، وقدرات الموديل. يتوقف الطلب بأمان إذا لم يتوفر الربط.</div><div class="toolbar">${siteSelect()}</div>${panel('الأجهزة',table(['البيت','الجهاز','النوع','الاتصال','آخر اتصال','الأوامر'],devices.map(d=>`<tr><td>${escapeHtml(siteName(d.site_id))}</td><td>${escapeHtml(d.name)}</td><td>${escapeHtml(d.kind)}</td><td>${badge(d.connection_status)}</td><td>${date(d.last_seen_at)}</td><td>${(Array.isArray(d.capabilities)?d.capabilities:[]).map(action=>`<button class="secondary device-action" type="button" data-command="${d.id}" data-action="${escapeHtml(action)}" ${canControl&&d.connection_status==='online'?'':'disabled'}>${escapeHtml(action)}</button>`).join(' ')||'—'}</td></tr>`)))}
  ${panel('حالات الأوامر',table(['الجهاز','الأمر','الحالة','التوقيت'],scoped(state.commands).slice(0,20).map(c=>`<tr><td>${escapeHtml(deviceName(c.device_id))}</td><td>${escapeHtml(c.action)}</td><td>${badge(c.state)}</td><td>${date(c.created_at)}</td></tr>`)))}`);
}
function alertsView(){
  return page('التنبيهات','البلاغات مرتبطة ببيت وجهاز ووقت حدوثها.',`<div class="toolbar">${siteSelect()}</div>${panel('التنبيهات',table(['البيت','البلاغ','الأهمية','الوقت','الحالة'],scoped(state.alerts).map(a=>`<tr><td>${escapeHtml(siteName(a.site_id))}</td><td>${escapeHtml(a.title)}</td><td>${escapeHtml(a.severity)}</td><td>${date(a.occurred_at)}</td><td>${a.acknowledged_at?'مقروء':myRole()==='viewer'||myRole()==='support'?'جديد':`<button class="secondary" data-ack="${a.id}" type="button">تأكيد الاطلاع</button>`}</td></tr>`)))}`);
}
function historyView(){
  const readings=scoped(state.readings).map(r=>`<tr><td>قراءة ${escapeHtml(r.channel)}</td><td>${escapeHtml(siteName(r.site_id))}</td><td>${date(r.measured_at)}</td><td>${escapeHtml(r.value)} ${escapeHtml(r.unit)}</td></tr>`);
  const commands=scoped(state.commands).map(c=>`<tr><td>أمر ${escapeHtml(c.action)}</td><td>${escapeHtml(siteName(c.site_id))}</td><td>${date(c.created_at)}</td><td>${badge(c.state)}</td></tr>`);
  return page('السجل','القراءات والأوامر المتاحة لحسابك فقط.',`<div class="toolbar">${siteSelect()}<button id="export-csv" class="secondary" type="button">تصدير القراءات CSV</button></div>${panel('الأحداث',table(['الحدث','البيت','التوقيت','النتيجة'],[...readings,...commands]))}${owner()?panel('سجل التدقيق',table(['الإجراء','المستخدم','الوقت'],state.audit.map(a=>`<tr><td>${escapeHtml(a.action)}</td><td>${escapeHtml(a.actor_user_id)}</td><td>${date(a.created_at)}</td></tr>`))):''}`);
}
function usersView(){
  if(!owner())return page('المستخدمون','لا توجد صلاحية لهذه الصفحة.','');
  const members=state.users.map(member=>`<section class="panel"><div class="row"><div><strong>${escapeHtml(member.email)}</strong><p class="details">${roleLabels[member.role]||member.role}${member.expires_at?` · ينتهي ${date(member.expires_at)}`:''}</p></div>${member.id===state.me.id?'<span class="badge">حسابك</span>':`<button class="ghost" type="button" data-remove-user="${member.id}" data-remove-email="${escapeHtml(member.email)}">سحب الوصول</button>`}</div>${member.id===state.me.id||member.role==='support'?'':`<form data-user-scope="${member.id}"><div class="form-grid"><label>الدور<select name="role">${['viewer','worker','engineer'].map(role=>`<option value="${role}" ${role===member.role?'selected':''}>${roleLabels[role]}</option>`).join('')}</select></label></div><div class="check-grid">${state.sites.map(site=>`<label><input type="checkbox" name="siteIds" value="${site.id}" ${member.siteIds.includes(site.id)?'checked':''}> ${escapeHtml(site.name)}</label>`).join('')}</div><div class="actions"><button class="secondary">حفظ الصلاحيات</button></div></form>`}</section>`).join('');
  return page('المستخدمون والصلاحيات','أنشئ حسابًا وحدد دوره والبيوت التي يراها. دخول الدعم محدود بمدة ويسجل في التدقيق.',panel('أعضاء العميل',members||'<p class="details">لا توجد حسابات.</p>')+panel('إضافة مستخدم',`<form id="user-form"><div class="form-grid"><label>البريد الإلكتروني<input type="email" name="email" required></label><label>كلمة مرور أولية<input type="password" name="password" minlength="12" required></label><label>الدور<select name="role"><option value="viewer">مشاهد</option><option value="worker">عميل</option><option value="engineer">فني</option></select></label></div><h4>البيوت المتاحة</h4><div class="check-grid">${state.sites.map(s=>`<label><input type="checkbox" name="siteIds" value="${s.id}"> ${escapeHtml(s.name)}</label>`).join('')||'أنشئ بيتًا أولًا.'}</div><div class="actions"><button class="primary">إنشاء الحساب</button></div></form>`)+panel('إذن دعم مؤقت',`<form id="support-form" class="form-grid"><label>بريد موظف الدعم المسجل<input type="email" name="email" required></label><label>المدة بالدقائق<input type="number" name="minutes" min="1" max="1440" value="30" required></label><div class="actions"><button class="secondary">منح الوصول</button></div></form>`));
}
function equipment(){return page('الأجهزة الخارجية','الري، رصد الآفات، محطة الطقس، رطوبة التربة، ومراقبة الشتلات.',`<div class="notice">تُفعّل الوحدات بحسب موديل الجهاز وقنواته بعد وصول توثيق Xiaoma.</div><div class="grid">${['نظام الري','رصد الآفات','محطة الطقس','رطوبة التربة','مراقبة الشتلات'].map(name=>`<div class="card"><small>بانتظار الربط</small><strong>${name}</strong></div>`).join('')}</div>`)}
function media(){return page('الكاميرات ونمو المحصول','الفيديو المباشر، تحريك الكاميرا، وصور تتبع نمو المحصول تعتمد على قدرات أجهزة التصوير.',panel('الكاميرات','<p class="details">لا توجد كاميرات مرتبطة.</p>')+panel('نمو المحصول','<p class="details">لا توجد إطارات أو فيديو نمو مرتبط.</p>'))}
function integration(){return page('الربط والتشخيص','نقطة جمع الجهاز والبيت، ومعرفة حالة الاتصال والقدرات التي يسمح بها الموديل.',`<div class="notice warn">موصل Xiaoma غير مُعد حتى يصل توثيق API وأرقام الموديلات. لا توجد نقاط نهاية مفترضة.</div>${panel('الأجهزة المسجلة',table(['البيت','الاسم','النوع','معرف المورد','الاتصال','آخر اتصال'],state.devices.map(d=>`<tr><td>${escapeHtml(siteName(d.site_id))}</td><td>${escapeHtml(d.name)}</td><td>${escapeHtml(d.kind)}</td><td>${escapeHtml(d.vendor_device_id||'—')}</td><td>${badge(d.connection_status)}</td><td>${date(d.last_seen_at)}</td></tr>`)))}${panel('وحدات قيد التجهيز','<p class="details">قواعد التنبيه الأربع، سجل الأتمتة، شرائح الاتصال، محرر LED، وتصدير البيانات ستتصل بوظائف المورد بعد التحقق من الدعم الفعلي لكل موديل.</p>')}`)}
function profile(){return page('حسابي','غيّر كلمة المرور الأولية بعد أول دخول، واحتفظ بها في مكان آمن.',panel('تغيير كلمة المرور',`<form id="password-form" class="form-grid"><label>كلمة المرور الحالية<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>كلمة المرور الجديدة<input name="newPassword" type="password" autocomplete="new-password" minlength="12" required></label><div class="actions"><button class="primary">تحديث كلمة المرور</button></div></form>`))}
const views={admin:adminView,overview,sites:sitesView,monitoring,control,alerts:alertsView,history:historyView,users:usersView,equipment,media,integration,profile};
function render(){if(!owner()&&!new Set(['overview','monitoring','control','alerts','history','profile']).has(state.view))state.view='overview';nav();$('#page-title').textContent=labels[state.view];$('#content').innerHTML=views[state.view]();}
function formData(form){return Object.fromEntries(new FormData(form).entries())}
async function submitForm(event){
  event.preventDefault();const form=event.target;
  try{
    if(form.id==='login-form'){
      const credentials=formData(form);await post('/api/login',credentials);$('#login-error').textContent='';form.reset();state.me=await api('/api/me');state.view=owner()?'admin':'overview';showApp();await loadTenants();return;
    }
    if(form.id==='customer-form'){
      await post('/api/admin/customers',formData(form));toast('تم إنشاء حساب العميل. أرسل بيانات الدخول له بطريقة آمنة.');form.reset();state.view='admin';await loadTenants();return;
    }
    if(form.id==='device-form'){
      await post('/api/admin/devices',{...formData(form),tenantId:state.tenantId});toast('تم تخصيص الجهاز للعميل.');form.reset();await loadTenants();return;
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
document.addEventListener('submit',submitForm);
document.addEventListener('change',async event=>{
  if(event.target.id==='tenant-select'){state.tenantId=event.target.value;state.siteId='';try{await loadTenant()}catch(error){toast(error.message)}}
  if(event.target.id==='site-filter'){state.siteId=event.target.value;render()}
});
document.addEventListener('click',async event=>{
  const customer=event.target.closest('[data-open-customer]');if(customer){state.tenantId=customer.dataset.openCustomer;state.siteId='';$('#tenant-select').value=state.tenantId;await loadTenant();state.view='admin';render();return}
  const view=event.target.closest('[data-view]');if(view){state.view=view.dataset.view;render();$('#content').focus();return}
  const site=event.target.closest('[data-select-site]');if(site){state.siteId=site.dataset.selectSite;state.view='monitoring';render();return}
  if(event.target.closest('#export-csv')){downloadCsv();return}
  if(event.target.closest('#logout')){try{await post('/api/logout',{})}finally{showLogin()};return}
  const remove=event.target.closest('[data-remove-user]');if(remove){
    if(!window.confirm(`سحب وصول «${remove.dataset.removeEmail}» من هذا العميل؟`))return;
    try{await api(scope(`users/${remove.dataset.removeUser}`),{method:'DELETE'});await loadTenant();toast('تم سحب الوصول')}
    catch(error){toast(`تعذر سحب الوصول: ${error.message}`)}return;
  }
  const acknowledge=event.target.closest('[data-ack]');if(acknowledge){try{await post(scope(`alerts/${acknowledge.dataset.ack}/ack`),{});await loadTenant();toast('تم تسجيل الاطلاع')}catch(error){toast(error.message)}return}
  const command=event.target.closest('[data-command]');if(command){
    const device=state.devices.find(d=>d.id===command.dataset.command);if(!device)return;
    const action=command.dataset.action;
    if(!window.confirm(`إرسال الأمر «${action}» إلى «${device.name}»؟`))return;
    try{await post(scope('commands'),{deviceId:device.id,action},{'Idempotency-Key':crypto.randomUUID()});toast('سُجل الأمر. راجع حالة تأكيد الجهاز.');await loadTenant()}
    catch(error){toast(error.message==='PROVIDER_NOT_CONFIGURED'?'موصل الجهاز غير جاهز؛ لم يُنفذ أمر فعلي.':`تعذر إرسال الأمر: ${error.message}`);await loadTenant()}
  }
});
boot();
