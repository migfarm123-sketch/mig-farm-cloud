// The Arabic copy is the source of truth; translation changes only presentation.
// Device, farm and user records are never modified by switching languages.
(() => {
  const copy = {
    'آخر كود من المورد':'Last vendor code',
    'لا يمكن تأكيد الحالة الفعلية أثناء انقطاع الاتصال.':'The actual state cannot be verified while the controller is offline.',
    'اللوحة غير متصلة. سيُعاد فحص المفتاح تلقائيًا عند رجوعها.':'Controller offline. The switch will be checked automatically on reconnection.',
    'اللوحة غير متصلة':'Controller offline','جارٍ التحقق من الاتصال…':'Checking connection…',
    'تعذر تحديث الاتصال':'Connection check failed','لا توجد قنوات جاهزة':'No channels ready',
    'فحص تلقائي كل 30 ثانية':'Automatic checks every 30 seconds','آخر فحص':'Last check',
    'تحديث الاتصال':'Refresh connection',
    'انتهت صلاحية الفحص. حدّث الاتصال ثم أعد المحاولة.':'Check expired. Refresh the connection and try again.',
    'جارٍ متابعة الاتصال. لن يُرسل أي أمر تلقائيًا.':'Checking connectivity. No commands will be sent automatically.',
    'الإرسال متوقف. أعد فحص ربط الأمر للتحقق من القناة والحالة.':'Sending is blocked. Check the command mapping and status again.',
    'فحص قنوات التحكم والمعدات':'Check control channels and equipment',
    'جارٍ فحص الربط…':'Checking connections…',
    'جاهزية الربط':'Integration readiness',
    'فحص للقراءة فقط يقارن كل قناة بقائمة المورد ويقرأ حالتها وسجلها. لا يرسل أي أمر.':'This read-only check compares each channel with the vendor list and retrieves status and logs. It sends no commands.',
    'جاهز للإرسال':'Ready to send',
    'غير جاهز':'Blocked',
    'استجاب':'Responded',
    'لا يوجد جهاز مطابق':'No matching device',
    'تعذر تحديد الجهاز':'Device unavailable',
    'وقت الفحص':'Checked at',
    'تطابق القناة':'Channel match',
    'كود الحالة':'Status code',
    'سماح الخادم':'Server permission',
    'صفوف سجل المورد':'Vendor log rows',
    'جاهزية الإرسال':'Dispatch readiness',
    'المعدات الخارجية في حساب المورد':'Outdoor equipment on the supplier account',
    'فحص القوائم لكل الحساب. تُفحص سجلات وصور عينة من أول جهاز متاح من كل نوع، وتظهر الأعداد فقط.':'These lists cover the supplier account. Log and image checks sample the first available device of each type. Only counts are shown.',
    'عدد النتائج أو الخطأ':'Count or error',
    'لا توجد قياسات حديثة موثوقة. راجع توقيت الحساسات قبل اتخاذ قرار تشغيل.':'No reliable recent measurements. Check the sensor timestamps before operating equipment.',
    'بعض القياسات قديمة. راجع توقيت كل حساس ونتيجة استعلام السجل.':'Some measurements are outdated. Check the timestamp and history result for each sensor.',
    'نتيجة الطلب غير مؤكدة. راجع السجل وحالة الجهاز قبل تكراره.':'The outcome is uncertain. Check the log and device status before repeating the request.',
    'يمكن للمالك فحص قوائم المعدات الخارجية من لوحة الإدارة. ظهور جهاز في قائمة المورد لا يخصصه تلقائيًا لعميل.':'Owners can inspect outdoor equipment in the admin panel. Discovery does not assign equipment to customers.',
    'راجع جاهزية كل قناة في لوحة الإدارة. قبول الطلب لا يؤكد حركة الجهاز. يظل التظليل مقفولًا حتى تأكيد اتجاه الحركة.':'Check each channel in the admin panel. Request acceptance does not confirm movement. Shade control is locked until its direction is verified.',
    'مصرح بالتحكم':'Control permitted',
    'مزرعتي':'My farm','الرئيسية':'Home','⌂ الرئيسية':'⌂ Home',
    'إدارة البيوت':'Greenhouses','نظام التحكم':'Control system','نظام المراقبة':'Monitoring',
    'الأجهزة الخارجية':'Outdoor equipment','كاميرات المراقبة':'Cameras','إعداد التنبيهات':'Alert settings',
    'سجل التنبيهات':'Alert log','البيانات التاريخية':'Historical data','شرائح الاتصال':'SIM cards',
    'شاشات LED':'LED displays','اتصال الأجهزة':'Device connection','نمو المحصول':'Crop growth',
    'إدارة العملاء':'Customer management','سجل العمليات':'Activity log','المزيد':'More',
    'التشغيل':'Operations','التنبيهات':'Alerts','تنبيهات':'Alerts','السجل':'History','العملاء':'Customers',
    'مساحة العمل':'Workspace','إدارة MIG':'MIG management','نسخة عرض تجريبية':'Demo version',
    'التنقل الرئيسي':'Main navigation','الصفحات المفتوحة':'Open pages','التنقل على الجوال':'Mobile navigation',
    'الوحدات':'Modules','وضع العرض التجريبي':'Demo mode',
    'لا تتصل هذه الواجهة بأجهزة حقيقية، ولا ترسل أوامر تشغيل.':'This demo is not connected to real devices and sends no control commands.',
    'مشروع تجريبي':'Demo project','بيانات توضيحية':'Sample data','حساب تجريبي':'Demo account',
    'كل بيت محمي، في مكان واحد.':'Every greenhouse in one place.',
    'مرحبًا بك في مزرعتك':'Welcome to your farm',
    'تابع القراءات، راجع حالة الأجهزة، وانتقل من التنبيه إلى تفاصيله من لوحة واحدة.':'Track readings, check device status and open alert details from one dashboard.',
    'نظرة عامة':'Overview','البيوت المحمية':'Greenhouses','اختر بيتًا لعرض تفاصيله':'Choose a greenhouse to see its details',
    'مزرعة النخيل':'Palm Farm','٣ بيوت محمية':'3 greenhouses','القياسات':'Measurements',
    'عرض سجل القراءات':'View reading history','اتجاه القراءة':'Reading trend',
    'داخل البيت':'Inside greenhouse','الأجهزة':'Devices','كل الأجهزة':'All devices',
    'البيت المحمي':'Greenhouse','البيت التجريبي':'Demo greenhouse','بيت تجريبي':'Demo greenhouse',
    'يوليو':'July','أغسطس':'August','سبتمبر':'September','أكتوبر':'October',
    'نوفمبر':'November','ديسمبر':'December','يناير':'January','فبراير':'February',
    'مارس':'March','أبريل':'April','مايو':'May','يونيو':'June',
    'قراءات قديمة':'Outdated readings','بانتظار الربط':'Awaiting connection',
    'بانتظار ربط جهاز':'Awaiting device connection','حالة غير متاحة':'Status unavailable',
    'القراءات قديمة — آخر قياس معروض':'Readings are outdated — last reading shown:',
    'هذه القيم من مراجعة التصميم وليست قياسات لحظية. لا تكفي قراءة رطوبة التربة الصفرية القديمة للحكم بأن التربة جافة أو لتشغيل جهاز تلقائيًا.':'These values are design samples, not live measurements. An old zero soil-moisture reading is not enough to judge soil dryness or start a device automatically.',
    'لا توجد قراءات متاحة لـ':'No readings available for',
    'يظهر وقت القياس وحالة الاتصال بعد ربط جهاز هذا البيت والتحقق من البيانات.':'Reading time and connection status will appear after this greenhouse device is connected and data is verified.',
    'حرارة الهواء':'Air temperature','رطوبة الهواء':'Air humidity','حرارة التربة':'Soil temperature','رطوبة التربة':'Soil moisture',
    'قديمة':'Outdated','لا توجد بيانات':'No data','وقت القياس:':'Measured:',
    'بانتظار ربط الحساس':'Awaiting sensor connection',
    'المراوح الثلاث':'Three fans','مضخة التبريد':'Cooling pump','لوح التبريد':'Cooling pad',
    'التظليل':'Shade','وحدة التحكم':'Controller','تهوية':'Ventilation','تبريد':'Cooling',
    'تظليل':'Shading','اتصال الجهاز':'Device connection',
    'لم تُربط أجهزة بهذا البيت في المثال.':'No devices are linked to this greenhouse in the demo.',
    'الرسم يوضح شكل العرض المقترح؛ لا يمثل سجل قياس فعلي.':'This chart illustrates the proposed layout; it is not a real reading history.',
    'لا يوجد سجل قراءات لهذا البيت حتى الآن.':'There is no reading history for this greenhouse yet.',
    'رسم توضيحي لتغير حرارة الهواء عبر خمس قراءات':'Illustration of air temperature across five readings',
    'القراءة':'Reading','قراءات':'Readings',
    'التحكم والأتمتة':'Control and automation',
    'تظهر الوظائف المتاحة لكل جهاز داخل البيت المرتبط به.':'Available functions appear under each device in its greenhouse.',
    'وضع العرض فقط':'Preview only',
    'أزرار هذه الصفحة تعرض مسار الأمر المقترح. تشغيل الأجهزة الفعلي يتطلب ربط Xiaoma وتأكيد التنفيذ من الجهاز.':'These buttons preview the command flow. Live control requires Xiaoma integration and device confirmation.',
    'أجهزة البيت المحمي ١':'Greenhouse 1 devices','٥ أجهزة في المثال':'5 example devices',
    'قواعد التشغيل':'Control rules','الجداول والأتمتة':'Schedules and automation',
    'قواعد واضحة وقابلة للمراجعة':'Clear, reviewable rules',
    'تحدد القاعدة الجهاز، الشرط أو الوقت، فترة السريان، والفاصل بين مرات التنفيذ. عند الربط نتحقق مما ينفذ محليًا وما يحتاج إلى السحابة.':'Each rule defines the device, condition or time, active period and interval between runs. Integration will determine what runs locally and what requires the cloud.',
    'بعد ربط الأجهزة':'After device connection',
    'إعداد الأتمتة':'Set automation','عرض أوامر الجهاز':'Show device commands','إخفاء أوامر الجهاز':'Hide device commands',
    'فتح':'Open','غلق':'Close','طي':'Collapse','إيقاف':'Stop','فرد':'Expand','إرسال':'Send',
    'مسار الأمر':'Command flow','تشغيل الجهاز':'Operate device',
    'إعداد أتمتة':'Set automation','طريقة إغلاق':'Closing method',
    'في النسخة المتصلة، يظهر للمستخدم أولًا أن الطلب أُرسل، ثم يؤكد الجهاز التنفيذ أو يتعذر التأكيد. تنتهي صلاحية الطلب عند انقطاع الاتصال حتى لا ينفذ متأخرًا.':'In the connected version, the request is shown as sent first. The device then confirms execution or confirmation times out. Commands expire when offline to prevent late execution.',
    'إرسال الطلب':'Send request','انتظار تأكيد الجهاز':'Await device confirmation',
    'تسجيل النتيجة واسم المنفذ':'Log the result and operator',
    'هذه معاينة للتجربة؛ لم يُرسل أي أمر.':'This is a preview; no command was sent.','فهمت':'Got it',
    'المتابعة':'Monitoring','كل تنبيه مرتبط ببيت وجهاز ووقت حدوثه.':'Every alert is linked to a greenhouse, device and time.',
    'عرض التنبيهات':'Show alerts','الكل':'All','غير المقروءة':'Unread','المقروءة':'Read',
    'حالة القراءة هنا محفوظة في هذا المتصفح لأغراض العرض فقط.':'Read status is stored in this browser for demonstration only.',
    'قراءة رطوبة التربة قديمة':'Soil moisture reading is outdated',
    'تحقق من اتصال وحدة التحكم':'Check controller connection',
    'آخر قياس معروض':'Last reading shown',
    'حالة الاتصال الحالية غير متاحة في هذه المعاينة':'Current connection status is unavailable in this preview',
    'تحديد كغير مقروء':'Mark as unread','تحديد كمقروء':'Mark as read',
    'لا توجد تنبيهات في هذا العرض.':'No alerts in this view.',
    'الأثر التشغيلي':'Activity trail',
    'مساحة موحدة لقراءات الحساسات والتنبيهات وأوامر التشغيل.':'One place for sensor readings, alerts and control commands.',
    'نوع الحدث':'Event type','كل الأحداث':'All events','أوامر':'Commands',
    'الحدث':'Event','البيت':'Greenhouse','التوقيت':'Time','الحالة':'Status',
    'الأحداث المعروضة أمثلة تصميمية، وليست سجلًا تشغيليًا.':'Shown events are design samples, not an operational log.',
    'قراءة رطوبة التربة: ٠٪':'Soil moisture reading: 0%',
    'قراءة حرارة الهواء: ٣٢٫٣ °C':'Air temperature reading: 32.3 °C',
    'تنبيه تأخر القراءة':'Delayed reading alert','مثال تصميمي':'Design example',
    'للمراجعة':'For review','أمر تشغيل تجريبي':'Demo control command',
    'غير منفذ':'Not executed','لا يوجد اتصال':'No connection',
    'لوحة MIG الداخلية':'MIG internal dashboard',
    'ابدأ من العميل لمراجعة ربط مزارعه وأجهزته وحالة الاتصال.':'Start with a customer to review farms, devices and connection status.',
    'تصور لواجهة الدعم':'Support dashboard preview',
    'في المنتج الفعلي، لا تظهر هذه الصفحة إلا لموظفي MIG المصرح لهم، مع سجل لكل دخول تشغيلي.':'In the live product, only authorized MIG staff can see this page, with an audit record for each access.',
    'مزرعة الواحة':'Oasis Farm','بيت محمي واحد':'One greenhouse','مربوطة':'Connected',
    'ن':'P','و':'O',
    'قيد التجهيز':'In setup','الإجراء المقترح: مراجعة حالة الاتصال':'Suggested action: review connection status',
    'الإجراء المقترح: استكمال ربط الأجهزة':'Suggested action: finish device setup',
    'أساس المنصة':'Platform foundation','ملكية وصلاحيات منفصلة':'Separate ownership and permissions',
    'كل عميل يملك مزارعه ويدعو فريقه. يُتحقق من العميل والدور وملكية الجهاز عند كل قراءة أو أمر أو تصدير.':'Each customer owns their farms and invites their team. Customer, role and device ownership are checked for every reading, command and export.',
    'حساب العميل':'Customer account','المزرعة':'Farm','البيت أو القطاع':'Greenhouse or zone',
    'الجهاز أو الحساس':'Device or sensor',
    'كل الوحدات':'All modules','انتقل إلى وحدات المنصة وإدارة MIG.':'Open platform modules and MIG management.',
    'إدارة عملاء MIG':'MIG customer management',
    'المزرعة والبيوت':'Farm and greenhouses',
    'سمِّ البيوت التابعة لكل مزرعة، ثم اربط الجهاز وقنواته أثناء التجهيز.':'Name each farm’s greenhouses, then link the device and its channels during setup.',
    'إضافة بيت':'Add greenhouse','إضافة بيت محمي':'Add greenhouse',
    'إضافة البيوت هنا تحفظ في متصفحك فقط؛ ربط الجهاز الفعلي يحتاج صلاحية الفني وواجهة المورد.':'Greenhouses added here are stored only in this browser. Live device setup requires technician access and the vendor API.',
    'البيانات البيئية':'Environmental data','مراقبة الحساسات':'Sensor monitoring',
    'قراءات الهواء والتربة ووقت كل قياس، مع فتح تاريخ الحساس.':'Air and soil readings with measurement times and sensor history.',
    'بيانات التصميم المرجعي':'Reference design data','الحساس':'Sensor','الوحدة':'Unit','وقت القياس':'Measured at',
    'وقت القياس لدى المورد':'Measured at vendor','اتصال الوحدة':'Unit connection',
    'مقارنة رد Xiaoma بالحساسات المسجلة':'Compare Xiaoma response with assigned sensors',
    'عدد القراءات الرقمية من المورد يشمل القنوات غير المخصصة. لا نعرضها للعميل قبل تأكيد تعريفها.':'The vendor reading count includes unassigned channels. They remain hidden from the customer until their identity is confirmed.',
    'آخر قياس في رد Xiaoma نفسه قديم. المشكلة سابقة لعرضه في منصتنا؛ راجع إرسال الحساسات إلى المورد.':'The latest measurement in Xiaoma’s response is outdated. Check sensor reporting to the vendor.',
    'القراءات الرقمية لدى Xiaoma':'Numeric Xiaoma readings','الحساسات المسجلة':'Assigned sensors',
    'حساسات لها قياس':'Sensors with readings','آخر قياس في رد Xiaoma':'Latest Xiaoma measurement',
    'آخر قياس للحساسات المسجلة':'Latest assigned sensor measurement','قراءات غير مرتبطة':'Unassigned readings',
    'تعذر فحص رد Xiaoma المباشر:':'Could not inspect the direct Xiaoma response:',
    'تنبيهات القياس القائمة':'Active sensor alerts','تنبيهات قائمة':'Active alerts',
    'تنبيه قياس متأخر':'Delayed sensor alerts','لم تطّلع عليه':'Unread',
    'عرض التنبيهات':'View alerts','تأخر قياس الحساس:':'Delayed sensor measurement:',
    'تظهر تنبيهات تأخر القياس لكل حساس حتى ترجع قراءة حديثة. تأكيد الاطلاع خاص بحسابك.':'Delayed sensor alerts remain active until a fresh measurement arrives. Acknowledgement is personal to your account.',
    'وقت التنبيه':'Alert time','حالة القياس':'Measurement status','اطلاعي':'My acknowledgement',
    'عادت القراءة':'Reading restored','القياس متأخر':'Measurement delayed','اطلعت':'Acknowledged',
    'معلومة':'Info','تحذير':'Warning','حرج':'Critical','حدث':'Event',
    'أجهزة Xiaoma المتاحة':'Available Xiaoma devices','جلب الأجهزة':'Load devices',
    'وحدة Xiaoma (MAC)':'Xiaoma unit (MAC)','البيت الخاص بالعميل':'Customer greenhouse',
    'ربط الأجهزة بهذا العميل':'Assign devices to this customer',
    'اختَر الوحدة والبيت الصحيح قبل تخصيصها. الاستيراد يجلب أسماء الحساسات وأجهزة التحكم من المورد، ولا يرسل أوامر تشغيل.':'Select the correct unit and greenhouse before assignment. Import loads sensor and control names from Xiaoma and sends no device commands.',
    'MAC الجهاز لدى المورد':'Vendor device MAC','إضافة الجهاز لا تفعّل الأوامر. يلزم تأكيد الموديل وبيانات الإنتاج أولًا.':'Adding a device does not enable commands. Confirm its model and production details first.',
    'مثال: Greenhouse-03':'Example: Greenhouse-03',
    'لا توجد قراءة لحظية قبل ربط الجهاز والتحقق من وقت القياس ووقت وصول البيانات.':'Live readings require device connection and verification of measurement and arrival times.',
    'المعدات الخارجية':'Outdoor equipment','تظهر الوحدات التي يدعمها الجهاز المركب فقط.':'Only modules supported by the installed device are shown.',
    'الري':'Irrigation','رصد الآفات':'Pest monitoring','محطة الطقس':'Weather station','الشتلات':'Seedlings',
    'لا يوجد جهاز ري مرتبط بهذا البيت.':'No irrigation device is linked to this greenhouse.',
    'لا يوجد جهاز رصد آفات مرتبط.':'No pest-monitoring device is linked.',
    'لا توجد محطة طقس مرتبطة.':'No weather station is linked.',
    'لا توجد وحدة خارجية مستقلة لرطوبة التربة.':'No separate outdoor soil-moisture unit is linked.',
    'لا يوجد جهاز لمراقبة الشتلات.':'No seedling-monitoring device is linked.',
    'قائمة الأجهزة':'Device list','حالة الجهاز':'Device status',
    'تظهر الأجهزة بعد توثيق الموديل والقنوات المتاحة من Xiaoma.':'Devices appear after Xiaoma confirms the model and available channels.',
    'تُعرض الحالة والقياسات والتشغيل بعد الربط.':'Status, readings and control appear after integration.',
    'المراقبة البصرية':'Visual monitoring','الكاميرات':'Cameras',
    'تظهر كاميرا البيت لمن مُنح صلاحية مشاهدتها.':'A greenhouse camera is shown to users with viewing permission.',
    'لا توجد كاميرا في هذا البيت':'No camera in this greenhouse',
    'عند ربط كاميرا ستظهر الصورة المباشرة أو التسجيلات هنا.':'Live video or recordings appear here after a camera is linked.',
    'قائمة الكاميرات':'Camera list','لا توجد كاميرا مرتبطة.':'No camera is linked.',
    'التحكم بالكاميرا':'Camera controls',
    'التكبير والتركيز وقلب الصورة تتطلب كاميرا متوافقة.':'Zoom, focus and flip require a compatible camera.',
    'قواعد الإشعار':'Notification rules','حدد نوع التنبيه والبيت أو الجهاز والمستلمين.':'Set the alert type, greenhouse or device and recipients.',
    'القواعد المعروضة أمثلة محفوظة في هذا المتصفح.':'These example rules are stored in this browser.',
    'إضافة قاعدة':'Add rule','اسم القاعدة':'Rule name','الفئة':'Category','الشرط':'Condition',
    'انقطاع الجهاز':'Device offline','خلل الحساس':'Sensor fault','قيمة القراءة':'Reading value',
    'الفرق بين الأجهزة':'Device difference','ارتفاع الحرارة':'High temperature',
    'حساس الحرارة غير طبيعي':'Temperature sensor abnormal','عرض تجريبي':'Demo preview',
    'لا توجد قواعد في هذه الفئة.':'No rules in this category.',
    'السجلات والتصدير':'Logs and exports',
    'سجل أوامر البطاقات، الأتمتة، التحكم، وقراءات الحساسات.':'Card command, automation, control and sensor reading logs.',
    'أوامر البطاقة':'Card commands','سجل الأتمتة':'Automation log',
    'التحكم بالأجهزة':'Device control','قراءات الحساسات':'Sensor readings',
    'تصدير CSV توضيحي':'Export sample CSV','التصدير يشمل بيانات العرض فقط؛ المنتج الفعلي يطبق صلاحيات العميل على التصدير أيضًا.':'The export contains demo data only. The live product also enforces customer permissions on exports.',
    'لا توجد بيانات تاريخية لهذا البيت.':'No historical data for this greenhouse.',
    'وقت التنفيذ':'Executed at','المنفذ':'Operator','النتيجة':'Result',
    'لا توجد أحداث تشغيل فعلية في نسخة العرض.':'There are no real control events in the demo.',
    'الاتصال':'Connectivity','حالة الشريحة والرصيد والبيانات المتبقية وتاريخ انتهاء الباقة.':'SIM status, balance, remaining data and plan expiry.',
    'قائمة الشرائح':'SIM list','طلبات الشحن':'Top-up orders','بحث':'Search',
    'اسم الشريحة أو رقمها':'SIM name or number','بانتظار واجهة المورد':'Awaiting vendor API',
    'الشريحة':'SIM','الجهاز':'Device','البيانات المتبقية':'Remaining data',
    'انتهاء الباقة':'Plan expiry','رقم الطلب':'Order number','القيمة':'Amount',
    'لا توجد شرائح مرتبطة في نسخة العرض.':'There are no linked SIM cards in the demo.',
    'لا توجد طلبات شحن في نسخة العرض.':'There are no top-up orders in the demo.',
    'شرائح مرتبطة':'linked SIM cards','طلبات شحن':'top-up orders',
    'العرض الميداني':'Field display',
    'محرر تمهيدي للنص والوقت والبيانات، يظهر فقط للعميل الذي لديه شاشة.':'A basic text, time and data editor shown only to customers with a display.',
    'المحرر':'Editor','المعاينة':'Preview',
    'لا يوجد محتوى محفوظ للعرض':'No saved content to display',
    'المعاينة محلية ولا تُرسل إلى شاشة فعلية.':'This local preview is not sent to a physical display.',
    'النص':'Text','اكتب النص المراد عرضه':'Enter text to display',
    'حفظ المعاينة':'Save preview','تم الحفظ محليًا':'Saved locally',
    'اضغط على الخلايا لتخطيط عرض أولي. إرسال التصميم إلى الجهاز يحتاج API ومقاس الشاشة الفعلي.':'Select cells to sketch a display. Sending it to a device requires its API and actual display size.',
    'التشخيص':'Diagnostics',
    'اسم البيت وحالة الجهاز وآخر تحديث له؛ تظهر المعرفات الفنية للموظف المصرح فقط.':'Greenhouse, device status and last update. Technical IDs are visible only to authorized staff.',
    'حالة الاتصال':'Connection status','قوة الإشارة':'Signal strength','آخر تحديث':'Last update',
    'غير متحقق':'Unverified','بانتظار API':'Awaiting API',
    'التوثيق البصري':'Visual records',
    'ألبوم زمني لدورة النمو عند ربط كاميرا تدعم التقاط الإطارات.':'A growth timeline appears when a camera that captures frames is linked.',
    'لا توجد لقطات نمو':'No growth images',
    'سيظهر تسلسل الصور والفيديو وحالة دورة التصوير بعد ربط الكاميرا.':'The image and video sequence and capture-cycle status will appear after linking a camera.',
    'مفاتيح التشغيل':'Switches','فتح وطي التظليل':'Shade control','نسبة الفتح':'Opening percentage',
    'قائمة البيوت':'Greenhouse list','تحديد الكل':'Select all',
    'هذه بطاقات مثال للوظائف التي ظهرت في حساب Xiaoma؛ حالة الأجهزة الحقيقية تحتاج API المورد.':'These sample cards reflect functions seen in Xiaoma. Live device status requires the vendor API.',
    'درجة الفتح':'Opening degree',
    'لا يظهر جهاز من هذا النوع في الحساب المرجعي؛ إرسال الأمر غير متاح حتى تتحدد قدرة الموديل.':'No device of this type appears in the reference account. Sending a command requires confirmed model capabilities.',
    'طريقة الإغلاق':'Closing method','إغلاق عادي':'Normal close','إغلاق بعد مدة':'Close after delay',
    'إغلاق بعد كمية':'Close after volume','المدة بالثواني':'Duration in seconds',
    'عدد الثواني':'Seconds','حساس التدفق':'Flow sensor',
    'بانتظار تعريف حساس التدفق':'Awaiting flow-sensor details',
    'كمية المياه باللتر':'Water volume in liters','عدد اللترات':'Liters',
    'معاينة للخيارات التي ظهرت في Xiaoma. لم يُحفظ إعداد ولم يُرسل أمر.':'Preview of options seen in Xiaoma. No setting was saved and no command was sent.',
    'إغلاق المعاينة':'Close preview','اسم البيت':'Greenhouse name',
    'حفظ محلي للتجربة فقط. لا يتم ربط جهاز.':'Saved locally for demo only. No device is linked.',
    'حفظ البيت':'Save greenhouse','قاعدة تنبيه تجريبية':'Demo alert rule',
    'هذه القاعدة لا تُرسل إشعارات فعلية.':'This rule sends no real notifications.',
    'حفظ القاعدة':'Save rule',
    'يمكن عرض شروط التشغيل والوقت والجهاز هنا بعد تأكيد مواصفات الموديل وواجهة المورد.':'Control conditions, timing and device can appear here after the model and vendor API are confirmed.',
    'هذه معاينة للواجهة فقط؛ لا توجد قاعدة مفعّلة ولم يُرسل أمر للجهاز.':'Interface preview only. No rule is active and no command was sent.',
    'إغلاق':'Close','خلية':'Cell','مثل: البيت المحمي ٤':'Example: Greenhouse 4',
    'مثل: ارتفاع الحرارة':'Example: High temperature','مثل: أعلى من ٣٥ °C':'Example: Above 35 °C'
  };

  Object.assign(copy, {
    'منصة إدارة الزراعة الذكية':'Smart farming management platform',
    'تسجيل الدخول':'Sign in','مزرعتك، في مكان واحد.':'Your farm in one place.',
    'ادخل بحسابك للوصول إلى المزارع والبيوت المصرح لك بها.':'Sign in to access the farms and greenhouses assigned to you.',
    'البريد الإلكتروني':'Email address','كلمة المرور':'Password','دخول':'Sign in',
    'حالة الأجهزة والقراءات تظهر من API الرسمي عند إضافته. الأوامر غير مفعلة بدون تأكيد المورد.':'Device status and readings will come from the official API when connected. Commands remain disabled until vendor confirmation.',
    'العميل':'Customer','خروج':'Sign out','الصفحة المفتوحة':'Open page',
    'لوحة إدارة MIG Farm':'MIG Farm admin dashboard','لوحة العميل':'Customer dashboard',
    'المزارع والبيوت':'Farms and greenhouses','القراءات':'Readings','التحكم':'Control',
    'المستخدمون':'Users','الكاميرات والنمو':'Cameras and growth',
    'الربط والتشخيص':'Integration and diagnostics','حسابي':'My account',
    'وصول كامل للعميل':'Full customer access','فني':'Technician','عميل':'Customer',
    'مشاهد':'Viewer','دعم MIG':'MIG support','لا توجد بيانات متاحة بعد.':'No data available yet.',
    'متصل':'Online','غير متصل':'Offline','غير معروف':'Unknown',
    'تأكد التنفيذ':'Execution confirmed','أُرسل':'Sent','جارٍ الإرسال':'Sending',
    'فشل':'Failed','غير مؤكد':'Unconfirmed','انتهت المهلة':'Timed out',
    'بيت غير متاح':'Greenhouse unavailable','جهاز غير متاح':'Device unavailable',
    'لا توجد أجهزة مخصصة لك':'No devices assigned to you',
    'تواصل مع إدارة MIG Farm لإضافة جهازك إلى حسابك.':'Contact MIG Farm to assign a device to your account.',
    'تصفية حسب البيت':'Filter by greenhouse','كل البيوت المصرح بها':'All permitted greenhouses',
    'لا توجد قراءة':'No reading','أجهزتي وقراءاتي':'My devices and readings',
    'القراءات والأوامر الخاصة بالأجهزة المسجلة على حسابك فقط.':'Only readings and commands for devices assigned to your account are shown.',
    'راجع توقيت كل قراءة قبل اتخاذ قرار تشغيل.':'Check each reading time before operating a device.',
    'بانتظار وصول قراءات جهازك بعد ربط API الرسمي.':'Waiting for device readings after the official API is connected.',
    'أجهزتي':'My devices','القراءات المسجلة':'Recorded readings',
    'الأجهزة المتصلة':'Connected devices','التنبيهات غير المقروءة':'Unread alerts',
    'آخر قراءة':'Latest reading','وصولها:':'Received:',
    'بانتظار ربط الجهاز والحساس.':'Awaiting device and sensor connection.',
    'عرض القراءات':'View readings','لم تُخصص لك أجهزة بعد.':'No devices have been assigned to you yet.',
    'إدارة العملاء وربط الأجهزة بحساباتهم. كل عميل يدخل إلى بياناته فقط.':'Manage customers and assign devices. Each customer sees only their own data.',
    'الأجهزة المسجلة':'Registered devices','الحسابات':'Accounts','الإجراء':'Action',
    'فتح العميل':'Open customer','إضافة عميل بعد البيع':'Add customer after sale',
    'اسم العميل أو المزرعة':'Customer or farm name','بريد العميل':'Customer email',
    'كلمة مرور أولية':'Initial password','إنشاء حساب العميل':'Create customer account',
    'تخصيص جهاز إلى':'Assign device to','اسم الجهاز':'Device name',
    'النوع أو الموديل':'Type or model','معرف الجهاز لدى المورد، إن وجد':'Vendor device ID, if available',
    'الموقع':'Site','تخصيص الجهاز':'Assign device',
    'إضافة الجهاز لا تفعّل الاتصال أو الأوامر حتى يصل توثيق API الرسمي.':'Adding a device does not enable connection or commands until the official API documentation arrives.',
    'تقسيم واضح لكل عميل، مع صلاحيات على مستوى البيت.':'A clear farm structure for each customer, with greenhouse-level permissions.',
    'المزارع':'Farms','البيوت':'Greenhouses','إضافة مزرعة':'Add farm',
    'اسم المزرعة':'Farm name','حفظ المزرعة':'Save farm','حفظ البيت':'Save greenhouse',
    'وقت القياس ووقت وصول القراءة منفصلان لتمييز البيانات المتأخرة.':'Measurement time and arrival time are separate so delayed data is clear.',
    'وقت الوصول':'Received at',
    'فتح وغلق':'Open and close','طي وفرد':'Collapse and expand',
    'إرسال النسبة':'Send percentage','الأوامر المتاحة حسب قدرات الجهاز.':'Commands depend on device capabilities.',
    'قدرات هذا الموديل لم تُربط بعد.':'This model’s capabilities are not connected yet.',
    'ضبط الأتمتة':'Configure automation',
    'اختر جهازك وأرسل الأمر المسموح به؛ حالة تنفيذ الجهاز تظهر في سجل الأوامر.':'Choose a device and send an allowed command. Execution status appears in the command log.',
    'التحكم الحقيقي متوقف حتى تصل واجهة Xiaoma الرسمية وقدرات موديل الجهاز. إرسال الطلب لا يعني تأكيد التنفيذ.':'Live control is disabled until the official Xiaoma API and model capabilities are confirmed. Sending a request is not execution confirmation.',
    'نوع التحكم':'Control type','لا توجد أجهزة تدعم نوع التحكم المحدد في هذا البيت.':'No devices support this control type in the selected greenhouse.',
    'آخر اتصال:':'Last seen:','حالات الأوامر':'Command status','الأمر':'Command',
    'البلاغات مرتبطة ببيت وجهاز ووقت حدوثها.':'Alerts are linked to a greenhouse, device and occurrence time.',
    'البلاغ':'Alert','الأهمية':'Severity','الوقت':'Time','مقروء':'Read',
    'جديد':'New','تأكيد الاطلاع':'Acknowledge',
    'القراءات والأوامر المتاحة لحسابك فقط.':'Only readings and commands available to your account are shown.',
    'تصدير القراءات CSV':'Export readings CSV','الأحداث':'Events',
    'سجل التدقيق':'Audit log','المستخدم':'User',
    'لا توجد صلاحية لهذه الصفحة.':'You do not have access to this page.',
    'حسابك':'Your account','سحب الوصول':'Remove access','الدور':'Role',
    'حفظ الصلاحيات':'Save permissions',
    'المستخدمون والصلاحيات':'Users and permissions',
    'أنشئ حسابًا وحدد دوره والبيوت التي يراها. دخول الدعم محدود بمدة ويسجل في التدقيق.':'Create an account, choose its role and visible greenhouses. Support access expires and is logged.',
    'أعضاء العميل':'Customer team','لا توجد حسابات.':'No accounts yet.',
    'إضافة مستخدم':'Add user','البيوت المتاحة':'Available greenhouses',
    'أنشئ بيتًا أولًا.':'Create a greenhouse first.','إنشاء الحساب':'Create account',
    'إذن دعم مؤقت':'Temporary support access',
    'بريد موظف الدعم المسجل':'Registered support staff email',
    'المدة بالدقائق':'Duration in minutes','منح الوصول':'Grant access',
    'الري، رصد الآفات، محطة الطقس، رطوبة التربة، ومراقبة الشتلات.':'Irrigation, pest monitoring, weather, soil moisture and seedlings.',
    'تُفعّل الوحدات بحسب موديل الجهاز وقنواته بعد وصول توثيق Xiaoma.':'Modules are enabled according to the device model and channels after Xiaoma documentation arrives.',
    'نظام الري':'Irrigation system','مراقبة الشتلات':'Seedling monitoring',
    'الفيديو المباشر، تحريك الكاميرا، وصور تتبع نمو المحصول تعتمد على قدرات أجهزة التصوير.':'Live video, camera movement and crop-growth images depend on camera capabilities.',
    'لا توجد كاميرات مرتبطة.':'No cameras are linked.',
    'لا توجد إطارات أو فيديو نمو مرتبط.':'No growth frames or video are linked.',
    'نقطة جمع الجهاز والبيت، ومعرفة حالة الاتصال والقدرات التي يسمح بها الموديل.':'View each device and greenhouse, connection status and model capabilities.',
    'موصل Xiaoma غير مُعد حتى يصل توثيق API وأرقام الموديلات. لا توجد نقاط نهاية مفترضة.':'Xiaoma integration is not configured until API documentation and model numbers arrive. No endpoints are assumed.',
    'الاسم':'Name','النوع':'Type','معرف المورد':'Vendor ID','آخر اتصال':'Last seen',
    'وحدات قيد التجهيز':'Modules in preparation',
    'قواعد التنبيه الأربع، سجل الأتمتة، شرائح الاتصال، محرر LED، وتصدير البيانات ستتصل بوظائف المورد بعد التحقق من الدعم الفعلي لكل موديل.':'The four alert types, automation log, SIM cards, LED editor and exports will connect to vendor functions after support is confirmed for each model.',
    'غيّر كلمة المرور الأولية بعد أول دخول، واحتفظ بها في مكان آمن.':'Change the initial password after first sign-in and keep it safe.',
    'تغيير كلمة المرور':'Change password','كلمة المرور الحالية':'Current password',
    'كلمة المرور الجديدة':'New password','تحديث كلمة المرور':'Update password',
    'تم إنشاء حساب العميل. أرسل بيانات الدخول له بطريقة آمنة.':'Customer account created. Share sign-in details securely.',
    'تم تخصيص الجهاز للعميل.':'Device assigned to customer.',
    'تمت إضافة المزرعة':'Farm added','تمت إضافة البيت':'Greenhouse added',
    'تم إنشاء الحساب. شارك بيانات الدخول بطريقة آمنة.':'Account created. Share sign-in details securely.',
    'تم منح وصول الدعم المؤقت':'Temporary support access granted',
    'تم تغيير كلمة المرور':'Password changed','تم تحديث الصلاحيات':'Permissions updated',
    'تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.':'Sign-in failed. Check your email and password.',
    'تعذر الحفظ:':'Could not save:',
    'الأمر غير متاح لجهاز واحد أو أكثر.':'Command unavailable for one or more devices.',
    'أدخل نسبة فتح من 0 إلى 100.':'Enter an opening percentage from 0 to 100.',
    'موصل Xiaoma لم يُعد بعد؛ لم يُنفذ أي أمر فعلي.':'Xiaoma integration is not configured; no live command was executed.',
    'تم تسجيل':'Recorded','وتعذر':'and failed','راجع حالة تأكيد التنفيذ في السجل.':'Check execution confirmation in the log.',
    'تم سحب الوصول':'Access removed','تعذر سحب الوصول:':'Could not remove access:',
    'تم تسجيل الاطلاع':'Acknowledgement recorded','ينتهي':'Expires',
    'إرسال «':'Send “','إلى':'to','أجهزة':'devices',
    'سحب وصول «':'Remove access for “','من هذا العميل؟':'from this customer?',
    'بانتظار توثيق أتمتة الجهاز من المورد':'Awaiting vendor automation documentation',
    'الكاميرات ونمو المحصول':'Cameras and crop growth','أمر':'command'
  });
  Object.assign(copy, {
    'الإدارة':'Management','المتابعة':'Monitoring','التشغيل':'Operations','الحساب':'Account',
    'افتح القائمة':'Open menu','أغلق القائمة':'Close menu','القائمة':'Menu','إغلاق':'Close',
    'القراءات وحالة الأجهزة من Xiaoma. راجع وقت القياس قبل الاعتماد على أي قيمة.':'Readings and device status come from Xiaoma. Check the measurement time before relying on a value.',
    'تعذر فحص قراءات Xiaoma':'Could not check Xiaoma readings','جارٍ فحص قراءات Xiaoma':'Checking Xiaoma readings',
    'القياسات الحالية قديمة':'Current measurements are outdated','وصلت قياسات حديثة':'Fresh measurements received',
    'لا توجد قياسات من Xiaoma':'No Xiaoma measurements','سيظهر وقت كل قياس بمجرد وصول رد المورد.':'Measurement times will appear when the vendor responds.',
    'الوحدة ظاهرة متصلة، لكن آخر قياس للحساسات أقدم من 24 ساعة. القيم أدناه تاريخية ولا تصلح لاتخاذ قرار تشغيل.':'The gateway appears online, but its sensor measurements are over 24 hours old. These historical values should not guide an operation.',
    'راجع وقت القياس لكل حساس قبل الاعتماد عليه.':'Check each sensor measurement time before relying on it.',
    'لم تصل قراءات لهذه الحساسات بعد.':'No measurements have arrived for these sensors yet.',
    'آخر فحص:':'Last checked:','تفاصيل القراءات':'Reading details',
    'الأجهزة المسجلة':'Registered devices','قراءات حديثة':'Fresh readings','حساسات بلا قياس حديث':'Sensors without fresh data',
    'الوحدات المتصلة بحسب المورد':'Vendor reported online units',
    'قراءة حديثة':'Fresh reading','قراءة قديمة':'Outdated reading','بلا قراءة':'No reading',
    'بانتظار قياس من المورد':'Waiting for a vendor measurement','آخر قياس:':'Last measured:',
    'القياسات المعروضة قديمة. راجع وقت القياس؛ اتصال الوحدة لا يثبت وصول بيانات جديدة.':'Shown measurements are outdated. Check measurement time; an online gateway does not prove new data is arriving.',
    'آخر قراءات Xiaoma':'Latest Xiaoma readings','تحديث القراءات':'Refresh readings',
    'حديثة':'Fresh','قديمة':'Outdated',
    'وقت القياس من المورد هو المرجع، حتى لو ظهرت القيمة الآن على الشاشة.':'The vendor measurement time is authoritative, even when a value just appeared on screen.',
    'لم تُخصص لك حساسات بعد.':'No sensors have been assigned yet.',
    'أجهزة التحكم':'Control devices','راجع حالة الجهاز قبل إرسال أمر جديد.':'Check device status before sending a new command.',
    'فتح التحكم':'Open controls','الأوامر متاحة':'Commands available','أوامر الجهاز مقفولة':'Device commands disabled',
    'الزر يرسل أمرًا حقيقيًا إلى Xiaoma بعد تأكيدك.':'This button sends a real command to Xiaoma after your confirmation.',
    'أوامر هذا الجهاز غير مفعلة.':'Commands for this device are disabled.',
    'آخر طلب:':'Last request:','قبول المورد لا يثبت حركة الجهاز.':'Vendor acceptance does not prove device movement.',
    'فحص حالة الجهاز':'Check device status','حالة Xiaoma لم تُفحص بعد.':'Xiaoma status has not been checked.',
    'جارٍ قراءة حالة الجهاز…':'Checking device status…','تعذر قراءة حالة الجهاز:':'Could not read device status:',
    'حالة Xiaoma:':'Xiaoma status:','كود':'Code','مفتوح':'Open','مغلق':'Closed',
    'اتجاه أمامي':'Forward','اتجاه عكسي':'Reverse','متوقف':'Stopped',
    'دي قراءة حالة حالية، مش تأكيد لتنفيذ آخر أمر.':'This is a current status reading, not proof that the last command executed.',
    'التنفيذ على الجهاز غير مؤكد':'Device execution is unconfirmed',
    'الأوامر المتاحة مرتبطة بصلاحية حسابك والبيت والجهاز المحدد.':'Available commands depend on your role, greenhouse and selected device.',
    'زراير الأجهزة المفعلة ممكن تشغل معدات حقيقية بعد التأكيد. قبول Xiaoma للطلب لا يثبت حركة الجهاز؛ استخدم «فحص حالة الجهاز» للقراءة فقط.':'Enabled buttons may operate real equipment after confirmation. Xiaoma accepting a request does not prove movement; use Check device status for a read-only check.',
    'سُجل':'Recorded','طلب، وتعذر':'request(s), failed:',
    'إرسال الطلب لا يؤكد حركة الجهاز؛ راجع حالة Xiaoma.':'Sending a request does not confirm device movement; check Xiaoma status.',
    'تشخيص تحديث البيانات':'Telemetry diagnostics','فحص قراءات Xiaoma':'Check Xiaoma readings',
    'جارٍ فحص الحساسات…':'Checking sensors…',
    'اتصال الوحدة لا يثبت وصول قياسات جديدة. السجل الحديث فارغ؛ راجع مسار رفع البيانات في Xiaoma قبل الاعتماد على القيم.':'An online gateway does not prove new sensor data is arriving. Recent history is empty; check Xiaoma’s reporting path before relying on values.',
    'الفحص يقرأ آخر قياس، سجل 7 أيام، وسجل 12 ساعة عالي الدقة للحساسات المرتبطة بهذا العميل. لا يرسل أوامر للجهاز.':'This read-only check retrieves the latest measurement, seven-day history and 12-hour precision history for this customer’s sensors.',
    'وقت الفحص:':'Checked at:','وقت الاتصال لدى المورد':'Vendor connection time',
    'آخر قياس':'Last measurement','صفوف 7 أيام':'Seven-day rows','صفوف 12 ساعة':'Twelve-hour rows',
    'الأمر يُرسل إلى Xiaoma':'Command sent to Xiaoma'
  });
  Object.assign(copy, {
    'فحص ربط الأمر':'Check command mapping','لم يُفحص تطابق بيانات الجهاز مع قائمة Xiaoma الحالية.':'The device has not been checked against Xiaoma’s current catalogue.',
    'جارٍ فحص قائمة Xiaoma والاتصال والحالة…':'Checking Xiaoma catalogue, connection and status…',
    'تعذر فحص الربط:':'Could not check command mapping:',
    'الربط مطابق والاتصال متاح':'Mapping matches and gateway is online','الأمر غير جاهز للإرسال':'Command is not ready to send',
    'تطابق قائمة المورد:':'Vendor catalogue match:','سماح الخادم:':'Server authorization:','اتصال الوحدة:':'Gateway connection:',
    'نعم':'Yes','لا':'No','مسار الإرسال:':'Command endpoint:','الأكواد:':'Codes:','كود الحالة الحالي:':'Current status code:',
    'غير متاح':'Unavailable','غير موثق':'Undocumented','فُحص':'Checked',
    'ده فحص قراءة فقط، ولا يؤكد تنفيذ أمر سابق.':'This check only reads data; it does not confirm a previous command.',
    'الطلب قيد الإرسال':'Request is being sent','قبل Xiaoma الطلب؛ تنفيذ الجهاز غير مؤكد':'Xiaoma accepted the request; device execution is unconfirmed',
    'أكد المورد تنفيذ الجهاز':'Vendor confirmed device execution','رفض المورد الطلب أو فشل قبل الإرسال':'Vendor rejected the request or it failed before sending',
    'انتهت مهلة التأكيد؛ نتيجة الجهاز غير معروفة':'Confirmation timed out; device outcome is unknown',
    'انتهت مهلة التحقق قبل إرسال الأمر':'The verification deadline elapsed before dispatch','الحالة غير معروفة':'Status unknown',
    'سجل الأوامر':'Command log','طلبه':'Requested by','المراجعة':'Review','تحديث النتيجة':'Refresh result',
    'سجل Xiaoma':'Xiaoma log','سجل Xiaoma لهذا الجهاز':'Xiaoma log for this device',
    'جارٍ قراءة سجل Xiaoma…':'Loading Xiaoma log…','تعذر قراءة سجل Xiaoma:':'Could not load Xiaoma log:',
    'طلبات تحكم مسجلة عند المورد. السجل لا يثبت حركة الجهاز ولا يربط الطلب بأمر MIG بعينه.':'Control requests recorded by the vendor. This log does not prove device movement or link a record to a specific MIG command.',
    'لا توجد طلبات في الصفحة الأولى من سجل المورد.':'No control requests on the first page of the vendor log.',
    'هدف':'Target',
    'زراير الأجهزة المفعلة ممكن تشغل معدات حقيقية بعد التأكيد. افحص ربط الأمر بالقراءة فقط قبل الاستخدام. قبول Xiaoma للطلب لا يثبت حركة الجهاز.':'Enabled buttons may operate real equipment after confirmation. Check command mapping using read-only calls before use. Xiaoma acceptance does not prove device movement.'
  });
  const exact = new Map(Object.entries(copy));
  const phrases = [...exact.entries()].sort((a,b) => b[0].length-a[0].length);
  const arabic = /[\u0600-\u06ff]/;
  const digits = '٠١٢٣٤٥٦٧٨٩';
  const western = value => value.replace(/[٠-٩]/g, d => String(digits.indexOf(d))).replace(/٫/g,'.');
  const originals = new WeakMap();
  const rendered = new WeakMap();
  const attributes = new WeakMap();
  let language;

  function translate(value) {
    if (!arabic.test(value)) return value;
    const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (/^مسار أمر (.+) لـ (\d+|[٠-٩]+) أجهزة$/.test(match[2])) {
      const [,action,count] = match[2].match(/^مسار أمر (.+) لـ (\d+|[٠-٩]+) أجهزة$/);
      return match[1] + `Command flow: ${translate(action)} for ${western(count)} devices` + match[3];
    }
    let result = exact.get(match[2]);
    if (result === undefined) {
      result = match[2];
      for (const [source, target] of phrases) {
        if (source.length < 2) continue;
        if (result.includes(source)) result = result.replaceAll(source, target);
      }
    }
    result = western(result);
    if (/^\d.*[صم]$/.test(result)) result = result.replace(/\sص$/,' AM').replace(/\sم$/,' PM');
    return match[1] + result + match[3];
  }
  function setText(node) {
    if (!node.parentElement || node.parentElement.closest('script,style,textarea,[data-language-toggle]')) return;
    const value = node.nodeValue;
    if (language === 'en') {
      if (value === rendered.get(node)) return;
      if (arabic.test(value)) originals.set(node,value);
      const source = originals.get(node) ?? value;
      const result = translate(source);
      if (value !== result) node.nodeValue = result;
      rendered.set(node,result);
    } else if (originals.has(node)) {
      if (value === rendered.get(node)) node.nodeValue = originals.get(node);
      originals.delete(node);
      rendered.delete(node);
    }
  }
  function setAttributes(element) {
    if (!(element instanceof Element) || element.matches('[data-language-toggle]')) return;
    for (const name of ['aria-label','placeholder','title']) {
      const current = element.getAttribute(name);
      if (current === null) continue;
      let stored = attributes.get(element);
      if (!stored) { stored = {}; attributes.set(element,stored); }
      if (language === 'en') {
        if (current !== stored[name]?.translated) stored[name] = {original:current,translated:translate(current)};
        if (current !== stored[name].translated) element.setAttribute(name,stored[name].translated);
      } else if (stored[name]) {
        if (current === stored[name].translated) element.setAttribute(name,stored[name].original);
        delete stored[name];
      }
    }
  }
  function visit(root) {
    if (root.nodeType === Node.TEXT_NODE) { setText(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE) setAttributes(root);
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) setText(node);
      else setAttributes(node);
    }
  }
  function updateButtons() {
    document.querySelectorAll('[data-language-toggle]').forEach(button => {
      button.textContent = language === 'ar' ? 'English' : 'العربية';
      button.setAttribute('aria-label',language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
      button.setAttribute('title',language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
    });
  }
  function setLanguage(next) {
    language = next === 'en' ? 'en' : 'ar';
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('mig-farm-language',language); } catch {}
    visit(document);
    updateButtons();
    if (document.title.startsWith('Mig Farm Cloud | ')) {
      document.title = 'Mig Farm Cloud | ' + (language === 'en' ? translate(document.getElementById('page-title')?.textContent || '') : (document.getElementById('page-title')?.textContent || 'مزرعتي'));
    }
    window.dispatchEvent(new Event('migfarm:languagechange'));
  }
  function makeToggle(parent) {
    if (!parent) return;
    const button = document.createElement('button');
    button.className = 'language-toggle';
    button.dataset.languageToggle = '';
    button.type = 'button';
    button.addEventListener('click',() => setLanguage(language === 'ar' ? 'en' : 'ar'));
    parent.prepend(button);
  }
  makeToggle(document.querySelector('.topbar-actions, .top-actions'));
  makeToggle(document.querySelector('#login-form'));
  try { language = localStorage.getItem('mig-farm-language') === 'en' ? 'en' : 'ar'; }
  catch { language = 'ar'; }
  setLanguage(language);
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'characterData') visit(change.target);
      else for (const node of change.addedNodes) visit(node);
    }
  }).observe(document.documentElement,{subtree:true,childList:true,characterData:true});
  window.migFarmLanguage = { get current() { return language; }, set:setLanguage, translate };
})();

