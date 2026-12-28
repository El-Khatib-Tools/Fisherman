// Arabic menus: the code stays in English, tr() turns what is shown into Egyptian Arabic.
let LANG = 'ar'; const DIR = () => LANG === 'ar' ? 'rtl' : 'ltr';
const AR = {
  'Send files': 'ابعت ملفات', 'Exports': 'التصديرات', 'New section': 'مربع جديد', 'Add a section of your own': 'ضيف مربع جديد باسمك', 'Newest exported videos': 'آخر الفيديوهات اللي اتصدّرت',
  'Search actions, themes, quick replies…': 'دوّر على حد أو رسالة أو أمر…', 'Full chat list': 'القايمة كلها / المجموعات', 'Customize': 'ظبّط على مزاجك', 'Close': 'اقفل',
  'Minimize': 'صغّر', 'Maximize': 'كبّر', 'Close window': 'اقفل الشباك',
  'Send files  (Ctrl+Shift+D)': 'ابعت ملفات', 'Snip & send screenshot  (Ctrl+Shift+S)': 'قص جزء من الشاشة وابعته',
  'Quick replies  (Ctrl+Shift+Q)': 'ردود سريعة', 'Private chat notes  (Ctrl+Shift+N)': 'ملاحظات خاصة عن الشات', 
  'Privacy blur  (Ctrl+Shift+P)': 'تغبيش الشاتات', 'Do not disturb': 'ممنوع الإزعاج', 'App lock  (Ctrl+L)': 'قفل برقم سري', 'Focus mode  (Ctrl+Shift+F)': 'إخفاء قايمة الشاتات',
  'Next theme': 'الشكل اللي بعده', 'Always on top  (Ctrl+Shift+T)': 'فوق كل الشبابيك', 'Mini mode  (Ctrl+Shift+M)': 'شباك صغير', 'Settings  (Ctrl+,)': 'الإعدادات', 'Settings': 'الإعدادات',
  'Quick replies': 'ردود سريعة', 'Edit quick replies': 'عدّل الردود', 'Private notes for this chat. Only stored on this PC.': 'ملاحظات عن الشات ده، بتتحفظ على جهازك بس.',
  'Saved automatically. Notes follow the chat name.': 'بتتحفظ لوحدها.', 'Type a command, theme or quick reply…': 'اكتب اسم الأمر…',
  'Send as Document': 'ابعته كملف', 'Original file, full quality. No compression.': 'الجودة الأصلية من غير ضغط.', 'Send as Photo / Video': 'ابعته كصورة أو فيديو', 'WhatsApp compresses it and shows a preview.': 'واتساب بيضغطه وبيشتغل جوه الشات.',
  'Send as document': 'ابعت كملف', 'Photo/Video': 'صورة/فيديو', 'Discard': 'سيبهم', 'Default': 'الأساسي',
  'Fisherman is locked': 'البرنامج مقفول', 'Enter your PIN to continue': 'اكتب الرقم السري', 'Unlock': 'افتح', 'Wrong PIN': 'الرقم غلط',
  'Bold  Ctrl+B': 'عريض', 'Italic  Ctrl+I': 'مايل', 'Strike  Ctrl+Shift+X': 'مشطوب', 'Monospace  Ctrl+Shift+K': 'خط كود', 'Quote': 'اقتباس',
  'Quiet hours active': 'ساعات الهدوء شغالة', 'Do not disturb is on': 'ممنوع الإزعاج شغال',
  'Click a choice · Esc to cancel': 'اختار واحدة، أو Esc للإلغاء', 'Drop on a choice · drop anywhere else to cancel': 'ارمي الملف على اختيار', 'Drop anywhere for the default, or on a choice': 'ارمي الملف في أي مكان',
  'Still attaching the previous files…': 'لسه بحمّل الملفات اللي قبلها…', 'Some files are not photos or videos, so everything is sent as documents.': 'فيه ملفات مش صور ولا فيديو، فكله هيتبعت كملفات.',
  'The clipboard has no image to paste.': 'مفيش صورة منسوخة.', 'Open a chat first.': 'افتح شات الأول.', 'No quick replies yet. Add some in Settings › Sending.': 'مفيش ردود لسه. ضيفها من الإعدادات.',
  
  'Delete': 'امسح',
  'No matching action': 'مفيش أمر بالاسم ده',
  'Look': 'الشكل', 'Speed': 'السرعة', 'Sending': 'الإرسال', 'Privacy': 'الخصوصية', 'Extensions': 'إضافات', 'Window': 'الشباك', 'Shortcuts': 'الاختصارات', 'About': 'عن البرنامج',
  'Theme': 'شكل جاهز', 'Accent color': 'اللون الأساسي', 'Custom': 'من اختيارك', 'Follows the theme': 'ماشي مع الشكل', 'Reset': 'رجّع', 'Font': 'الخط',
  'Message text size': 'حجم كلام الرسايل', '0 = WhatsApp default': 'صفر = زي واتساب', 'Glass': 'الزجاج', 'Glass effect': 'تأثير الزجاج', 'See-through panels over the window backdrop': 'الشباك بيبان اللي وراه',
  'Window material': 'نوع الزجاج', 'Windows 11 backdrop': 'من ويندوز 11', 'Acrylic': 'أكريليك', 'Mica': 'ميكا', 'Tabbed': 'ميكا غامق', 'Solid': 'سادة',
  'Panel opacity': 'سُمك الزجاج', 'Lower = more see-through': 'أقل = شفاف أكتر', 'Blur': 'التغبيش', 'Frosting behind panels': 'ورا اللوحات', 'Corner radius': 'تدوير الحواف', 'Bubbles, message box and panels': 'الرسايل ومربع الكتابة',
  'Chat': 'الشات', 'Wallpaper': 'خلفية الشات', 'Custom image': 'صورة من عندك', 'None': 'مفيش', 'Choose': 'اختار', 'Clear': 'شيلها', 'Wallpaper dim': 'تهدية الخلفية', 'Keeps messages readable': 'عشان الكلام يتقري',
  'Doodle pattern': 'رسومات واتساب', "WhatsApp's background pattern": 'النقشة اللي ورا الشات', 'Incoming bubble': 'لون الرسالة اللي جاية', 'Outgoing bubble': 'لون رسالتك', 'Auto from theme': 'تلقائي', 'Auto from accent': 'تلقائي', 'Auto': 'تلقائي',
  'Reset look': 'رجّع الشكل الأساسي', 'Back to defaults (keeps replies, notes, PIN)': 'الردود والملاحظات بتفضل', 'Wallpaper set.': 'الخلفية اتحطت.',
  'Lean WhatsApp': 'واتساب أخف', 'Hide the parts of WhatsApp most people never use. Nothing is deleted; switch them back on any time.': 'بيخفي اللي مش بتستخدمه. مفيش حاجة بتتمسح.',
  'Hide Meta AI': 'اخفي Meta AI', 'The Meta AI button and suggestions': 'الزرار والاقتراحات', 'Hide Updates': 'اخفي الحالات والقنوات', 'Status and Channels in the left bar': 'من الشريط الجانبي', 'Hide Communities': 'اخفي المجتمعات', 'The Communities button in the left bar': 'من الشريط الجانبي', 'Hide app promos': 'اخفي الإعلانات', '"Download WhatsApp for Windows" banners': 'بتاعة نزّل البرنامج',
  'Smoothness': 'النعومة', 'Message animations': 'حركة للرسايل', 'Off is smoother in long chats': 'مقفولة أنعم في الشاتات الطويلة', 'Off = solid panels, lightest on older PCs': 'مقفول = أخف حاجة', 'Solid uses the least GPU': 'السادة أخف على كارت الشاشة', 'Clear cache & reload': 'فضّي المؤقت وافتح تاني',
  'If WhatsApp ever feels slow after an update, "Clear cache & reload" keeps you signed in and usually fixes it.': 'لو تقل بعد تحديث، دوس عليه. مش هيخرّجك من الحساب.',
  'Send files as documents': 'ابعت كملفات', 'Snip & send': 'قص وابعت', 'Paste as document': 'الصق كملف', 'Drag & drop files': 'لما ترمي ملف', 'Ask': 'اسألني', 'Ask every time': 'اسألني كل مرة', 'Always document': 'دايماً ملف', 'Always photo/video': 'دايماً صورة/فيديو', 'WhatsApp default': 'زي واتساب',
  'Paste images into the message box': 'لما تلصق صورة', 'Snip & send screenshots': 'لما تقص الشاشة', 'Document': 'ملف', 'Photo': 'صورة', 'Send automatically': 'ابعت على طول', 'Press send for you after files are attached': 'يدوس إرسال بدالك بعد ما الملف يتحمّل',
  '"Send to" in Explorer': 'كليك يمين في الفولدرات', 'Right-click files › Send to › Fisherman': 'زرار إرسال إلى', 'Formatting bar': 'شريط تنسيق', 'Bold / italic / strike / mono when you select text': 'بيظهر لما تحدد كلام', 'Appears when you select text in the message box': 'بيظهر لما تحدد كلام',
  'Name': 'الاسم', 'Message text': 'نص الرد', 'Add quick reply': 'ضيف رد', 'Use them from ⚡, Ctrl+Shift+Q, Alt+1…9, or Ctrl+K and type "insert".': 'بتلاقيهم في زرار البرق فوق.',
  'App lock': 'القفل', 'PIN is set': 'فيه رقم سري', 'Set a PIN': 'حط رقم سري', 'New PIN (4–12 digits)': 'رقم جديد', 'PIN (4–12 digits)': 'من 4 لـ 12 رقم', 'Locks the program with a blurred screen': 'بيقفل البرنامج', 'Save': 'احفظ', 'PIN saved. App lock is on.': 'الرقم اتحفظ والقفل شغال.', 'Use 4–12 digits.': 'لازم من 4 لـ 12 رقم.',
  'Lock after idle': 'اقفل لما أسيب الجهاز', 'Only when the program starts': 'مع بداية التشغيل بس', 'Off': 'لأ', 'Lock when minimized or hidden': 'اقفل لما الشباك يستخبى', 'Lock now': 'اقفل دلوقتي', 'Remove PIN': 'شيل الرقم', 'PIN removed.': 'الرقم اتشال.',
  'Notification sound': 'صوت الإشعار', 'Notifications': 'التنبيهات', 'No pop-ups and no taskbar flashing': 'من غير فقاعات ولا تنبيه', 'Quiet hours': 'ساعات الهدوء', 'Do not disturb every day': 'كل يوم في نفس الوقت', 'From': 'من', 'to': 'لحد', 'Also mute sounds': 'واكتم الصوت كمان', 'While do not disturb is active': 'وقت ممنوع الإزعاج', 'Hide message text in pop-ups': 'اخفي نص الرسالة في الفقاعة', 'Shows "New message" instead': 'بتبان «رسالة جديدة» بس',
  'On screen': 'على الشاشة', 'Privacy blur': 'تغبيش الشاتات', 'Blur chats and messages until you hover': 'لحد ما تقف عليها بالماوس', 'Hide profile pictures': 'اخفي الصور الشخصية', 'Hide message previews': 'اخفي نص آخر رسالة', 'In the chat list': 'في قايمة الشاتات',
  'Built-in': 'جاهزة', 'Focus mode': 'إخفاء القايمة', 'Hide the chat list': 'الشات لوحده', 'Wide chat': 'شات عريض', 'Messages use more of the width': 'الرسايل بتاخد عرض أكتر', 'Compact bubbles': 'رسايل مضغوطة', 'Tighter message padding': 'فراغات أقل', 'Squircle avatars': 'صور مربعة بحواف ناعمة', 'Rounded-square profile pictures': 'بدل الدايرة', 'Soft slide-in for messages': 'بتدخل بهدوء',
  'Your extensions': 'إضافاتك', 'Loading…': 'ثانية…', 'Style': 'شكل', 'Script': 'كود', 'No extensions found.': 'مفيش إضافات.', 'Open folder': 'افتح الفولدر', 'Reload': 'حدّث', 'Extensions reloaded.': 'الإضافات اتحدثت.', 'Custom CSS': 'كود شكل خاص',
  'Bubbles': 'الفقاعات', 'A circle with the picture of whoever writes': 'دايرة بصورة اللي بعتلك', 'Bubbles while the window is open': 'فقاعات والشباك مفتوح', 'Off = only when the window is hidden or behind': 'مقفول = بس لما الشباك يكون مستخبي',
  'Always on top': 'فوق كل الشبابيك', 'Close to tray': 'القفل يخبّيه بس', 'Keep running for notifications and bubbles': 'يفضل شغال عشان الفقاعات', 'Start with Windows': 'يفتح مع الويندوز', 'Starts hidden in the tray': 'بيفتح مستخبي', 'Start minimized': 'يفتح مستخبي', 'Show/hide hotkey': 'اختصار الإظهار والإخفاء', 'Works from any app': 'من أي برنامج', 'Zoom': 'التكبير',
  'Downloads': 'التنزيلات', 'Save files to': 'احفظ الملفات في', 'Open downloads': 'افتح التنزيلات', 'Developer tools': 'أدوات المبرمجين', 'Keyboard shortcuts': 'الاختصارات', 'Open app data folder': 'افتح فولدر البيانات',
  'The real WhatsApp Web page in a light window of its own.': 'صفحة واتساب ويب نفسها جوه شباك خفيف.',
  'Look and tools adapted from Glasschat (MIT). Settings, notes, PIN and the login stay on this PC.': 'الشكل والأدوات مأخوذين من مشروع مفتوح اسمه جلاس شات. كل بياناتك على جهازك.',
  'Command palette': 'لوحة الأوامر', 'Paste image as document': 'الصق صورة كملف', 'Snip & send screenshot': 'قص وابعت', 'Insert quick reply 1–9': 'رد سريع من 1 لـ 9', 'Chat notes': 'ملاحظات الشات', 'Open chat 1–9': 'افتح شات من 1 لـ 9', 'Bold / italic (selected text)': 'عريض / مايل', 'Strike / monospace': 'مشطوب / كود', 'Mini mode': 'شباك صغير', 'Zoom in / out / reset': 'تكبير وتصغير', 'Show / hide (global)': 'إظهار وإخفاء',
  'Send files as documents (original quality)': 'ابعت ملفات بالجودة الأصلية', 'Send photos / videos': 'ابعت صور وفيديوهات', 'Paste clipboard image as document': 'الصق الصورة المنسوخة كملف', 'Snip & send a screenshot': 'قص جزء من الشاشة وابعته', 'Private notes for this chat': 'ملاحظات الشات ده', 'Set up app lock (PIN)': 'حط رقم سري', 'Choose chat wallpaper…': 'اختار خلفية للشات', 'Open downloads folder': 'افتح التنزيلات', 'Open extensions folder': 'افتح فولدر الإضافات', 'Zoom in': 'كبّر', 'Zoom out': 'صغّر', 'Reset zoom': 'الحجم العادي', 'Reload WhatsApp': 'حدّث الصفحة', 'Clear cache and reload': 'فضّي المؤقت وحدّث', 'Quit': 'اقفل البرنامج خالص', 'Mini mode (small floating window)': 'شباك صغير فوق الكل',
  'Turn this chat into a bubble': 'خلّي الشات ده فقاعة', 'current': 'الحالي', 'Soft Arabic (default)': 'عربي ناعم (الأساسي)', 'Bold, wide': 'عريض', 'Light, tidy Arabic': 'عربي مرتب', 'Friendly, rounded': 'مدوّر', 'Native Windows 11': 'خط الويندوز', 'Crisp and neutral': 'للإنجليزي', 'Original font': 'الخط الأصلي', 'Back': 'ارجع', 'Open': 'افتح', 'Aurora': 'أورورا', 'Midnight': 'نص الليل', 'Rosé': 'وردي', 'Ocean': 'المحيط', 'Ember': 'جمر', 'Forest': 'غابة', 'Violet': 'بنفسجي', 'Graphite': 'رمادي', 'Classic': 'واتساب العادي', 'Aa Glass': 'أهلاً Aa', 'On': 'شغال', 'The fisherman': 'الصياد', 'Files': 'الملفات', 'Show': 'وريني', 'WhatsApp': 'واتساب'
};
const ARP = [
  [/^(\d+) files? attached (.+)\. Add a caption or press Enter\.$/, (m) => `اتحمّل ${m[1]} ملف. اكتب كلام معاه أو دوس Enter.`],
  [/^(\d+) files? ready — open a chat, then$/, m => `${m[1]} ملف جاهز. افتح الشات وبعدين`],
  [/^Could not attach: (.+?)\. Try again.*$/, m => 'الملف ماتحمّلش. جرّب تاني أو استخدم زرار المشبك.'],
  [/^Theme: (.+)$/, m => 'الشكل: ' + tr(m[1])], [/^Font: (.+)$/, m => 'الخط: ' + m[1]], [/^Insert: (.+)$/, m => 'رد: ' + m[1]],
  [/^Notes · (.*)$/, m => 'ملاحظات · ' + m[1]], [/^Too many tries\. Wait (\d+)s\.$/, m => `محاولات كتير. استنى ${m[1]} ثانية.`],
  [/^Saved (.+)$/, m => 'اتحفظ ' + m[1]],
  [/^(\d+) minutes without using the PC$/, m => `بعد ${m[1]} دقيقة`], [/^(.+): (On|Off)$/, m => AR[m[1]] ? tr(m[1]) + ': ' + (m[2] === 'On' ? 'شغال' : 'مقفول') : null],
  [/^Drag & drop: (.+?)( \(click to change\))?$/, m => 'لما ترمي ملف: ' + ({ 'ask each time': 'اسألني', 'always send as Document': 'دايماً ملف', 'always Document': 'دايماً ملف', 'always Photo/Video': 'دايماً صورة/فيديو', 'WhatsApp default': 'زي واتساب' }[m[1]] || m[1])]
];
function tr(s) {
  if (LANG !== 'ar' || !/[A-Za-z]/.test(s)) return s;
  if (AR[s]) return AR[s];
  for (const [re, f] of ARP) { const m = re.exec(s); if (m) { const v = f(m); if (v) return v; } }
  return s;
}
// the language is chosen in the first steps and in the settings. The three ready sections follow it while they keep their own names
const SEC_NAMES = { work: ['الشغل', 'Work'], pals: ['الصحاب', 'Friends'], home: ['العيلة', 'Family'] };
function langSet(l) {
  const groups = (S.groups || []).map(g => { const n = SEC_NAMES[g.id]; return n && n.includes(g.name) ? { ...g, name: n[l === 'ar' ? 0 : 1] } : g; }); LANG = l; S = { ...S, lang: l, groups }; return set({ lang: l, groups });
}
