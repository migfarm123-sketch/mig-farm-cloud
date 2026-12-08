const houseData = [
  {id:'house-1',name:'البيت المحمي ١',subtitle:'البيت التجريبي',status:'قراءات قديمة',statusClass:'amber',sample:'١٣ يوليو ٢٠٢٦',readings:[['حرارة الهواء','32.3','°C','◉'],['رطوبة الهواء','72','%','◌'],['حرارة التربة','31.6','°C','◉'],['رطوبة التربة','0','%','◌']]},
  {id:'house-2',name:'البيت المحمي ٢',subtitle:'مزرعة النخيل',status:'بانتظار الربط',statusClass:'gray',sample:null,readings:null},
  {id:'house-3',name:'البيت المحمي ٣',subtitle:'مزرعة النخيل',status:'بانتظار الربط',statusClass:'gray',sample:null,readings:null}
];
const devices = [
  {name:'المراوح الثلاث',kind:'تهوية',icon:'❋'},
  {name:'مضخة التبريد',kind:'تبريد',icon:'◈'},
  {name:'لوح التبريد',kind:'تبريد',icon:'▥'},
  {name:'التظليل',kind:'تظليل',icon:'▤'},
  {name:'وحدة التحكم',kind:'اتصال الجهاز',icon:'◉'}
];
const alerts = [
  {id:'sensor',title:'قراءة رطوبة التربة قديمة',detail:'البيت المحمي ١ · آخر قياس معروض ١٣ يوليو ٢٠٢٦',kind:'amber',icon:'!'},
  {id:'connection',title:'تحقق من اتصال وحدة التحكم',detail:'البيت المحمي ١ · حالة الاتصال الحالية غير متاحة في هذه المعاينة',kind:'red',icon:'⌁'}
];
const history = [
  {type:'sensor',event:'قراءة رطوبة التربة: ٠٪',house:'البيت المحمي ١',time:'١٣ يوليو ٢٠٢٦',status:'قديمة',tag:'amber'},
  {type:'sensor',event:'قراءة حرارة الهواء: ٣٢٫٣ °C',house:'البيت المحمي ١',time:'١٣ يوليو ٢٠٢٦',status:'قديمة',tag:'amber'},
  {type:'alert',event:'تنبيه تأخر القراءة',house:'البيت المحمي ١',time:'مثال تصميمي',status:'للمراجعة',tag:'red'},
  {type:'command',event:'أمر تشغيل تجريبي',house:'البيت المحمي ١',time:'غير منفذ',status:'لا يوجد اتصال',tag:'gray'}
];
let selectedHouse='house-1';
const readAlerts=(()=>{try{return new Set(JSON.parse(localStorage.getItem('mig-farm-demo-read-alerts')||'[]'))}catch{return new Set()}})();
const byId=id=>document.getElementById(id);
const escapeText=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function showView(view){
  if(!byId('view-'+view))return;
  document.querySelectorAll('.view').forEach(el=>el.classList.toggle('active',el.id==='view-'+view));
  document.querySelectorAll('[data-view]').forEach(el=>{
    const active=el.dataset.view===view;
    el.classList.toggle('active',active);
    if(el.classList.contains('nav-item')){if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')}
  });
  const titles={overview:'مزرعتي',operations:'التشغيل',alerts:'التنبيهات',history:'السجل',customers:'إدارة العملاء'};
  byId('page-title').textContent=titles[view];
  byId('active-tab-title').textContent=titles[view];
  document.title='Mig Farm Cloud | '+titles[view];
  window.scrollTo({top:0,behavior:'instant'});
}
function renderHouses(){
  byId('house-list').innerHTML=houseData.map(h=>`<button class="house-card ${h.id===selectedHouse?'selected':''}" type="button" data-house="${escapeText(h.id)}" aria-pressed="${h.id===selectedHouse}"><div class="house-top"><span class="house-icon">⌂</span><span class="status-tag ${h.statusClass}">${h.status}</span></div><h3>${escapeText(h.name)}</h3><p>${escapeText(h.subtitle)}</p></button>`).join('');
}
function renderReadings(){
  const h=houseData.find(x=>x.id===selectedHouse);
  byId('selected-house-name').textContent=h.name;
  byId('freshness-banner').innerHTML=h.sample?`<span class="banner-symbol">◷</span><div><strong>القراءات قديمة — آخر قياس معروض ${h.sample}</strong><p>هذه القيم من مراجعة التصميم وليست قياسات لحظية. لا تكفي قراءة رطوبة التربة الصفرية القديمة للحكم بأن التربة جافة أو لتشغيل جهاز تلقائيًا.</p></div>`:`<span class="banner-symbol">◷</span><div><strong>لا توجد قراءات متاحة لـ ${escapeText(h.name)}</strong><p>يظهر وقت القياس وحالة الاتصال بعد ربط جهاز هذا البيت والتحقق من البيانات.</p></div>`;
  const labels=h.readings||[['حرارة الهواء','—','','◉'],['رطوبة الهواء','—','','◌'],['حرارة التربة','—','','◉'],['رطوبة التربة','—','','◌']];
  byId('readings').innerHTML=labels.map(([label,value,unit,icon])=>`<article class="reading-card"><div class="reading-head"><span class="reading-icon">${icon}</span><span class="status-tag ${h.sample?'amber':'gray'}">${h.sample?'قديمة':'لا توجد بيانات'}</span></div><h3>${label}</h3><span class="reading-value">${value} <small>${unit}</small></span><p>${h.sample?'وقت القياس: '+h.sample:'بانتظار ربط الحساس'}</p></article>`).join('');
  byId('chart-wrap').hidden=!h.sample;
  byId('chart-empty').hidden=!!h.sample;
  byId('device-summary').innerHTML=h.sample?devices.slice(0,4).map(d=>`<div class="device-row"><span class="device-row-icon">${d.icon}</span><div><strong>${d.name}</strong><small>${d.kind}</small></div><span class="status-tag gray">حالة غير متاحة</span></div>`).join(''):'<p class="empty-copy">لم تُربط أجهزة بهذا البيت في المثال.</p>';
}
const switchPreviewDevices=['Cooling Pad','Pump','Fan 1','Fan 2','Fan 3'];
function renderOperations(){byId('operation-list').innerHTML=switchPreviewDevices.map((name,index)=>`<article class="operation-card preview-operation"><div class="preview-card-title"><label><input type="checkbox" data-preview-switch="${index}"><strong>${name}</strong></label><small>switch</small></div><div class="preview-card-body"><span class="preview-status"><i></i>Unopened</span><div class="preview-card-tools"><button type="button" data-preview-automation="${name}">⏻ إعداد الأتمتة</button><button type="button" data-control-method="${name}">normal close <span aria-hidden="true">›</span></button></div></div><div class="preview-card-actions" hidden><button type="button" data-device="فتح ${name}">فتح</button><button type="button" data-device="غلق ${name}">غلق</button></div><button class="preview-expand" type="button" data-preview-expand="${index}" aria-expanded="false">عرض أوامر الجهاز</button></article>`).join('')}
function renderAlerts(){
  const filter=byId('alert-filter').value;
  const shown=alerts.filter(a=>filter==='all'||(filter==='read')===readAlerts.has(a.id));
  byId('alert-list').innerHTML=shown.length?shown.map(a=>`<article class="alert-card ${readAlerts.has(a.id)?'is-read':''}"><span class="alert-mark ${a.kind}">${a.icon}</span><div><h3>${a.title}</h3><p>${a.detail}</p></div><button type="button" data-alert="${a.id}">${readAlerts.has(a.id)?'تحديد كغير مقروء':'تحديد كمقروء'}</button></article>`).join(''):'<div class="panel">لا توجد تنبيهات في هذا العرض.</div>';
  byId('nav-alert-count').textContent=String(alerts.length-readAlerts.size);
  byId('nav-alert-count').hidden=readAlerts.size===alerts.length;
}
function renderHistory(){const filter=byId('history-filter').value;byId('history-body').innerHTML=history.filter(row=>filter==='all'||row.type===filter).map(row=>`<tr><td>${row.event}</td><td>${row.house}</td><td>${row.time}</td><td><span class="status-tag ${row.tag}">${row.status}</span></td></tr>`).join('')}
document.addEventListener('click',event=>{
  const viewButton=event.target.closest('[data-view]');if(viewButton){showView(viewButton.dataset.view);return}
  const houseButton=event.target.closest('[data-house]');if(houseButton){selectedHouse=houseButton.dataset.house;renderHouses();renderReadings();return}
  const alertButton=event.target.closest('[data-alert]');if(alertButton){const id=alertButton.dataset.alert;if(readAlerts.has(id))readAlerts.delete(id);else readAlerts.add(id);try{localStorage.setItem('mig-farm-demo-read-alerts',JSON.stringify([...readAlerts]))}catch{}renderAlerts();return}
  const deviceButton=event.target.closest('[data-device]');if(deviceButton){byId('dialog-title').textContent='مسار أمر '+deviceButton.dataset.device;byId('command-dialog').showModal()}
});
byId('show-history').addEventListener('click',()=>showView('history'));
byId('alert-filter').addEventListener('change',renderAlerts);
byId('history-filter').addEventListener('change',renderHistory);
renderHouses();renderReadings();renderOperations();renderAlerts();renderHistory();

