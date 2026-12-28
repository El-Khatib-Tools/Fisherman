// Our own parts: exports + people, bubbles (who wrote), and the chat inside a bubble.
let popOn = false, popName = '';

// ------------------------------------------------------------------ reading the chat list
const cells = () => $$('#side [data-testid="cell-frame-container"], #pane-side [role="row"] [data-testid="cell-frame-container"]').filter((c, i, a) => a.indexOf(c) === i);
const cellName = c => { const t = c.querySelector('[data-testid="cell-frame-title"] span[title]') || c.querySelector('span[title]'); return t ? (t.getAttribute('title') || '').trim() : ''; };
const cellText = c => { const t = c.querySelector('[data-testid="cell-frame-secondary"]'); if (!t) return ''; const p = t.querySelector('span[title], .p') || t.firstElementChild || t; return (p.getAttribute && p.getAttribute('title') || p.textContent || '').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').trim(); };
const cellMuted = c => !!c.querySelector('[data-icon*="mute"], [data-testid*="mute"]') || $$('svg title', c).some(t => /mute/i.test(t.textContent));
function cellUnread(c) {
  const b = c.querySelector('[data-testid="icon-unread-count"]') || $$('span[aria-label]', c).find(x => /unread|غير مقرو/i.test(x.getAttribute('aria-label'))) || c.querySelector('.badge');
  if (!b) return 0;
  const n = parseInt((b.textContent || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''), 10);
  return n || 1;
}
const picCache = new Map(); // picture address -> data
async function picData(src) {
  if (!src) return '';
  if (src.startsWith('data:')) return src;
  if (picCache.has(src)) return picCache.get(src);
  let out = '';
  try {
    const b = await (await fetch(src)).blob();
    out = await new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = j; f.readAsDataURL(b); });
  } catch { if (/^https:\/\/[\w.-]+\.whatsapp\.net\//.test(src)) out = await ipcRenderer.invoke('x:pic', src); }
  if (picCache.size > 200) picCache.delete(picCache.keys().next().value);
  picCache.set(src, out || '');
  return out || '';
}
const cellPic = c => { const i = c.querySelector('img'); return i && i.src && !/emoji/i.test(i.className + i.src) ? i.src : ''; };

// ------------------------------------------------------------------ who wrote (feeds the bubbles)
const seen = new Map(); // name -> unread count last time
const noPic = new Set();
let watching = null, scanTimer = 0, firstScan = true;
function scanUnread() {
  scanTimer = 0; queueGroups();
  if (locked && !S.bubbles) return;
  for (const c of cells()) {
    const name = cellName(c); if (!name) continue;
    const n = cellUnread(c), was = seen.get(name) || 0;
    if (noPic.has(name) && cellPic(c)) { noPic.delete(name); picData(cellPic(c)).then(d => { if (d) ipcRenderer.invoke('x:bubble-pic', { name, pic: d }); else noPic.add(name); }); }
    if (n === was) continue;
    seen.set(name, n);
    if (firstScan) continue;
    if (n > was) { if (!cellMuted(c)) liveMsg(name, cellText(c)); if (!cellMuted(c)) announce(name, cellText(c), n, cellPic(c)); }
    else if (n === 0) ipcRenderer.invoke('x:read', name);
  }
  if (cells().length) firstScan = false;
}
function queueScan() { if (!scanTimer) scanTimer = setTimeout(scanUnread, 250); }
// chats he silenced: nothing outside the program (no circle, no flashing, not in the count); inside they look as always
const quietNames = () => Array.isArray(S.quiet) ? S.quiet : [], isQuiet = n => quietNames().includes(n);
function setQuiet(name, on) {
  const quiet = quietNames().filter(n => n !== name); if (on) { quiet.push(name); ipcRenderer.invoke('x:bubble-off', name); }
  S = { ...S, quiet }; drawGroups(true); set({ quiet });
  toast(on ? tr2(`«${name}» اتسكّت: مش هيظهرلك برّه لما يبعت.`, `“${name}” is silenced: nothing shows outside.`) : tr2(`«${name}» رجع يظهرلك برّه لما يبعت.`, `“${name}” shows outside again.`), { icon: on ? 'belloff' : 'bell' });
}
ipcRenderer.on('x:count', async (_e, n) => { await sleep(200); const m = kinds(true); let q = 0; for (const x of quietNames()) { const k = m.get(x); if (k && k.n && !k.old && !k.mute) q++; } ipcRenderer.invoke('x:count', Math.max(0, n - q)); });
async function announce(name, text, count, src) {
  if (!S.bubbles || dndOn || isQuiet(name)) return;
  if (popOn && name === popName) return;
  const hide = S.hideNotifText || locked;
  const pic = await picData(src); if (!pic) { if (src) picCache.delete(src); noPic.add(name); }
  bubbled.add(name); ipcRenderer.invoke('x:bubble', { name, text: hide ? tr2('رسالة جديدة', 'New message') : text.slice(0, 160), count, pic, hide: !!locked });
}
const tr2 = (ar, en) => LANG === 'ar' ? ar : en;
// WhatsApp's own notification: covers chats that are scrolled out of the list
const lastNotif = new Map();
ipcRenderer.on('x:notif', (_e, d) => {
  if (!d.title || !d.body) return;
  setTimeout(async () => {
    const c = cells().find(x => cellName(x) === d.title);
    if (c) { queueScan(); return; }
    if (lastNotif.get(d.title) === d.body) return; lastNotif.set(d.title, d.body);
    liveMsg(d.title, d.body); announce(d.title, d.body, 1, d.icon);
  }, 600);
});

// ------------------------------------------------------------------ files the shell hands over
async function toFiles(objects) { const out = []; for (const o of objects || []) if (o && o.getFile) out.push(await o.getFile()); return out; }
let afterUnlock = null; // what came in while the lock was on
async function gotFiles(objects, p) {
  if (locked) { afterUnlock = () => gotFiles(objects, p); return; }
  const files = await toFiles(objects);
  if (!files.length) return;
  if (p.pick) return pickPeople({ files, title: files.length > 1 ? `${files.length} ${tr2('ملفات', 'files')}` : files[0].name, pic: p.pic || '' });
  offerFiles(files, p.kind);
}

// ------------------------------------------------------------------ exports panel
const X = {};
let expItem = null, expKind = 'document', expQuery = '', expFound = null, expSearchTimer = 0, sending = null;
function buildExtra() {
  X.title = h('span'); X.body = h('div', { class: 'gx-exp-body' });
  X.back = h('button', { class: 'gx-btn', 'aria-label': 'Back', onclick: () => { expItem = null; renderExports(); } }, icon('back'));
  ui.exp = h('div', { id: 'gx-exp', class: 'gx-panel' }, h('header', null, X.back, X.title, X.info = h('button', { class: 'gx-btn', 'aria-label': tr2('بيشتغل إزاي', 'How it works'), title: tr2('بيشتغل إزاي', 'How it works'), onclick: () => howOpen() }, icon('info')), h('button', { class: 'gx-btn', 'aria-label': 'Close', onclick: () => toggleExports(false) }, icon('x'))), X.body);
  X.count = h('div', { class: 'gx-cd-num' }); X.what = h('div', { class: 'gx-cd-txt' });
  ui.cd = h('div', { id: 'gx-cd', class: 'gx-panel' }, X.count, X.what, h('button', { class: 'gx-act', onclick: () => { if (sending) sending.stop = true; } }, tr2('الغي', 'Cancel')));
  ui.popmsg = h('div', { id: 'gx-popmsg' });
  ui.popwho = h('bdi');
  ui.popbar = h('div', { id: 'gx-popbar' }, h('i'), h('b', { class: 'gx-popwho' }, ui.popwho),
    h('button', { class: 'gx-btn', 'aria-label': 'Open', 'data-tip': tr2('افتحه في الشباك الكبير', 'Open in the big window'), onclick: () => ipcRenderer.invoke('x:pop-big') }, icon('open')),
    h('button', { class: 'gx-btn', 'aria-label': 'Close', onclick: () => ipcRenderer.invoke('x:pop-close') }, icon('x')));
  return [ui.exp, ui.cd, ui.popbar, ui.popmsg];
}
// "Studio - الفيلم - 4.mp4": every piece keeps its place
const fname = n => h('bdi', { dir: 'ltr' }, String(n).split(' - ').flatMap((x, i) => i ? [' - ', h('bdi', null, x)] : [h('bdi', null, x)]));
const ago = t => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000)), ar = LANG === 'ar';
  if (m < 1) return ar ? 'دلوقتي' : 'now';
  if (m < 60) return ar ? `من ${m} دقيقة` : m + ' min';
  if (m < 1440) return ar ? `من ${Math.round(m / 60)} ساعة` : Math.round(m / 60) + ' h';
  return ar ? `من ${Math.round(m / 1440)} يوم` : Math.round(m / 1440) + ' d';
};
let expList = null;
let expTo = ''; // the chat a pressed video goes straight to (from the plus); empty = he is asked
let expSrc = 'exp', expLook = 0; // the same panel shows the exports and the downloads
const downNow = async () => { if (expSrc === 'down') return ipcRenderer.invoke('x:downs'); const r = await ipcRenderer.invoke('x:exports'); expBusy = r && r.busy || []; return r && r.list; };
async function expFetch() { // read again, and drawn only when something is different: what was scrolled to stays
  const src = expSrc, l = await downNow() || []; if (src !== expSrc || expItem || !ui.exp.classList.contains('on')) return; srcPaint(); const k = a => a.map(v => v.id + v.size).join(); if (expList && k(l) === k(expList)) return;
  if (expList) for (const v of l) { const o = expList.find(x => x.id === v.id && x.size === v.size); if (o) v.thumb = o.thumb; } expList = l; const at = X.body.scrollTop; renderExports(); X.body.scrollTop = at;
}
async function toggleExports(force, to, src = 'exp') {
  if (force === undefined && ui.exp.classList.contains('on') && expSrc !== src) force = true; if (force !== false) expSrc = src;
  if (!ui.exp) return;
  const on = force === undefined ? !ui.exp.classList.contains('on') : force;
  if (on && locked) return;
  expTo = on && to || ''; ui.exp.classList.toggle('on', on);
  if (!on) { expItem = null; return; }
  ui.drawer.classList.remove('on'); ui.scrim.classList.remove('on'); togglePanel(null);
  expItem = null; expList = null; srcOpen = false; renderExports();
  srcLook(); await expFetch(); riseIn($$('.gx-exp-card', X.body), 28); clearInterval(expLook);
  if (expSrc === 'exp') expLook = setInterval(() => { if (!ui.exp.classList.contains('on') || expSrc !== 'exp') return clearInterval(expLook); if (srcOpen && !expItem && !document.hidden) srcLook(); }, 3000); // shows Premiere / After Effects as soon as one is opened
  if (expSrc === 'down') expLook = setInterval(() => { if (!ui.exp.classList.contains('on') || expSrc !== 'down') return clearInterval(expLook); if (!expItem && !document.hidden) expFetch(); }, 2500); // a file that lands while the panel is open
}
function pickPeople(item) {
  if (locked) return;
  expTo = ''; ui.exp.classList.add('on'); expItem = item; expQuery = ''; expFound = null; expCat = 'all';
  expKind = item.files && !item.files.every(isMedia) ? 'document' : (S.exportKind || 'document');
  renderExports();
  const q = X.body.querySelector('input'); if (q) q.focus(); riseIn($$('.gx-pface, .gx-person', X.body).slice(0, 24));
}
function expTitle() { if (expTo) setKids(X.title, expSrc === 'down' ? tr2('دوس على الملف، يتبعت لـ ', 'Press a file to send it to ') : tr2('دوس على الفيديو، يتبعت لـ ', 'Press a video to send it to '), h('bdi', null, expTo)); else X.title.textContent = expItem ? tr2('هتبعته لمين؟', 'Who gets it?') : expSrc === 'down' ? tr2('آخر التنزيلات', 'Newest downloads') : tr2('آخر التصديرات', 'Newest exports'); }
function renderExports() {
  X.back.style.display = expItem && !expItem.files ? '' : 'none'; X.info.style.display = expItem || expSrc === 'down' ? 'none' : '';
  expTitle();
  if (!expItem) {
    if (!expList) return setKids(X.body, h('p', { class: 'gx-note' }, 'Loading…'));
    const top = h('div', { class: 'gx-srctop' }, srcBar()); if (!expList.length) return setKids(X.body, top, expSrc === 'down' ? h('p', { class: 'gx-note' }, tr2('مفيش حاجة نزلت لسه.', 'Nothing downloaded yet.')) : (S.videoFolders || []).length || srcLinked() ? h('p', { class: 'gx-note' }, tr2('لسه مفيش فيديوهات هنا. أول ما تصدّر فيديو هيظهر لوحده.', 'No videos here yet. The next one you export shows by itself.')) : null);
    const how = (k, l) => h('button', { class: (S.exportKind || 'document') === k ? 'on' : '', onclick: () => { S = { ...S, exportKind: k }; set({ exportKind: k }); renderExports(); } }, l);
    return setKids(X.body, top, expTo ? h('div', { class: 'gx-seg' }, how('document', tr2('ملف بالجودة الأصلية', 'Original file')), how('media', tr2('فيديو عادي', 'Normal video'))) : null, h('div', { class: 'gx-exp-grid' }, expList.map(v => {
      const ext = extOf(v.name).slice(1).toLowerCase(), film = /^(mp4|mov|m4v|webm|mkv|avi)$/.test(ext), pic = h('div', { class: 'gx-exp-pic' + (film ? '' : ' ext') }, film ? icon('play') : ext.toUpperCase().slice(0, 5) || '?');
      if (v.thumb) { pic.style.backgroundImage = `url("${v.thumb}")`; if (!film) pic.textContent = ''; }
      else ipcRenderer.invoke('x:thumb', v.id).then(d => { if (d) { v.thumb = d; pic.style.backgroundImage = `url("${d}")`; if (!film) pic.textContent = ''; } });
      return h('button', { class: 'gx-exp-card', 'data-id': v.id, onclick: () => expTo ? sendHere(v) : pickPeople(v) }, pic, expSrc === 'down' && Date.now() - v.t < 20 * 60000 ? h('em', { class: 'gx-new' }, tr2('جديد', 'New')) : null, h('b', null, fname(v.name)), h('small', null, fname(v.project)), h('small', null, h('bdi', null, `${ago(v.t)} · `), h('bdi', { dir: 'ltr' }, fmtSize(v.size))));
    })));
  }
  const kind = (k, l) => h('button', { class: expKind === k ? 'on' : '', onclick: () => { expKind = k; set({ exportKind: k }); renderExports(); } }, l);
  const input = h('input', { class: 'gx-input', value: expQuery, placeholder: tr2('دوّر على اسم…', 'Search a name…'), oninput: e => { expQuery = e.target.value; expFound = null; drawPeople(); clearTimeout(expSearchTimer); if (expQuery.trim().length > 1) expSearchTimer = setTimeout(deepSearch, 500); } });
  X.people = h('div', { class: 'gx-people' });
  setKids(X.body, h('div', { class: 'gx-exp-sel' }, h('div', { class: 'gx-exp-mini', style: expItem.thumb || expItem.pic ? { backgroundImage: `url("${expItem.thumb || expItem.pic}")` } : null }), h('b', null, fname(expItem.name || expItem.title))),
    h('div', { class: 'gx-seg' }, kind('document', tr2('ملف بالجودة الأصلية', 'Original file')), kind('media', tr2('فيديو عادي', 'Normal video'))), input, X.people);
  drawPeople();
}
// who he sends videos and files to: counted from what he sends here, and from the files he sent that pass on the screen. Names and counts only, on this PC.
const SENT_KEY = 'gxSent'; let sentSeen = {}, sentTimer = 0; try { sentSeen = JSON.parse(localStorage.getItem(SENT_KEY) || '{}'); } catch { sentSeen = {}; }
function sawSent(name, id) {
  if (!name || !id) return; const l = sentSeen[name] = sentSeen[name] || [], k = id.slice(-10); if (l.includes(k)) return;
  l.push(k); if (l.length > 40) l.shift(); clearTimeout(sentTimer); sentTimer = setTimeout(() => { try { localStorage.setItem(SENT_KEY, JSON.stringify(sentSeen)); } catch {} }, 1200);
}
const usualScore = n => ((S.sendCount || {})[n] || 0) * 3 + (sentSeen[n] || []).length;
const known = new Map();
let expCat = 'all';
function peopleNow() {
  for (const c of cells()) { const n = cellName(c); if (n) known.set(n, cellPic(c) || known.get(n) || ''); }
  known2.forEach((p, n) => { if (!known.get(n)) known.set(n, p.src || ''); });
  (expFound || []).forEach(x => known.set(x.name, x.src || known.get(x.name) || ''));
  const P = n => ({ name: n, src: known.get(n) || '' }), q = expQuery.trim().toLowerCase();
  if (q) return [{ rows: [...known.keys()].filter(n => n.toLowerCase().includes(q)).slice(0, 60).map(P) }];
  const groups = groupsOf(), inG = new Set(groups.flatMap(g => g.people)), out = [];
  if (expCat === 'all') {
    const usual = [...new Set([...Object.keys(S.sendCount || {}), ...Object.keys(sentSeen), ...(S.sendRecent || [])])].filter(usualScore).sort((a, b) => usualScore(b) - usualScore(a)).slice(0, 8);
    const newest = listNow().map(x => x.name).filter((n, i, a) => a.indexOf(n) === i && !usual.includes(n)).slice(0, usual.length > 4 ? 4 : 8);
    out.push({ title: tr2('بتبعتلهم دايمًا', 'You often send to'), faces: usual.map(P) }, { title: tr2('آخر شاتات', 'Newest chats'), faces: newest.map(P) });
  }
  for (const g of groups) if (expCat === g.id || (expCat === 'all' && g.people.length)) out.push({ title: g.name, rows: g.people.map(P), empty: tr2('لسه مفيش حد هنا. ضيف ناس للخانة دي من الشاشة الرئيسية.', 'Nobody here yet.') });
  if (expCat === 'all' || expCat === REST) out.push({ title: groupTitle({ id: REST }), rows: [...known.keys()].filter(n => !inG.has(n)).slice(0, 80).map(P) });
  return out.filter(s => (s.faces || s.rows).length || s.empty);
}
function drawPeople() {
  if (!X.people) return;
  const go = p => () => sendTo(p.name, expItem, expKind), q = expQuery.trim(), secs = peopleNow(), any = secs.some(s => (s.faces || s.rows).length || s.empty);
  const chip = (id, l) => h('button', { class: 'gx-chip' + (expCat === id ? ' on' : ''), onclick: () => { expCat = id; drawPeople(); X.body.scrollTop = 0; riseIn($$('.gx-person, .gx-pface', X.people)); } }, l);
  setKids(X.people, q ? null : h('div', { class: 'gx-chips' }, chip('all', tr2('الكل', 'All')), groupsOf().map(g => chip(g.id, g.name)), chip(REST, groupTitle({ id: REST }))),
    secs.map(s => h('section', null, s.title ? h('h4', null, s.title) : null,
      s.faces ? h('div', { class: 'gx-pfaces' }, s.faces.map(p => h('button', { class: 'gx-pface', title: p.name, onclick: go(p) }, faceEl(p.name, p.src, 58), h('span', { dir: 'auto' }, h('bdi', null, p.name)))))
        : s.rows.length ? s.rows.map(p => h('button', { class: 'gx-person', onclick: go(p) }, faceEl(p.name, p.src, 42), h('span', { dir: 'auto' }, h('bdi', null, p.name)), icon('send'))) : h('p', { class: 'gx-note' }, s.empty))),
    any ? null : h('p', { class: 'gx-note' }, expFound ? tr2('مفيش حد بالاسم ده.', 'Nobody by that name.') : tr2('بدوّر…', 'Searching…')));
}
const searchBox = () => $('#side [contenteditable="true"]') || $('#side input[type="text"], #side input[role="textbox"]');
async function typeSearch(text) {
  const b = searchBox(); if (!b) return false;
  b.focus();
  if (b.tagName === 'INPUT') {
    b.select(); document.execCommand(text ? 'insertText' : 'delete', false, text);
    if (b.value !== text) { // the page did not take it (window hidden or not focused): set it the way React listens for
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(b, text);
      b.dispatchEvent(new Event('input', { bubbles: true }));
    }
  } else { document.execCommand('selectAll'); document.execCommand(text ? 'insertText' : 'delete', false, text); }
  if (!text) { // leave the search view, so the full chat list is back
    await sleep(120);
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true }));
    b.blur();
  }
  return true;
}
let searchBusy = false;
async function deepSearch() {
  if (searchBusy || sending) return; searchBusy = true;
  const q = expQuery.trim(), inp = X.body.querySelector('input'), at = inp ? inp.selectionStart : 0;
  try {
    if (await typeSearch(q)) { if (inp) { inp.focus(); inp.setSelectionRange(at, at); } await sleep(1100); }
    const f = cells().map(c => ({ name: cellName(c), src: cellPic(c) })).filter(x => x.name.toLowerCase().includes(q.toLowerCase()));
    const live = document.activeElement === inp; await typeSearch('');
    if (live && inp) inp.focus();
    if (q === expQuery.trim()) { expFound = f; drawPeople(); }
  } finally { searchBusy = false; if (expQuery.trim() !== q && expQuery.trim().length > 1) deepSearch(); }
}
// more than one chat with this exact name (different pictures) = never guess
function twins(name) { const p = cells().filter(c => cellName(c) === name).map(c => cellPic(c)); return new Set(p).size > 1; }

// straight to the open chat: only if it is still the one named on the panel
function sendHere(v) {
  const to = expTo; if (chatTitle() === to && chatOpen()) return sendTo(to, v, S.exportKind || 'document', true);
  toast(tr2('الشات اتغيّر. افتح التصديرات تاني من الزائد.', 'The chat changed. Open the exports again from the plus.'), { error: true }); toggleExports(false);
}
async function sendTo(name, item, kind, here) {
  if (sending) return;
  const job = sending = { stop: false };
  try {
    toggleExportsOff(); if (!here) {
    await typeSearch(name); await sleep(1000);
    const dup = twins(name); await typeSearch('');
    if (dup) { toast(tr2(`فيه أكتر من شات اسمه «${name}». افتح الصح بنفسك وارمي الملف فيه.`, `More than one chat is called “${name}”. Open the right one yourself.`), { error: true, ms: 9000 }); return; }
    if (!(await openChatByName(name))) { toast(tr2(`ماعرفتش أفتح شات «${name}».`, `Could not open “${name}”.`), { error: true, ms: 7000 }); return; }
    }
    const files = item.files || await new Promise(r => { fileWait = r; ipcRenderer.invoke('x:file', item.id).then(ok => { if (!ok) r(null); }); });
    if (!files || !files.length) { toast(tr2('الفيديو مش موجود في مكانه.', 'The video is gone.'), { error: true }); return; }
    ui.cd.classList.add('on'); { const q = clearSpot(ui.cd.offsetWidth, ui.cd.offsetHeight, ui.cd, true); if (q) Object.assign(ui.cd.style, { left: q.l + 'px', top: q.t + 'px', bottom: 'auto', transform: 'none' }); }
    const label = files.length > 1 ? `${files.length} ${tr2('ملفات', 'files')}` : files[0].name;
    setKids(X.what, h('b', { dir: 'auto' }, h('bdi', null, name)), h('small', null, fname(label)));
    for (let i = 4; i > 0; i--) { X.count.textContent = i; popIn(X.count, 0, { duration: 380 }); for (let k = 0; k < 10; k++) { await sleep(100); if (job.stop) { ui.cd.classList.remove('on'); toast(tr2('اتلغى، مفيش حاجة اتبعتت.', 'Cancelled, nothing was sent.')); return; } } }
    ui.cd.classList.remove('on');
    const right = () => chatTitle() === name && !job.stop;
    if (!right()) { toast(tr2('الشات اتغيّر، فمابعتش.', 'The chat changed, so nothing was sent.'), { error: true }); return; }
    if (popOn) document.documentElement.classList.add('gx-sendrun');
    const ok = await sendFiles(files, kind, right);
    if (ok) {
      set({ sendRecent: [name, ...(S.sendRecent || []).filter(n => n !== name)].slice(0, 8), sendCount: { ...(S.sendCount || {}), [name]: ((S.sendCount || {})[name] || 0) + 1 } });
      toast(tr2(`اتبعت لـ «${name}». سيب البرنامج مفتوح لحد ما الرفع يخلص.`, `Sent to “${name}”. Keep the program open until the upload ends.`), { icon: 'send', ms: 7000 });
    } else toast(tr2('الملف ماتأكدش إنه اتبعت. بص على الشات.', 'Sending was not confirmed. Check the chat.'), { error: true, ms: 8000 });
  } catch (e) { logErr('sendTo', e); toast(tr2('حصلت مشكلة، بص على الشات.', 'Something went wrong. Check the chat.'), { error: true }); }
  finally { sending = null; document.documentElement.classList.remove('gx-sendrun'); ui.cd.classList.remove('on'); }
}
function toggleExportsOff() { ui.exp.classList.remove('on'); }
let fileWait = null;
ipcRenderer.on('x:file-here', async e => { const r = fileWait; fileWait = null; if (r) r(await toFiles(e.objects)); });
ipcRenderer.on('x:exports-open', () => { if (locked) afterUnlock = () => toggleExports(true); else toggleExports(true); });
ipcRenderer.on('gx:lock', (_e, on) => { if (!on && afterUnlock) { const f = afterUnlock; afterUnlock = null; setTimeout(f, 200); } });
// the open chat becomes a circle on the screen
async function bubbleThis() {
  const name = chatTitle();
  if (!name || !chatOpen()) return toast('Open a chat first.', { error: true });
  const i = $('#main header img'), c = cells().find(x => cellName(x) === name);
  ipcRenderer.invoke('x:bubble-this', { name, pic: await picData(i && i.src || c && cellPic(c) || '') });
}

// ------------------------------------------------------------------ the chat inside a bubble
let popRun = 0;
const drawn = () => new Promise(r => { const t = setTimeout(r, 1200); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });
function popSay(state) { // '' = the chat is there; otherwise the chat stays covered, so nobody writes to the wrong person
  document.documentElement.classList.toggle('gx-pop-wait', !!state);
  if (!state) return;
  setKids(ui.popmsg, h('b', { dir: 'auto' }, h('bdi', null, popName)), h('span', null, state === 'fail' ? tr2('ماعرفتش أفتح الشات ده.', 'Could not open this chat.') : tr2('بفتح الشات…', 'Opening…')),
    state === 'fail' ? h('div', null, h('button', { class: 'gx-act', onclick: () => popLoad() }, tr2('جرّب تاني', 'Try again')), h('button', { class: 'gx-act', onclick: () => ipcRenderer.invoke('x:pop-big') }, tr2('الشباك الكبير', 'Big window'))) : null);
}
async function popLoad() {
  const run = ++popRun, name = popName; popSay('wait');
  let ok = await openChatByName(name);
  if (run !== popRun || !popOn) return; // another bubble was clicked meanwhile
  if (!ok) { await sleep(500); ok = await openChatByName(name); if (run !== popRun || !popOn) return; }
  popSay(ok && chatTitle() === name ? '' : 'fail'); if (ok) { chatIn(); watchMain(); endTitle = chatTitle(); chatEnd(); queueMat(); }
  if (ok) { const b = composeBox(); if (b) b.focus(); }
}
setInterval(() => { if (popOn && !locked && !document.documentElement.classList.contains('gx-pop-wait') && !chatOpen()) popSay('fail'); }, 700);
ipcRenderer.on('x:pop', async (_e, p) => {
  const root = document.documentElement;
  popOn = p.on; popName = p.on ? p.name : ''; popRun++; ui.popwho.textContent = popName;
  $$('.gx-toast').forEach(t => t.remove()); trayClose();
  root.classList.toggle('gx-pop', popOn);
  if (popOn) {
    popSay('wait'); toggleExportsOff(); toggleDrawer(false); togglePanel(null);
    drawn().then(() => sleep(180)).then(() => ipcRenderer.invoke('x:pop-ready')); // the old picture stays on the glass a moment longer
  } else root.classList.remove('gx-pop-wait');
  applyTheme(); queueTag();
  if (!popOn) drawn().then(() => { if (!popOn) ipcRenderer.invoke('x:pop-ready'); });
  if (popOn && !locked) popLoad();
});
ipcRenderer.on('gx:lock', (_e, on) => { if (!on && popOn) popLoad(); });


function bootExtra() {
  let n = 0;
  const hook = () => {
    const side = document.getElementById('pane-side');
    if (side && side !== watching) { watching = side; new MutationObserver(queueScan).observe(side, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label'] }); queueScan(); }
    else if (side && !(++n % 6)) queueScan();
  };
  hook(); setInterval(hook, 2000);
  const soon = setInterval(() => { if (document.getElementById('pane-side')) { clearInterval(soon); if (!watching) hook(); window.__gxList = Math.round(performance.now()); } }, 100); // the list has just come: the sections do not wait for the slow look
}
ipcRenderer.on('x:css', (_e, css) => putCSS('user', css));
