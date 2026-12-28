// The library of a chat: its pictures and videos, its files and its links, side by side.
// It reads what WhatsApp already keeps on this PC, through WhatsApp's own functions; files themselves come from WhatsApp only when needed.

// WhatsApp's own parts are not touched before its list of chats is there: asked for while it still starts and connects, they load in the wrong order
let waSeen = false; const waUp = () => waSeen || (waSeen = !!document.getElementById('pane-side'));
const wa = n => { if (!waUp()) return null; try { return window.require(n); } catch { return null; } };
const waChat = () => { try { return wa('WAWebCollections').Chat.getActive(); } catch { return null; } };
let lib = null, libTab = 'media', libBtnAt = '';
const LIB_URL = /\bhttps?:\/\/[^\s<>"'«»]+/gi, LIB_PIC = /^(jpe?g|png|webp|gif|bmp|avif)$/, LIB_VID = /^(mp4|webm|m4v|mov)$/;
const libExt = n => ((/\.([a-z0-9]{1,6})$/i.exec(n || '') || [])[1] || '').toLowerCase();
const libSize = b => !b ? '' : b >= 1048576 ? (b / 1048576).toFixed(b > 1e7 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const libDay = t => { const d = new Date(t * 1000), n = new Date(), days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return days <= 0 ? tr2('النهارده', 'Today') : days === 1 ? tr2('امبارح', 'Yesterday') : d.toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() ? { year: 'numeric' } : {}) }); };
const libStamp = t => { const d = new Date(t * 1000), z = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} at ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}`; };
const libPic64 = s => typeof s === 'string' && s.length > 100 ? (s.startsWith('data:') ? s : 'data:image/jpeg;base64,' + s) : '';
const libHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

// A long chat is read in parts, the newest first: asked for all at once, nothing shows before thousands of messages are read.
// WhatsApp looks for media, links and files one by one, up to `count` of each. The next part starts at the newest place where one of them stopped, so nothing is skipped.
async function libRead(chat, had) { // had: what the part before gave
  const n = had ? 400 : 60, q = { chat: chat.id, count: n, direction: 'before' }; if (had) q.anchor = had.next;
  const r = await wa('WAWebDBMessageFindLocal').msgFindMedia(q), got = r.messages || [], ends = [], { seen, urls } = had || { seen: new Set(), urls: new Set() }, out = had || { media: [], docs: [], links: [], seen, urls, read: 0 };
  let at = 0; for (const c of [r.mediaCount, r.linkCount, r.docCount, got.length - r.mediaCount - r.linkCount - r.docCount]) { if (c >= n) ends.push(got[at + c - 1]); at += c || 0; }
  const next = ends.length ? ends.reduce((a, b) => b.t > a.t ? b : a).id : null, before = seen.size;
  const all = got.filter(m => { const k = String(m.id); if (seen.has(k) || m.isViewOnce) return false; seen.add(k); return true; }).sort((a, b) => b.t - a.t);
  for (const m of all) {
    const id = String(m.id), base = { id, m, t: m.t, size: m.size || 0, note: m.caption || '' };
    if (m.type === 'image' || m.type === 'video') out.media.push({ ...base, kind: m.type, thumb: libPic64(m.body), name: `WhatsApp ${m.type === 'image' ? 'Image' : 'Video'} ${libStamp(m.t)}.${m.type === 'image' ? ((m.mimetype || '').split('/')[1] || 'jpeg').split(';')[0] : 'mp4'}`, secs: +m.duration || 0 });
    else if (m.type === 'document') { const name = m.filename || m.caption || 'file', e = libExt(name); out.docs.push({ ...base, note: m.caption && m.caption !== m.filename ? m.caption : '', kind: 'document', name, ext: e, thumb: libPic64(m.body) }); }
    else if (m.type === 'audio') out.docs.push({ ...base, kind: 'audio', name: m.filename || `WhatsApp Audio ${libStamp(m.t)}.${/mp4|aac/.test(m.mimetype || '') ? 'm4a' : /ogg/.test(m.mimetype || '') ? 'ogg' : 'mp3'}`, ext: /mp4|aac/.test(m.mimetype || '') ? 'm4a' : 'mp3', thumb: '' });
    const text = [m.type === 'chat' ? m.body : m.caption, m.matchedText].filter(x => typeof x === 'string').join(' ');
    for (const raw of text.match(LIB_URL) || []) {
      const u = raw.replace(/[).,،؛!?\]]+$/, ''), h0 = libHost(u); if (!h0 || urls.has(u)) continue; urls.add(u);
      const mine = !m.matchedText || m.matchedText.includes(u) || u.includes(m.matchedText);
      out.links.push({ id: id + '|' + u, m, t: m.t, kind: 'link', url: u, host: h0, title: mine && m.title || '', text: mine && m.description || '', thumb: mine ? libPic64(m.thumbnail) : '', big: mine && !!m.thumbnailDirectPath });
    }
  }
  for (const k of ['media', 'docs', 'links']) out[k].sort((a, b) => b.t - a.t);
  out.read += n; out.next = next && seen.size > before && out.read < 3000 ? next : null; // null: that was all of it
  return out;
}

// ---- fetching a file from WhatsApp: three at a time, kept until the library closes
let libRun = 0; const libWait = [];
const libTurn = f => new Promise((ok, no) => { libWait.push(() => f().then(ok, no).finally(() => { libRun--; libNext(); })); libNext(); });
const libNext = () => { while (libRun < 3 && libWait.length) { libRun++; libWait.shift()(); } };
async function libBytes(it, small) {
  const m = it.m, q = { addAnnotations() { return q; }, addPoint() { return q; } };
  const b = await wa('WAWebDownloadManager').downloadManager.downloadAndMaybeDecrypt({ directPath: small ? m.thumbnailDirectPath : m.directPath, encFilehash: small ? m.thumbnailEncSha256 : m.encFilehash, filehash: small ? m.thumbnailSha256 : m.filehash, mediaKey: m.mediaKey, mediaKeyTimestamp: m.mediaKeyTimestamp, type: small ? 'thumbnail-link' : it.kind, mimetype: small ? 'image/jpeg' : m.mimetype, signal: (lib ? lib.stop : new AbortController()).signal, downloadQpl: q });
  return b instanceof Blob ? b : new Blob([b], { type: small ? 'image/jpeg' : (m.mimetype || '').split(';')[0] || 'application/octet-stream' });
}
function libURL(it, small) {
  const L = lib, k = it.id + (small ? '|s' : ''); if (L.urls.has(k)) return L.urls.get(k);
  const p = (small || it.size < 3e6 ? libTurn(() => libBytes(it, small)) : libBytes(it)).then(b => { const u = URL.createObjectURL(b); if (lib !== L) { URL.revokeObjectURL(u); throw new Error('closed'); } L.made.push(u); return u; });
  L.urls.set(k, p); p.catch(() => L.urls.delete(k)); return p;
}
async function libSave(it, how) { // how: '' = Downloads, 'open' = open it
  const u = await libURL(it); await ipcRenderer.invoke('x:lib-arm', how === 'open');
  const a = document.createElement('a'); a.href = u; a.download = it.name; a.style.display = 'none'; document.body.append(a); a.click(); a.remove(); return true;
}
const libFail = () => toast(tr2('الملف ده قديم ومش عند واتساب دلوقتي. افتح رسالته في الشات ونزّله من هناك.', 'WhatsApp does not have this file now. Open its message in the chat and download it there.'), { error: true, ms: 7000 });
async function libDo(b, f) { if (b.classList.contains('busy')) return; b.classList.add('busy'); try { await f(); } catch (e) { if (lib) { logErr('library', e); libFail(); } } finally { b.classList.remove('busy'); } }

// ---- to the message itself, in the chat
async function libGo(it) {
  const chat = lib && lib.chat; closeLib(); if (!chat) return; endRun++; lineWheel = performance.now();
  try { const c = await wa('WAWebChatMessageSearch').getSearchContext({ chat, msgKey: it.m.id }); await wa('WAWebCmd').Cmd.openChatAt({ chat, msgContext: c }); }
  catch (e) { logErr('libGo', e); toast(tr2('ماعرفتش أوصل للرسالة دي.', 'Could not reach that message.'), { error: true }); }
}

// ---- the window
function buildLibrary() { ui.lib = h('div', { id: 'gx-lib', dir: DIR(), role: 'dialog', 'aria-label': tr2('المكتبة', 'Library') }); ui.libTip = h('div', { id: 'gx-libtip', dir: DIR() }); listen(window, 'resize', libPlace); return [ui.lib, ui.libTip]; }
function libPlace() {
  libButton(); if (!lib) return; const M = $('#main'); if (!M) return closeLib();
  const m = M.getBoundingClientRect(), hd = $('#main header'), ft = $('#main footer'), top = hd ? hd.getBoundingClientRect().bottom : m.top, bot = ft && ft.offsetHeight ? ft.getBoundingClientRect().top : m.bottom;
  Object.assign(ui.lib.style, { left: m.left + 'px', width: m.width + 'px', top: top + 'px', height: bot - top + 'px' }); ui.lib.classList.toggle('narrow', m.width < 760);
}
function closeLib() {
  if (!lib) return; const L = lib; lib = null; L.stop.abort(); if (L.eye) L.eye.disconnect(); ui.lib.classList.remove('on'); libTipOff(); setKids(ui.lib); setTimeout(() => L.made.forEach(u => URL.revokeObjectURL(u)), 20000); libButton(); // a save that has just begun still needs its address
}
async function openLib() {
  if (lib) return closeLib(); if (locked) return; const chat = waChat(), title = chatTitle(); if (!title) return;
  const L = lib = { chat, title, q: '', data: null, urls: new Map(), made: [], stop: new AbortController(), eye: null, view: null };
  ui.lib.classList.add('on'); libPlace(); drawLib(); play(ui.lib, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  const slow = setTimeout(() => { if (lib === L && !L.data) $$('.gx-lnote', ui.lib).forEach(p => { p.textContent = tr2('واتساب لسه بيدوّر في الشات ده…', 'WhatsApp is still searching this chat…'); }); }, 5000), t0 = performance.now();
  try { if (!chat) throw new Error('no chat'); const d = await libRead(chat); if (performance.now() - t0 > 5000) logErr('library', new Error('slow first part: ' + Math.round(performance.now() - t0) + ' ms')); if (lib !== L) return; L.data = d; } catch (e) { logErr('libRead', e); if (lib !== L) return; L.data = { media: [], docs: [], links: [], bad: true }; } finally { clearTimeout(slow); }
  drawLib(); riseIn($$('.gx-lcol', ui.lib));
  try { while (L.data.next) { await sleep(60); if (lib !== L) return; await libRead(chat, L.data); if (lib !== L) return; libFill(); } } // the older ones, while he already looks
  catch (e) { logErr('libRead', e); if (lib === L) { L.data.next = null; libFill(); } }
}
const libHit = it => { const q = lib.q.trim().toLowerCase(); return !q || [it.kind === 'link' ? it.url : it.kind === 'document' || it.kind === 'audio' ? it.name : '', it.title, it.text, it.note, libDay(it.t)].some(x => x && String(x).toLowerCase().includes(q)); };
const libAct = (ic, label, run, cls) => h('button', { class: 'gx-lact ' + (cls || ''), title: label, 'aria-label': label, onclick: e => { e.stopPropagation(); run(e.currentTarget); } }, icon(ic));
const libActs = it => [libAct('upload', tr2('نزّله عندك', 'Save'), b => libDo(b, () => libSave(it)), 'save'), libAct('bubble', tr2('وريني الرسالة في الشات', 'Show it in the chat'), () => libGo(it), 'go')];

function drawLib() {
  const L = lib, d = L.data, cols = [['media', 'image', tr2('الميديا', 'Media')], ['docs', 'doc', tr2('الملفات', 'Documents')], ['links', 'link', tr2('اللينكات', 'Links')]];
  const search = h('input', { class: 'gx-input', value: L.q, placeholder: tr2('دوّر في الملفات واللينكات…', 'Search files and links…'), spellcheck: 'false', oninput: e => { L.q = e.target.value; libFill(); }, onkeydown: e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (L.q) { L.q = e.target.value = ''; libFill(); } else closeLib(); } } });
  setKids(ui.lib, h('div', { class: 'gx-lhead' }, h('b', null, tr2('مكتبة الشات', 'Chat library')), search,
    h('div', { class: 'gx-seg gx-ltabs' }, cols.map(([k, , l]) => h('button', { class: libTab === k ? 'on' : '', 'data-tab': k, onclick: () => { libTab = k; ui.lib.dataset.tab = k; $$('.gx-ltabs button', ui.lib).forEach(b => b.classList.toggle('on', b.dataset.tab === k)); } }, l))),
    libAct('x', tr2('اقفل', 'Close'), closeLib, 'close')),
    h('div', { class: 'gx-lcols' }, cols.map(([k, ic, l]) => h('section', { class: 'gx-lcol', 'data-col': k }, h('h3', null, icon(ic), h('span', null, l), h('em', null, '')), h('div', { class: 'gx-lbody' }, d ? null : h('p', { class: 'gx-lnote' }, tr2('بجيبهم…', 'Loading…')))))),
    h('div', { class: 'gx-lview' }));
  ui.lib.dataset.tab = libTab; if (d) libFill();
}
function libFill() {
  const L = lib, d = L.data; if (!d) return;
  if (!L.eye) L.eye = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { L.eye.unobserve(x.target); x.target.gxSee(); } }, { root: ui.lib, rootMargin: '200px' });
  const none = { media: tr2('مفيش صور ولا فيديوهات.', 'No pictures or videos.'), docs: tr2('مفيش ملفات.', 'No files.'), links: tr2('مفيش لينكات.', 'No links.') };
  for (const [k, make] of [['media', libTile], ['docs', libDoc], ['links', libLink]]) {
    const col = $(`[data-col="${k}"]`, ui.lib), list = k === 'media' && L.q.trim() ? d.media.filter(libHit) : d[k].filter(libHit), body = $('.gx-lbody', col); $('h3 em', col).textContent = list.length + (d.next ? '+' : ''); // + : older ones are still coming
    const sig = [L.q, !!d.next && !list.length, list.length > (L['more' + k] || 120), ...list.slice(0, L['more' + k] || 120).map(x => x.id)].join('\n'); if (body.gxSig === sig) continue; body.gxSig = sig; // nothing he sees has changed: left as it is
    $$('.gx-lpic', body).forEach(x => L.eye.unobserve(x));
    const kids = []; let day = '', box = null; // grouped by day, newest first
    for (const it of list.slice(0, L['more' + k] || 120)) { const n = libDay(it.t); if (n !== day) { day = n; box = h('div', { class: 'gx-lgroup' }); kids.push(h('h4', null, n), box); } box.append(make(it)); }
    if (list.length > (L['more' + k] || 120)) kids.push(h('button', { class: 'gx-act', onclick: () => { L['more' + k] = (L['more' + k] || 120) + 240; libFill(); } }, tr2('هات كمان', 'More')));
    if (!list.length) kids.push(h('p', { class: 'gx-lnote' }, d.next ? tr2('بجيبهم…', 'Loading…') : d.bad ? tr2('ماعرفتش أجيب حاجات الشات ده.', 'Could not read this chat.') : L.q ? tr2('مفيش حاجة بالكلمة دي.', 'Nothing matches.') : none[k]));
    const top = body.scrollTop; setKids(body, kids); body.scrollTop = top;
  }
}
function libPicture(box, it, small) { // the small picture at once, the clear one when it is on screen
  if (it.thumb) box.style.backgroundImage = `url("${it.thumb}")`;
  if (small ? it.big : it.kind === 'image' && it.size < 4e6) { box.gxSee = () => libURL(it, small).then(u => { box.style.backgroundImage = `url("${u}")`; box.classList.add('got'); }, () => box.classList.add('none')); lib.eye.observe(box); }
  else if (it.kind === 'video' && !it.thumb && it.size < 1.5e7) { box.gxSee = () => libURL(it).then(libFrame).then(u => { it.thumb = u; box.style.backgroundImage = `url("${u}")`; box.classList.add('got'); }, () => box.classList.add('none')); lib.eye.observe(box); }
}
const libFrame = u => new Promise((ok, no) => { // a video that came without a picture: one frame of it
  const v = document.createElement('video'), end = setTimeout(() => no(new Error('slow')), 8000); v.muted = true; v.preload = 'auto'; v.onerror = () => { clearTimeout(end); no(new Error('video')); };
  v.onloadeddata = () => { v.currentTime = Math.min(.6, (v.duration || 1) / 3); };
  v.onseeked = () => { clearTimeout(end); const k = 320 / Math.max(v.videoWidth, v.videoHeight, 1), c = document.createElement('canvas'); c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); v.removeAttribute('src'); v.load(); ok(c.toDataURL('image/jpeg', .8)); };
  v.src = u;
});
function libTile(it) {
  const pic = h('i', { class: 'gx-lpic' }), t = h('div', { class: 'gx-ltile' + (it.kind === 'video' ? ' vid' : ''), role: 'button', tabindex: '0', onclick: () => libView(it), onkeydown: e => { if (e.key === 'Enter' && e.target === t) libView(it); } }, pic, it.kind === 'video' ? h('span', { class: 'gx-lplay' }, icon('play')) : null, it.secs ? h('small', { dir: 'ltr' }, Math.floor(it.secs / 60) + ':' + String(Math.round(it.secs % 60)).padStart(2, '0')) : null, h('div', { class: 'gx-lacts' }, libActs(it)));
  libPicture(pic, it); return t;
}
function libDoc(it) {
  const inside = LIB_PIC.test(it.ext) || LIB_VID.test(it.ext) || it.kind === 'audio', open = () => inside ? libView(it) : libDo(c, () => libSave(it, 'open'));
  const c = h('div', { class: 'gx-ldoc', role: 'button', tabindex: '0', title: it.name, onclick: open, onkeydown: e => { if (e.key === 'Enter' && e.target === c) open(); } },
    h('i', { class: 'gx-lext', 'data-e': /^(pdf)$/.test(it.ext) ? 'pdf' : /^(zip|rar|7z)$/.test(it.ext) ? 'zip' : LIB_VID.test(it.ext) ? 'vid' : /^(docx?|txt|rtf)$/.test(it.ext) ? 'doc' : /^(xlsx?|csv)$/.test(it.ext) ? 'xls' : 'any' }, (it.ext || '?').slice(0, 4).toUpperCase()),
    h('div', { class: 'gx-ltext' }, h('b', { dir: 'auto' }, it.name), h('small', { dir: 'ltr' }, libSize(it.size))), h('div', { class: 'gx-lacts' }, libActs(it)));
  return c;
}
function libLink(it) {
  const pic = h('i', { class: 'gx-lpic' }, it.thumb || it.big ? null : h('b', null, (it.host[0] || '?').toUpperCase()));
  const c = h('div', { class: 'gx-llink', onmouseenter: () => libTipOn(it, c), onmouseleave: libTipOff }, pic, h('span', { class: 'gx-lhost', dir: 'ltr' }, it.host),
    h('div', { class: 'gx-ltwo' }, h('button', { class: 'gx-lcopy', onclick: async e => { const b = e.currentTarget; const ok = await libCopy(it.url); b.textContent = ok ? tr2('اتنسخ', 'Copied') : tr2('ماتنسخش', 'Failed'); setTimeout(() => { b.textContent = tr2('كوبي', 'Copy'); }, 1300); } }, tr2('كوبي', 'Copy')), h('button', { class: 'gx-lopen', onclick: () => ipcRenderer.invoke('x:lib-link', it.url) }, tr2('افتح', 'Open'))));
  libPicture(pic, it, true); return c;
}
const libCopy = t => ipcRenderer.invoke('x:copy', t); // through Windows itself: the page may only copy while it has the keyboard

// ---- pointing at a link shows what it is
let libTipT = 0;
function libTipOn(it, el) {
  clearTimeout(libTipT); libTipT = setTimeout(() => {
    if (!lib || !el.isConnected) return; const pic = h('i', { class: 'gx-lpic' }), T = ui.libTip;
    setKids(T, it.thumb || it.big ? pic : null, it.title ? h('b', { dir: 'auto' }, it.title) : null, it.text ? h('p', { dir: 'auto' }, String(it.text).slice(0, 260)) : null, h('code', { dir: 'ltr' }, it.url.slice(0, 320)), h('small', null, libDay(it.t)));
    if (it.thumb) pic.style.backgroundImage = `url("${it.thumb}")`; if (it.big) libURL(it, true).then(u => { pic.style.backgroundImage = `url("${u}")`; }, () => {});
    T.classList.add('on'); const r = el.getBoundingClientRect(), w = T.offsetWidth, hh = T.offsetHeight, left = r.left - w - 12 > 8 ? r.left - w - 12 : Math.min(innerWidth - w - 8, r.right + 12);
    Object.assign(T.style, { left: left + 'px', top: Math.max(54, Math.min(r.top - 10, innerHeight - hh - 12)) + 'px' });
  }, 180);
}
function libTipOff() { clearTimeout(libTipT); ui.libTip.classList.remove('on'); }

// ---- one picture or video, big, inside the library
function libView(it) {
  const L = lib, V = $('.gx-lview', ui.lib), list = [...L.data.media, ...L.data.docs.filter(x => LIB_PIC.test(x.ext) || LIB_VID.test(x.ext) || x.kind === 'audio')], from = L.data.media.includes(it) ? L.data.media : list.filter(x => !L.data.media.includes(x)), at = from.indexOf(it); L.view = it;
  const stage = h('div', { class: 'gx-lstage', onclick: e => { if (e.target === e.currentTarget) libViewOff(); } }, h('p', { class: 'gx-lnote' }, tr2('بجيبه من واتساب…', 'Getting it…') + (it.size > 2e7 ? ' ' + libSize(it.size) : '')));
  const step = d => { const n = from[from.indexOf(it) + d]; if (n) libView(n); }; L.step = step;
  setKids(V, h('div', { class: 'gx-lvbar' }, h('b', { dir: 'auto' }, it.kind === 'document' ? it.name : libDay(it.t)), h('small', { dir: 'ltr' }, libSize(it.size)), h('span', { style: { flex: '1' } }), libActs(it), libAct('x', tr2('ارجع للمكتبة', 'Back to the library'), libViewOff, 'close')), stage,
    at > 0 ? libAct('back', tr2('الأحدث', 'Newer'), () => step(-1), 'side newer') : null, at < from.length - 1 ? libAct('back', tr2('الأقدم', 'Older'), () => step(1), 'side older') : null);
  V.classList.add('on');
  libURL(it).then(u => {
    if (lib !== L || L.view !== it) return; const vid = it.kind === 'video' || LIB_VID.test(it.ext || ''), aud = it.kind === 'audio';
    setKids(stage, vid ? h('video', { src: u, controls: 'true', autoplay: 'true' }) : aud ? h('audio', { src: u, controls: 'true', autoplay: 'true' }) : h('img', { src: u, alt: '' }), it.note ? h('p', { class: 'gx-lcap', dir: 'auto' }, it.note.slice(0, 400)) : null);
  }, () => { if (lib === L && L.view === it) setKids(stage, h('p', { class: 'gx-lnote' }, tr2('الملف ده قديم ومش عند واتساب دلوقتي. افتح رسالته في الشات ونزّله من هناك.', 'WhatsApp does not have this file now.'))); });
}
function libViewOff() { if (!lib) return; lib.view = null; lib.step = null; const V = $('.gx-lview', ui.lib); V.classList.remove('on'); setKids(V); }
listen(window, 'keydown', e => {
  if (!lib || ui.drawer.classList.contains('on') || ui.palette.classList.contains('on')) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (lib.view) libViewOff(); else closeLib(); }
  else if (lib.view && lib.step && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !/^(INPUT|VIDEO|AUDIO)$/.test(e.target.tagName)) { e.preventDefault(); lib.step(e.key === 'ArrowLeft' ? 1 : -1); }
}, true);

// ---- the button beside the name. It follows the name, and comes back when WhatsApp draws the header again
const headMid = head => !!head && !/gx-pop|gx-mini/.test(document.documentElement.className) && head.offsetWidth >= 520; // as in plus.css
// the icons stand right beside the picture and the name: plus.css places them from the width of the two, measured here before the frame is painted
let headBox = null; const headEye = new ResizeObserver(() => { if (headBox && headBox.offsetWidth && headMid(headBox.closest('header'))) document.documentElement.style.setProperty('--gx-headw', headBox.offsetWidth + 'px'); });
function libButton() {
  if (lib && chatTitle() !== lib.title) closeLib();
  const box = $('#main [data-testid="conversation-info-header"]'), name = $('#main [data-testid="conversation-info-header-chat-title"]'); if (!box || !name) return;
  const head = box.closest('header'), mid = headMid(head); let b = $('.gx-libbtn', head); if (!b) { b = h('button', { class: 'gx-libbtn', title: tr2('المكتبة: ميديا وملفات ولينكات', 'Library: media, files and links'), onclick: e => { e.preventDefault(); e.stopPropagation(); openLib(); } }, icon('image'), h('span', null, tr2('المكتبة', 'Library'))); for (const t of ['pointerdown', 'mousedown', 'mouseup']) listen(b, t, e => e.stopPropagation()); } const home = mid ? head : box; if (b.parentElement !== home) home.append(b);
  if (headBox !== box) { headBox = box; headEye.disconnect(); headEye.observe(box); }
  if (mid) { b.classList.toggle('on', !!lib); b.classList.remove('small'); b.style.visibility = ''; return; } // the last icon on the right: plus.css places it
  const r = document.createRange(); r.selectNodeContents(name); const a = box.getBoundingClientRect(), n = r.getBoundingClientRect(), seen = Math.min(n.right, name.getBoundingClientRect().right), side = $$('#main header button, #main header [role="button"]').filter(x => x !== b && !x.contains(b) && x.getBoundingClientRect().width < 260 && x.getBoundingClientRect().left > seen && x.offsetWidth).map(x => x.getBoundingClientRect().left), room = (side.length ? Math.min(...side) : a.right) - seen;
  b.classList.toggle('small', room < 150); b.classList.toggle('on', !!lib); b.style.left = Math.round(seen - a.left + 14) + 'px'; b.style.top = Math.round(n.top - a.top + n.height / 2) + 'px'; b.style.visibility = room < 50 ? 'hidden' : '';
}
