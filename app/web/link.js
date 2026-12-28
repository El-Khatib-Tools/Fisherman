// Where the videos and downloads come from: folders chosen by hand, and the link with Premiere Pro and After Effects.
// Also the five small boxes that show how it all works.
Object.assign(ICONS, { fish: ['M3 12c3-5 9-6 13-3 1.500 1 2.500 2 3 3-.500 1-1.500 2-3 3-4 3-10 2-13-3z', 'M18 12l3.500-3.500v7z', 'M8 11h.01'], info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 11v5.500', 'M12 7.500h.01'], plug: ['M9 3v5', 'M15 3v5', 'M6 8h12v3a6 6 0 0 1-12 0z', 'M12 17v4'] });
let srcOpen = false, srcLink = null, expBusy = [], srcWorking = false;
const srcName = p => p.replace(/\\+$/, '').split('\\').pop() || p;
const srcKey = () => expSrc === 'down' ? 'downFolders' : 'videoFolders';
const srcLinked = () => !!(srcLink && srcLink.installed);
async function srcLook() { const l = await ipcRenderer.invoke('x:link'); if (l) { if (JSON.stringify(l) === JSON.stringify(srcLink)) return srcLink; srcLink = l; if (ui.exp.classList.contains('on') && !expItem && expSrc === 'exp') srcPaint(); if (ui.wel && ui.wel.classList.contains('on')) welLink(); } return srcLink; }

async function srcAdd(key) { const l = await ipcRenderer.invoke('x:folder-add', key); if (!l) return; S = { ...S, [key]: l }; srcAgain(); }
async function srcDrop(key, p) { const l = await ipcRenderer.invoke('x:folder-drop', key, p); if (!l) return; S = { ...S, [key]: l }; srcAgain(); }
async function srcAgain() { if (ui.wel && ui.wel.classList.contains('on')) welDraw(); if (tab === 'files' && ui.drawer.classList.contains('on')) renderTab(); if (!ui.exp.classList.contains('on') || expItem) return; srcPaint(); await expFetch(); }

// the add-on inside the two Adobe programs: what it does is said before the press, not after it
async function srcConnect(on) {
  if (srcWorking) return; srcWorking = true; srcAgain();
  const r = await ipcRenderer.invoke(on ? 'x:link-on' : 'x:link-off'); srcWorking = false; await srcLook(); srcAgain();
  if (!r || !r.ok) return toast(tr2('ماعرفتش أوصل لفولدر إضافات أدوبي. اقفل بريمير وافتر وجرّب تاني.', 'Could not reach the Adobe add-ons folder. Close Premiere and After Effects and try again.'), { error: true, ms: 8000 });
  toast(on ? tr2('اتربط. لو بريمير أو افتر مفتوحين، اقفلهم وافتحهم مرة واحدة.', 'Linked. If Premiere or After Effects is open, close it and open it once.') : tr2('الربط اتشال.', 'The link was removed.'), { icon: 'plug', ms: 9000 });
}
const APP_SAY = { ppro: ['Premiere Pro', 'Pr', '#9999ff', '#00005b'], ae: ['After Effects', 'Ae', '#cf96fd', '#1f0040'] };
const appTile = (k, cls = '') => h('i', { class: 'gx-app ' + cls, style: { '--f': APP_SAY[k][2], '--b': APP_SAY[k][3] }, 'aria-label': APP_SAY[k][0] }, h('bdi', null, APP_SAY[k][1]));

// one card for each source. Used in the panel, in the settings and in the first steps
function srcFolders(key, empty) {
  const l = S[key] || [];
  return h('div', { class: 'gx-src' }, l.length ? l.map(p => h('div', { class: 'gx-srcf', title: p }, icon('folder'), h('span', null, h('b', { dir: 'auto' }, h('bdi', null, srcName(p))), h('small', { dir: 'ltr' }, p)), h('button', { class: 'gx-btn', title: tr2('شيل الفولدر من هنا', 'Remove it from here'), 'aria-label': tr2('شيل الفولدر من هنا', 'Remove it from here'), onclick: () => srcDrop(key, p) }, icon('x')))) : h('p', { class: 'gx-note' }, empty),
    h('button', { class: 'gx-act', onclick: () => srcAdd(key) }, icon('newdir'), l.length ? tr2('ضيف فولدر كمان', 'Add another folder') : tr2('اختار فولدر', 'Choose a folder')));
}
function srcAdobe() {
  const L = srcLink; if (!L) return h('div', { class: 'gx-src' }, h('p', { class: 'gx-note' }, 'Loading…'));
  const kinds = ['ppro', 'ae'].filter(k => L.apps.some(a => a.kind === k)), note = k => L.notes.find(n => n.app === k);
  if (!kinds.length && !L.installed) return h('div', { class: 'gx-src' }, h('p', { class: 'gx-note' }, tr2('مالقتش بريمير ولا افتر على الجهاز ده. اختار فولدر الفيديوهات بنفسك.', 'Premiere Pro and After Effects were not found on this PC. Choose the videos folder yourself.')));
  const state = k => { const n = note(k); if (!L.installed) return tr2('موجود على جهازك', 'Found on this PC'); if (n && n.alive) return n.project ? [tr2('مفتوح على ', 'Open on '), h('bdi', null, n.project)] : tr2('متصل، ومفيش مشروع مفتوح', 'Linked, no project open'); return n ? tr2('مربوط، ومقفول دلوقتي', 'Linked, closed now') : tr2('مربوط، مستني تفتحه', 'Linked, waiting for you to open it'); };
  return h('div', { class: 'gx-src' }, kinds.map(k => h('div', { class: 'gx-srcf' + (L.installed && (note(k) || {}).alive ? ' live' : '') }, appTile(k), h('span', null, h('b', { dir: 'ltr' }, APP_SAY[k][0]), h('small', { dir: 'auto' }, state(k))))),
    h('p', { class: 'gx-note' }, L.installed ? tr2('البرنامج بيشوف مكان التصدير وبيستنى الملف يخلص. مش بيغيّر حاجة في مشروعك.', 'It only sees where you export and waits for the file to finish. Nothing in your project changes.') : tr2('بيركّب إضافة صغيرة جوه البرنامجين، وبيسمح لأدوبي تشغّل إضافات من غير توقيع مدفوع. تقدر تشيلها من هنا في أي وقت.', 'It puts a small add-on in both programs, and lets Adobe run add-ons that have no paid signature. You can remove it here at any time.')),
    h('button', { class: 'gx-act' + (L.installed ? '' : ' primary'), disabled: srcWorking ? 'true' : null, onclick: () => srcConnect(!L.installed) }, icon('plug'), srcWorking ? tr2('ثانية…', 'One moment…') : L.installed ? tr2('شيل الربط', 'Remove the link') : tr2('اربط', 'Link')));
}
// the panel's own head: where these files come from, and what is being exported now
function srcBar() {
  const key = srcKey(), l = S[key] || [], down = expSrc === 'down', any = l.length || (!down && srcLinked()), open = srcOpen || (!down && !any);
  const say = down ? (l.length ? l.map(srcName).join(tr2('، ', ', ')) : tr2('فولدر التنزيلات', 'Downloads folder')) : [srcLinked() ? tr2('بريمير وافتر', 'Premiere and After Effects') : '', ...l.map(srcName)].filter(Boolean).join(tr2('، ', ', '));
  return [any || down ? h('button', { class: 'gx-srcbar' + (open ? ' open' : ''), 'aria-expanded': String(open), onclick: () => { srcOpen = !srcOpen; srcPaint(); } }, icon('folder'), h('span', { dir: 'auto' }, tr2('من: ', 'From: '), h('bdi', null, say)), icon('sliders')) : h('div', { class: 'gx-srchi' }, h('b', null, tr2('منين تيجي فيديوهاتك؟', 'Where do your videos come from?')), h('small', null, tr2('اختار واحدة، أو الاتنين مع بعض', 'Choose one, or both together'))),
    open ? h('div', { class: 'gx-srcs' }, down ? null : h('section', null, h('h4', null, tr2('بريمير وافتر', 'Premiere and After Effects')), srcAdobe()), h('section', null, h('h4', null, down ? tr2('فولدرات التنزيلات', 'Downloads folders') : tr2('فولدر الفيديوهات', 'Videos folder')), srcFolders(key, down ? tr2('دلوقتي بيجيب من فولدر التنزيلات بتاع ويندوز.', 'Now it reads the Windows Downloads folder.') : tr2('أي فيديو جديد جواه، أو جوه فولدر فيه، بيظهر هنا.', 'Any new video in it, or in a folder inside it, shows here.')))) : null,
    !down && expBusy.length ? h('div', { class: 'gx-srcrun' }, h('i'), h('span', null, expBusy.length > 1 ? tr2(`${expBusy.length} تصديرات شغالة، كل واحد هيظهر أول ما يخلص`, `${expBusy.length} exports running, each shows when it is finished`) : tr2('فيه تصدير شغال، هيظهر هنا أول ما يخلص', 'An export is running, it shows here when it is finished'))) : null];
}
function srcPaint() { const b = X.body && $('.gx-srctop', X.body); if (b) setKids(b, srcBar()); }

// an export began or ended somewhere: the list is read again only then
ipcRenderer.on('x:exported', async (_e, d) => {
  const on = ui.exp && ui.exp.classList.contains('on') && expSrc === 'exp' && !expItem, seen = new Set(expList ? expList.map(v => v.id) : []); if (on) { await expFetch(); if (d.done.length) $$('.gx-exp-card', X.body).filter(c => d.done.some(x => x.id === c.dataset.id && !seen.has(x.id))).forEach((c, i) => popIn(c, i * 2)); }
  for (const x of d.done.slice(0, 2)) if (!locked && !on) toast([tr2('الفيديو خلص: ', 'Export finished: '), h('bdi', { dir: 'auto' }, x.name)], { icon: 'film', ms: 9000, action: { label: tr2('ابعته', 'Send'), run: async () => { await toggleExports(true); const v = (expList || []).find(y => y.id === x.id); if (v) pickPeople(v); } } });
});

// ------------------------------------------------------------------ how it works: five boxes, each one plays its own small scene
let howOn = false; const howClips = {};
function howScene(k) { // drawn with the same shapes and colours as the program itself, so it always looks like what is on screen
  const f = (cls, ...x) => h('div', { class: 'gx-hs ' + cls, 'aria-hidden': 'true' }, ...x), card = (c, t) => h('div', { class: 'gx-hcard ' + (c || '') }, h('i', null, icon('play')), h('b', { dir: 'ltr' }, t || ''));
  if (k === 0) return f('q-pick', h('div', { class: 'q-win' }, h('u'), ['Projects', 'Videos', 'Music'].map((n, i) => h('span', { class: i === 1 ? 'q-me' : '' }, icon('folder'), h('b', { dir: 'ltr' }, n)))), h('em', { class: 'q-cur' }), h('span', { class: 'q-ok' }, icon('check')));
  if (k === 1) return f('q-join', appTile('ppro', 'q-a'), appTile('ae', 'q-b'), h('s', { class: 'q-w1' }), h('s', { class: 'q-w2' }), h('span', { class: 'q-hub' }, icon('fish')));
  if (k === 2) return f('q-make', h('div', { class: 'q-win' }, h('u'), h('div', { class: 'q-scr' }, icon('play')), h('div', { class: 'q-bar' }, h('i'))), h('span', { class: 'q-hush' }, icon('clock')));
  if (k === 3) return f('q-land', h('div', { class: 'q-pan' }, h('u'), h('div', { class: 'q-grid' }, card('q-new', 'Ad - 3.mp4'), card('', 'Ad - 2.mp4'), card('', 'Ad - 1.mp4'))));
  return f('q-send', h('div', { class: 'q-pan' }, h('u'), card('q-fly', 'Ad - 3.mp4'), ['#e58a66', '#6d92e6', '#7fc8a9'].map((c, i) => h('p', { class: i === 1 ? 'q-me' : '' }, h('i', { style: { background: c } }), h('s')))), h('em', { class: 'q-cur' }), h('span', { class: 'q-ok' }, icon('send')));
}
const howBoxes = () => [
  [tr2('اختار الفولدر', 'Choose the folder'), tr2('اللي فيديوهاتك بتتصدّر فيه', 'The one your videos are exported to')],
  [tr2('أو اربط بريمير وافتر', 'Or link Premiere and After Effects'), tr2('دوسة واحدة، والمكان بيتعرف لوحده', 'One press, and the place is found by itself')],
  [tr2('صدّر عادي', 'Export as usual'), tr2('البرنامج شايف إن فيه تصدير شغال، وبيستنى', 'The program sees it running, and waits')],
  [tr2('لما يخلص يظهر لوحده', 'When it is done, it shows up'), tr2('مش بيظهر غير والملف كامل', 'Never before the file is whole')],
  [tr2('دوس عليه واختار الشخص', 'Press it and choose the person'), tr2('بيتبعت بالجودة الأصلية', 'It goes in its original quality')]];
function howOpen() {
  if (locked) return; howOn = true;
  setKids(ui.how, h('div', { class: 'gx-howbox', role: 'dialog', 'aria-modal': 'true', dir: LANG === 'ar' ? 'rtl' : 'ltr', 'aria-label': tr2('بيشتغل إزاي', 'How it works') }, h('header', null, h('h3', null, tr2('التصديرات بتشتغل إزاي', 'How exports work')), h('button', { class: 'gx-btn', 'aria-label': 'Close', onclick: howClose }, icon('x'))),
    h('div', { class: 'gx-hows' }, howBoxes().map(([t, s], i) => h('section', { 'data-n': String(i + 1) }, h('div', { class: 'gx-howpic' }, howScene(i)), h('b', null, h('i', null, String(i + 1)), h('span', null, t)), h('small', null, s))))));
  ui.how.classList.add('on'); play(ui.how, [{ opacity: 0 }, { opacity: 1 }], { duration: 180 }); $$('.gx-hows > section', ui.how).forEach((e, i) => play(e, [{ opacity: 0, transform: 'translateY(26px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: SPRING, delay: i * 70 })); $('.gx-btn', ui.how).focus();
}
function howClose() { if (!howOn) return; howOn = false; const off = () => { if (!howOn) { ui.how.classList.remove('on'); setKids(ui.how); } }, a = moving() && play(ui.how, [{ opacity: 1 }, { opacity: 0 }], { duration: 140 }); if (a && a.finished) a.finished.then(off, off); else off(); }
function buildLink() {
  ui.how = h('div', { id: 'gx-how', onpointerdown: e => { if (e.target === ui.how) howClose(); } }); listen(window, 'keydown', e => { if (howOn && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); howClose(); } }, true); setTimeout(srcLook, 3000); return [ui.how];
}
