// Additional product modules shown in the Xiaoma reference screenshots.
// All state on this static Site is explicitly illustrative and browser-local.
const moduleNav = [
  ['sites','إدارة البيوت','⌂'],['monitoring','مراقبة الحساسات','◉'],['outdoor','الأجهزة الخارجية','✿'],
  ['video','الكاميرات','▣'],['alarm-rules','إعداد التنبيهات','♧'],['history-detail','البيانات التاريخية','▤'],
  ['sim','شرائح الاتصال','▧'],['led','شاشات LED','▦'],['connections','اتصال الأجهزة','⌁'],['crop-growth','نمو المحصول','❋']
];
const moduleTitle = Object.fromEntries(moduleNav.map(([id,title])=>[id,title]));
const safe = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storeDemo=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
const loadDemo=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const makeNotice=message=>`<div class="notice"><span class="notice-icon">i</span><div><strong>وضع العرض التجريبي</strong><p>${message}</p></div></div>`;
const makeHeading=(kicker,title,description='')=>`<div class="page-heading"><span class="eyebrow">${kicker}</span><h1>${title}</h1><p>${description}</p></div>`;
const empty=(title,description='')=>`<div class="module-empty"><span class="module-empty-icon">◇</span><h3>${title}</h3><p>${description}</p></div>`;

const sidebar = document.querySelector('.sidebar');
const sideFoot = sidebar.querySelector('.side-foot');
const sideGroup=document.createElement('div');
sideGroup.innerHTML=`<div class="side-label extra-label">الوحدات</div><nav class="side-nav extra-nav">${moduleNav.map(([id,title,icon])=>`<button class="nav-item" data-view="${id}" type="button"><span class="nav-icon">${icon}</span>${title}</button>`).join('')}</nav>`;
sidebar.insertBefore(sideGroup,sideFoot);
sideFoot.classList.add('compact-foot');
// Match the vendor's navigation hierarchy while keeping Mig Farm ownership.
const primaryNav=sidebar.querySelector('.side-nav');
const navNames={overview:'الرئيسية',sites:'إدارة البيوت',operations:'نظام التحكم',monitoring:'نظام المراقبة',outdoor:'الأجهزة الخارجية',video:'كاميرات المراقبة','alarm-rules':'إعداد التنبيهات',alerts:'سجل التنبيهات','history-detail':'البيانات التاريخية',sim:'شرائح الاتصال',led:'شاشات LED',connections:'اتصال الأجهزة','crop-growth':'نمو المحصول',customers:'إدارة العملاء',history:'سجل العمليات'};
const navOrder=['overview','sites','operations','monitoring','outdoor','video','alarm-rules','alerts','history-detail','sim','led','connections','crop-growth','customers','history'];
for(const id of navOrder){const button=sidebar.querySelector(`.nav-item[data-view="${id}"]`);if(button){button.childNodes.forEach(node=>{if(node.nodeType===Node.TEXT_NODE)node.textContent=navNames[id]});primaryNav.append(button)}}
sidebar.querySelectorAll('.side-label,.extra-nav').forEach(node=>node.remove());
sideGroup.remove();
const mobileMore=document.querySelector('.mobile-nav [data-view="customers"]');
mobileMore.dataset.view='more';mobileMore.innerHTML='<span>☷</span>المزيد';

const main=document.querySelector('main');
main.insertAdjacentHTML('beforeend',`
<section class="view" id="view-more">${makeHeading('كل الوحدات','المزيد','انتقل إلى وحدات المنصة وإدارة MIG.')}<div class="module-grid">${moduleNav.map(([id,title,icon])=>`<button class="module-tile" data-view="${id}" type="button"><span>${icon}</span><strong>${title}</strong></button>`).join('')}<button class="module-tile" data-view="customers" type="button"><span>♙</span><strong>إدارة عملاء MIG</strong></button></div></section>
<section class="view" id="view-sites">${makeHeading('المزرعة والبيوت','إدارة البيوت','سمِّ البيوت التابعة لكل مزرعة، ثم اربط الجهاز وقنواته أثناء التجهيز.')}<div class="module-toolbar"><strong>مزرعة النخيل</strong><button class="secondary-button" id="add-site" type="button">إضافة بيت</button></div><div class="site-grid" id="site-management-cards"></div>${makeNotice('إضافة البيوت هنا تحفظ في متصفحك فقط؛ ربط الجهاز الفعلي يحتاج صلاحية الفني وواجهة المورد.')}</section>
<section class="view" id="view-monitoring">${makeHeading('البيانات البيئية','مراقبة الحساسات','قراءات الهواء والتربة ووقت كل قياس، مع فتح تاريخ الحساس.')}<div class="module-toolbar"><label for="monitor-site">البيت</label><select id="monitor-site"></select><span class="quiet-badge">بيانات التصميم المرجعي</span></div><div class="module-table-wrap"><table><thead><tr><th>الحساس</th><th>القراءة</th><th>الوحدة</th><th>وقت القياس</th><th>الحالة</th></tr></thead><tbody id="monitor-rows"></tbody></table></div><p class="disclaimer">لا توجد قراءة لحظية قبل ربط الجهاز والتحقق من وقت القياس ووقت وصول البيانات.</p></section>
<section class="view" id="view-outdoor">${makeHeading('المعدات الخارجية','الأجهزة الخارجية','تظهر الوحدات التي يدعمها الجهاز المركب فقط.')}<div class="segment-tabs" id="outdoor-tabs"></div><div id="outdoor-content"></div></section>
<section class="view" id="view-video">${makeHeading('المراقبة البصرية','الكاميرات','تظهر كاميرا البيت لمن مُنح صلاحية مشاهدتها.')}<div class="camera-layout"><div class="camera-stage">${empty('لا توجد كاميرا في هذا البيت','عند ربط كاميرا ستظهر الصورة المباشرة أو التسجيلات هنا.')}</div><aside class="camera-panel"><h3>قائمة الكاميرات</h3><p>لا توجد كاميرا مرتبطة.</p><hr><h3>التحكم بالكاميرا</h3><div class="camera-controls"><button disabled>↑</button><div><button disabled>→</button><button disabled>●</button><button disabled>←</button></div><button disabled>↓</button></div><p>التكبير والتركيز وقلب الصورة تتطلب كاميرا متوافقة.</p></aside></div></section>
<section class="view" id="view-alarm-rules">${makeHeading('قواعد الإشعار','إعداد التنبيهات','حدد نوع التنبيه والبيت أو الجهاز والمستلمين.')}<div class="segment-tabs" id="alarm-tabs"></div><div class="module-toolbar"><span>القواعد المعروضة أمثلة محفوظة في هذا المتصفح.</span><button class="secondary-button" id="add-alarm" type="button">إضافة قاعدة</button></div><div class="module-table-wrap"><table><thead><tr><th>اسم القاعدة</th><th>البيت</th><th>الفئة</th><th>الشرط</th><th>الحالة</th></tr></thead><tbody id="alarm-rule-rows"></tbody></table></div></section>
<section class="view" id="view-history-detail">${makeHeading('السجلات والتصدير','البيانات التاريخية','سجل أوامر البطاقات، الأتمتة، التحكم، وقراءات الحساسات.')}<div class="segment-tabs" id="history-tabs"></div><div class="module-toolbar"><label for="detail-site">البيت</label><select id="detail-site"></select><button class="secondary-button" id="export-history" type="button">تصدير CSV توضيحي</button></div><div class="module-table-wrap"><table><thead id="detail-history-head"></thead><tbody id="detail-history-rows"></tbody></table></div><p class="disclaimer">التصدير يشمل بيانات العرض فقط؛ المنتج الفعلي يطبق صلاحيات العميل على التصدير أيضًا.</p></section>
<section class="view" id="view-sim">${makeHeading('الاتصال','شرائح الاتصال','حالة الشريحة والرصيد والبيانات المتبقية وتاريخ انتهاء الباقة.')}<div class="segment-tabs" id="sim-tabs"><button class="active" data-sim-tab="cards">قائمة الشرائح</button><button data-sim-tab="orders">طلبات الشحن</button></div><div class="module-toolbar"><label for="sim-search">بحث</label><input id="sim-search" type="search" placeholder="اسم الشريحة أو رقمها" disabled><span class="quiet-badge">بانتظار واجهة المورد</span></div><div id="sim-content"></div></section>
<section class="view" id="view-led">${makeHeading('العرض الميداني','شاشات LED','محرر تمهيدي للنص والوقت والبيانات، يظهر فقط للعميل الذي لديه شاشة.')}<div class="segment-tabs" id="led-tabs"><button class="active" data-led-tab="editor">المحرر</button><button data-led-tab="preview">المعاينة</button></div><div id="led-content"></div></section>
<section class="view" id="view-connections">${makeHeading('التشخيص','اتصال الأجهزة','اسم البيت وحالة الجهاز وآخر تحديث له؛ تظهر المعرفات الفنية للموظف المصرح فقط.')}<div class="module-table-wrap"><table><thead><tr><th>البيت</th><th>الجهاز</th><th>حالة الاتصال</th><th>قوة الإشارة</th><th>آخر تحديث</th></tr></thead><tbody><tr><td>البيت المحمي ١</td><td>وحدة التحكم</td><td><span class="status-tag gray">غير متحقق</span></td><td>—</td><td>بانتظار API</td></tr><tr><td>البيت المحمي ٢</td><td>—</td><td><span class="status-tag gray">بانتظار الربط</span></td><td>—</td><td>—</td></tr><tr><td>البيت المحمي ٣</td><td>—</td><td><span class="status-tag gray">بانتظار الربط</span></td><td>—</td><td>—</td></tr></tbody></table></div></section>
<section class="view" id="view-crop-growth">${makeHeading('التوثيق البصري','نمو المحصول','ألبوم زمني لدورة النمو عند ربط كاميرا تدعم التقاط الإطارات.')}<div class="panel">${empty('لا توجد لقطات نمو','سيظهر تسلسل الصور والفيديو وحالة دورة التصوير بعد ربط الكاميرا.')}</div></section>
<dialog id="control-method-dialog" class="module-dialog"><form method="dialog"><button class="close-button" value="cancel" aria-label="إغلاق">×</button><span class="eyebrow">التحكم بالأجهزة</span><h2 id="control-method-title">طريقة الإغلاق</h2><div class="close-method-options"><label><input type="radio" name="close-method" value="normal" checked> إغلاق عادي</label><label><input type="radio" name="close-method" value="delay"> إغلاق بعد مدة</label><label><input type="radio" name="close-method" value="quantity"> إغلاق بعد كمية</label></div><label data-close-fields="delay" hidden>المدة بالثواني<input type="number" min="1" placeholder="عدد الثواني"></label><div data-close-fields="quantity" hidden><label>حساس التدفق<select disabled><option>بانتظار تعريف حساس التدفق</option></select></label><label>كمية المياه باللتر<input type="number" min="0" step="0.1" placeholder="عدد اللترات"></label></div><div class="dialog-note">معاينة للخيارات التي ظهرت في Xiaoma. لم يُحفظ إعداد ولم يُرسل أمر.</div><button class="primary-button" value="cancel">إغلاق المعاينة</button></form></dialog>
<dialog id="site-dialog" class="module-dialog"><form method="dialog" id="site-form"><button class="close-button" value="cancel" aria-label="إغلاق">×</button><span class="eyebrow">مزرعة النخيل</span><h2>إضافة بيت محمي</h2><label>اسم البيت<input name="name" required maxlength="80" placeholder="مثل: البيت المحمي ٤"></label><div class="dialog-note">حفظ محلي للتجربة فقط. لا يتم ربط جهاز.</div><button class="primary-button" value="save">حفظ البيت</button></form></dialog>
<dialog id="alarm-dialog" class="module-dialog"><form method="dialog" id="alarm-form"><button class="close-button" value="cancel" aria-label="إغلاق">×</button><span class="eyebrow">التنبيهات</span><h2>قاعدة تنبيه تجريبية</h2><label>اسم القاعدة<input name="name" required maxlength="80" placeholder="مثل: ارتفاع الحرارة"></label><label>الفئة<select name="category"><option value="device">انقطاع الجهاز</option><option value="sensor">خلل الحساس</option><option value="value">قيمة القراءة</option><option value="difference">الفرق بين الأجهزة</option></select></label><label>الشرط<input name="condition" required maxlength="100" placeholder="مثل: أعلى من ٣٥ °C"></label><div class="dialog-note">هذه القاعدة لا تُرسل إشعارات فعلية.</div><button class="primary-button" value="save">حفظ القاعدة</button></form></dialog>
`);

const titleNode=document.getElementById('page-title');
const baseShowView=showView;
showView=function(view){baseShowView(view);if(moduleTitle[view]||view==='more'){titleNode.textContent=moduleTitle[view]||'المزيد';document.getElementById('active-tab-title').textContent=titleNode.textContent;document.title='Mig Farm Cloud | '+titleNode.textContent}};

const operationNotice=document.querySelector('#view-operations .notice');
operationNotice.insertAdjacentHTML('afterend','<div class="segment-tabs control-modes" id="control-modes"><button type="button" data-control-mode="switch" class="active">مفاتيح التشغيل</button><button type="button" data-control-mode="shade">فتح وطي التظليل</button><button type="button" data-control-mode="percentage">نسبة الفتح</button></div><div class="control-mode-content" id="control-mode-content"></div>');
const controlSection=document.getElementById('view-operations');
const controlLayout=document.createElement('div');
controlLayout.className='control-layout';
controlLayout.innerHTML='<aside class="control-site-filter"><div class="control-site-title">قائمة البيوت</div><label><input type="checkbox" id="all-control-sites"> تحديد الكل</label><div class="control-site-options"></div></aside><div class="control-work"></div>';
controlSection.querySelector('.page-heading').after(controlLayout);
const controlWork=controlLayout.querySelector('.control-work');
for(const selector of ['#control-modes','#control-mode-content','.section-heading','#operation-list'])controlWork.append(controlSection.querySelector(selector));
controlSection.append(operationNotice);
function renderControlSites(){controlLayout.querySelector('.control-site-options').innerHTML=houseData.map((h,i)=>`<label><input type="checkbox" name="control-site" value="${safe(h.id)}" ${i===0?'checked':''}> ${safe(h.name)}</label>`).join('')}
renderControlSites();
document.getElementById('all-control-sites').addEventListener('change',event=>controlLayout.querySelectorAll('[name="control-site"]').forEach(input=>input.checked=event.target.checked));
let controlMode='switch';
function renderControlMode(){
  document.querySelectorAll('[data-control-mode]').forEach(button=>button.classList.toggle('active',button.dataset.controlMode===controlMode));
  document.getElementById('operation-list').hidden=controlMode!=='switch';
  document.querySelector('#view-operations .section-heading').hidden=controlMode!=='switch';
  const content=document.getElementById('control-mode-content');
  if(controlMode==='switch'){content.innerHTML='<div class="panel preview-control-bar"><label><input id="select-switch-preview" type="checkbox"> تحديد الكل</label><div class="mode-row"><button type="button" data-preview-bulk="فتح">فتح</button><button type="button" data-preview-bulk="غلق">غلق</button></div></div><p class="disclaimer">هذه بطاقات مثال للوظائف التي ظهرت في حساب Xiaoma؛ حالة الأجهزة الحقيقية تحتاج API المورد.</p>';return}
  if(controlMode==='shade'){content.innerHTML='<div class="panel"><h3>Shade · البيت المحمي ١</h3><p>الجهاز الظاهر من نوع الطي والفرد. حالته هنا غير متاحة.</p><div class="mode-row"><button type="button" data-device="طي Shade">طي</button><button type="button" data-device="إيقاف Shade">إيقاف</button><button type="button" data-device="فرد Shade">فرد</button></div></div>';return}
  content.innerHTML='<div class="panel"><h3>درجة الفتح</h3><p>في الحساب الذي فحصناه لم يظهر جهاز لهذا النوع من التحكم.</p><div class="mode-row"><label>درجة الفتح <input id="shade-percentage" type="number" min="0" max="100" value="100" aria-label="درجة الفتح"> ٪</label><button type="button" disabled>إرسال</button><button type="button" disabled>غلق</button></div></div>';
}
renderControlMode();
document.getElementById('control-modes').addEventListener('click',event=>{const button=event.target.closest('[data-control-mode]');if(button){controlMode=button.dataset.controlMode;renderControlMode()}});
document.addEventListener('change',event=>{
  if(event.target.id==='select-switch-preview')document.querySelectorAll('[data-preview-switch]').forEach(box=>box.checked=event.target.checked);
  if(event.target.name==='close-method')document.querySelectorAll('[data-close-fields]').forEach(fields=>fields.hidden=fields.dataset.closeFields!==event.target.value);
});
document.addEventListener('click',event=>{
  const method=event.target.closest('[data-control-method]');
  if(method){document.getElementById('control-method-title').textContent='طريقة إغلاق '+method.dataset.controlMethod;document.getElementById('control-method-dialog').showModal();return}
  const bulk=event.target.closest('[data-preview-bulk]');
  if(bulk){const count=document.querySelectorAll('[data-preview-switch]:checked').length;if(!count)return;document.getElementById('dialog-title').textContent=`مسار أمر ${bulk.dataset.previewBulk} لـ ${count} أجهزة`;document.getElementById('command-dialog').showModal()}
});

const siteRecords=loadDemo('mig-extra-sites',[]);
for(const record of siteRecords){if(!houseData.some(h=>h.id===record.id))houseData.push({...record,readings:null,sample:null,status:'بانتظار الربط',statusClass:'gray'})}
renderHouses();renderReadings();
function renderSites(){document.getElementById('site-management-cards').innerHTML=houseData.map((h,i)=>`<article class="site-card"><div class="site-photo" aria-hidden="true"><span>⌂</span></div><div class="site-card-body"><div><h3>${safe(h.name)}</h3><p>مزرعة النخيل · ${i===0?'بيت تجريبي':'بانتظار ربط جهاز'}</p></div><span class="status-tag ${h.statusClass}">${h.status}</span></div></article>`).join('')}
function populateSiteSelect(id){document.getElementById(id).innerHTML=houseData.map(h=>`<option value="${h.id}">${safe(h.name)}</option>`).join('')}
function renderMonitor(){const h=houseData.find(x=>x.id===document.getElementById('monitor-site').value),labels=['حرارة الهواء','رطوبة الهواء','حرارة التربة','رطوبة التربة'];document.getElementById('monitor-rows').innerHTML=labels.map((label,i)=>`<tr><td>${label}</td><td>${h.readings?h.readings[i][1]:'—'}</td><td>${h.readings?h.readings[i][2]:'—'}</td><td>${h.sample||'—'}</td><td><span class="status-tag ${h.sample?'amber':'gray'}">${h.sample?'قديمة':'لا توجد بيانات'}</span></td></tr>`).join('')}
const outdoorModules=[['irrigation','الري','لا يوجد جهاز ري مرتبط بهذا البيت.'],['pest','رصد الآفات','لا يوجد جهاز رصد آفات مرتبط.'],['weather','محطة الطقس','لا توجد محطة طقس مرتبطة.'],['soil','رطوبة التربة','لا توجد وحدة خارجية مستقلة لرطوبة التربة.'],['seedlings','الشتلات','لا يوجد جهاز لمراقبة الشتلات.']];
let outdoorTab='irrigation';
function renderOutdoor(){document.getElementById('outdoor-tabs').innerHTML=outdoorModules.map(([id,title])=>`<button type="button" data-outdoor="${id}" class="${id===outdoorTab?'active':''}">${title}</button>`).join('');const item=outdoorModules.find(x=>x[0]===outdoorTab);document.getElementById('outdoor-content').innerHTML=`<div class="module-two-col"><div class="panel"><h3>قائمة الأجهزة</h3>${empty(item[2],'تظهر الأجهزة بعد توثيق الموديل والقنوات المتاحة من Xiaoma.')}</div><div class="panel"><h3>حالة الجهاز</h3>${empty('لا توجد بيانات','تُعرض الحالة والقياسات والتشغيل بعد الربط.')}</div></div>`}
const alarmTypes=[['device','انقطاع الجهاز'],['sensor','خلل الحساس'],['value','قيمة القراءة'],['difference','الفرق بين الأجهزة']];
let alarmTab='device';
const alarmRules=loadDemo('mig-alarm-rules',[{name:'ارتفاع الحرارة',category:'sensor',condition:'حساس الحرارة غير طبيعي',site:'البيت المحمي ١'}]);
function renderAlarmRules(){document.getElementById('alarm-tabs').innerHTML=alarmTypes.map(([id,title])=>`<button type="button" data-alarm-tab="${id}" class="${id===alarmTab?'active':''}">${title}</button>`).join('');const rows=alarmRules.filter(rule=>rule.category===alarmTab);document.getElementById('alarm-rule-rows').innerHTML=rows.length?rows.map(rule=>`<tr><td>${safe(rule.name)}</td><td>${safe(rule.site)}</td><td>${alarmTypes.find(x=>x[0]===rule.category)[1]}</td><td>${safe(rule.condition)}</td><td><span class="status-tag amber">عرض تجريبي</span></td></tr>`).join(''):'<tr><td colspan="5" class="empty-cell">لا توجد قواعد في هذه الفئة.</td></tr>'}
const histories=[['card','أوامر البطاقة'],['automation','سجل الأتمتة'],['control','التحكم بالأجهزة'],['sensor','قراءات الحساسات']];
let historyTab='sensor';
function renderDetailedHistory(){document.getElementById('history-tabs').innerHTML=histories.map(([id,title])=>`<button type="button" data-history-tab="${id}" class="${id===historyTab?'active':''}">${title}</button>`).join('');const h=houseData.find(x=>x.id===document.getElementById('detail-site').value),head=document.getElementById('detail-history-head'),body=document.getElementById('detail-history-rows');if(historyTab==='sensor'){head.innerHTML='<tr><th>الحساس</th><th>القراءة</th><th>وقت القياس</th><th>الحالة</th></tr>';body.innerHTML=h.readings?h.readings.map(x=>`<tr><td>${x[0]}</td><td>${x[1]} ${x[2]}</td><td>${h.sample}</td><td><span class="status-tag amber">قديمة</span></td></tr>`).join(''):'<tr><td colspan="4" class="empty-cell">لا توجد بيانات تاريخية لهذا البيت.</td></tr>'}else{head.innerHTML='<tr><th>الحدث</th><th>البيت</th><th>وقت التنفيذ</th><th>المنفذ</th><th>النتيجة</th></tr>';body.innerHTML='<tr><td colspan="5" class="empty-cell">لا توجد أحداث تشغيل فعلية في نسخة العرض.</td></tr>'}}
let simTab='cards';
function renderSim(){document.querySelectorAll('[data-sim-tab]').forEach(b=>b.classList.toggle('active',b.dataset.simTab===simTab));document.getElementById('sim-content').innerHTML=`<div class="module-table-wrap"><table><thead><tr>${(simTab==='cards'?['الشريحة','الجهاز','الحالة','البيانات المتبقية','انتهاء الباقة']:['رقم الطلب','الشريحة','الحالة','القيمة','التوقيت']).map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody><tr><td colspan="5" class="empty-cell">لا توجد ${simTab==='cards'?'شرائح مرتبطة':'طلبات شحن'} في نسخة العرض.</td></tr></tbody></table></div>`}
let ledTab='editor';
const ledDraft=loadDemo('mig-led-draft',{text:'',cells:[]});
function renderLed(){document.querySelectorAll('[data-led-tab]').forEach(b=>b.classList.toggle('active',b.dataset.ledTab===ledTab));const target=document.getElementById('led-content');if(ledTab==='preview'){target.innerHTML=`<div class="led-preview">${safe(ledDraft.text||'لا يوجد محتوى محفوظ للعرض')}</div><p class="disclaimer">المعاينة محلية ولا تُرسل إلى شاشة فعلية.</p>`;return}target.innerHTML=`<div class="panel led-editor"><div class="module-toolbar"><label for="led-text">النص</label><input id="led-text" maxlength="120" value="${safe(ledDraft.text)}" placeholder="اكتب النص المراد عرضه"><button class="secondary-button" id="save-led" type="button">حفظ المعاينة</button></div><div class="led-grid" id="led-grid">${Array.from({length:240},(_,i)=>`<button type="button" data-led-cell="${i}" class="${ledDraft.cells.includes(i)?'lit':''}" aria-label="خلية ${i+1}"></button>`).join('')}</div><p class="disclaimer">اضغط على الخلايا لتخطيط عرض أولي. إرسال التصميم إلى الجهاز يحتاج API ومقاس الشاشة الفعلي.</p></div>`}
renderSites();for(const id of ['monitor-site','detail-site'])populateSiteSelect(id);renderMonitor();renderOutdoor();renderAlarmRules();renderDetailedHistory();renderSim();renderLed();
document.addEventListener('click',event=>{
  const outdoor=event.target.closest('[data-outdoor]');if(outdoor){outdoorTab=outdoor.dataset.outdoor;renderOutdoor();return}
  const alarm=event.target.closest('[data-alarm-tab]');if(alarm){alarmTab=alarm.dataset.alarmTab;renderAlarmRules();return}
  const history=event.target.closest('[data-history-tab]');if(history){historyTab=history.dataset.historyTab;renderDetailedHistory();return}
  const sim=event.target.closest('[data-sim-tab]');if(sim){simTab=sim.dataset.simTab;renderSim();return}
  const led=event.target.closest('[data-led-tab]');if(led){ledTab=led.dataset.ledTab;renderLed();return}
  if(event.target.closest('#add-site')){document.getElementById('site-dialog').showModal();return}
  if(event.target.closest('#add-alarm')){document.getElementById('alarm-dialog').showModal();return}
  const cell=event.target.closest('[data-led-cell]');if(cell){const n=Number(cell.dataset.ledCell);if(ledDraft.cells.includes(n))ledDraft.cells=ledDraft.cells.filter(x=>x!==n);else ledDraft.cells.push(n);cell.classList.toggle('lit');return}
  if(event.target.closest('#save-led')){ledDraft.text=document.getElementById('led-text').value;storeDemo('mig-led-draft',ledDraft);event.target.textContent='تم الحفظ محليًا';return}
  if(event.target.closest('#export-history')){const h=houseData.find(x=>x.id===document.getElementById('detail-site').value);const rows=[['الحساس','القراءة','الوحدة','وقت القياس'],...(h.readings||[]).map(x=>[x[0],x[1],x[2],h.sample])];const csv='\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='mig-farm-demo-readings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}
});
document.getElementById('monitor-site').addEventListener('change',renderMonitor);
document.getElementById('detail-site').addEventListener('change',renderDetailedHistory);
document.getElementById('site-dialog').addEventListener('close',event=>{if(event.target.returnValue!=='save')return;const form=document.getElementById('site-form');if(!form.reportValidity())return;const name=form.elements.name.value.trim();if(!name)return;const record={id:'custom-'+Date.now().toString(36),name,subtitle:'مزرعة النخيل'};houseData.push({...record,readings:null,sample:null,status:'بانتظار الربط',statusClass:'gray'});siteRecords.push(record);storeDemo('mig-extra-sites',siteRecords);renderSites();renderHouses();for(const id of ['monitor-site','detail-site'])populateSiteSelect(id);form.reset()});
document.getElementById('alarm-dialog').addEventListener('close',event=>{if(event.target.returnValue!=='save')return;const form=document.getElementById('alarm-form');if(!form.reportValidity())return;alarmRules.push({name:form.elements.name.value.trim(),category:form.elements.category.value,condition:form.elements.condition.value.trim(),site:houseData[0].name});storeDemo('mig-alarm-rules',alarmRules);alarmTab=form.elements.category.value;renderAlarmRules();form.reset()});

