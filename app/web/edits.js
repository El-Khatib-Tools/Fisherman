// The clients' edits. He marks messages (text or voice), says which video they are about, and they become steps on the wheel at the right:
// the wheel turns under the mouse, the one in the middle is open, its steps stand on the arc. Pressing a client swaps the two: clients on the wheel, their videos on top. The videos are added by hand, and a voice message is kept inside its edit.
Object.assign(ICONS, { edits: ['M10 6h10', 'M10 12h10', 'M10 18h10', 'M3.500 6l1.200 1.200L7 4.800', 'M3.500 12l1.200 1.200L7 10.800', 'M3.500 18l1.200 1.200L7 16.800'], pen: ['M4 20h4L19 9l-4-4L4 16z', 'M13.500 6.500l4 4'], film: ['M4 5h16v14H4z', 'M8 5v14', 'M16 5v14', 'M4 9.500h4', 'M4 14.500h4', 'M16 9.500h4', 'M16 14.500h4'], vplay: ['M8 5.500l11 6.500-11 6.500z'], vstop: ['M7 6h3.500v12H7z', 'M13.500 6H17v12h-3.500z'], filmplus: ['M4 5h16v14H4z', 'M12 9v6', 'M9 12h6'], swap: ['M7 4L3 8l4 4', 'M3 8h14', 'M17 12l4 4-4 4', 'M21 16H7'] });

let ed = { v: 1, videos: [], items: [], people: {}, logos: {} }, edReady = false, edCan = false, edTimer = 0;
let edUI = null; // while the wheel is open: { mode: 'v'|'c', sel, pos, to, spos, sto, ... }
let edPick = null; // while he marks messages: { chat, cid, group, marks: Map, moving }
const edId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const edVid = id => ed.videos.find(v => v.id === id), edOf = f => ed.items.filter(f), edOpen = l => l.filter(x => !x.done).length;
const edSave = () => { if (!edCan) return; clearTimeout(edTimer); edTimer = setTimeout(async () => { if (!(await ipcRenderer.invoke('x:ed-save', JSON.stringify(ed)))) toast(tr2('ماعرفتش أحفظ التعديلات.', 'Could not save the edits.'), { error: true }); }, 200); edCount(); };
const edCount = () => { const n = edOpen(ed.items), b = ui.tEdits && $('.gx-edn', ui.tEdits); if (b && b.textContent !== String(n || '')) { b.textContent = n || ''; if (n) popIn(b); } };

async function edLoad() {
  if (edReady || !accOk) return; edReady = true;
  try { const s = await ipcRenderer.invoke('x:ed-load'); if (s === null) throw new Error('edits file'); if (s) { const d = JSON.parse(s); ed = { v: 1, videos: d.videos || [], items: d.items || [], people: d.people || {}, logos: d.logos || {} }; } edCan = true; }
  catch (e) { logErr('edLoad', e); toast(tr2('ماعرفتش أفتح ملف التعديلات، ومش هكتب فوقه.', 'Could not open the edits file, so nothing is written over it.'), { error: true, ms: 9000 }); }
  edCount(); edScan(); edAgainDraw(); if (!edCan) return; for (const it of ed.items) if (it.st === 'hear') it.st = 'wait'; setTimeout(edVoiceNext, 15000); setTimeout(() => ipcRenderer.invoke('x:ed-sweep', ed.items.filter(x => x.voice).map(x => x.id)), 20000);
}

// ---- words: the time said in them, and a list written in one message
const edNum = s => s.replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776);
function edAt(text) {
  const s = edNum(text), z = (m, x) => (+m + Math.floor(x / 60)) + ':' + String(x % 60).padStart(2, '0'); let m = /(?:^|[^\d:])(\d{1,2}):([0-5]\d)(?![\d:])/.exec(s);
  if (m && !/(الساع[ةه]|at)\s*$/i.test(s.slice(0, m.index + 1)) && !/^\s*(am|pm|ص|م)(?![\p{L}])/iu.test(s.slice(m.index + m[0].length))) return z(m[1], +m[2]);
  if ((m = /(?:الدقيق[ةه]|دقيق[ةه])\s*(\d{1,2})(?:\s*و\s*(?:ال)?(?:ثاني[ةه]\s*)?(\d{1,2}))?/.exec(s))) return z(m[1], +(m[2] || 0));
  if ((m = /(?:الثاني[ةه]|ثاني[ةه]|second)\s*(?:رقم\s*)?(\d{1,3})(?!\d)/i.exec(s))) return z(0, +m[1]);
  return /(الفيديو كله|كل الفيديو|طول الفيديو|whole video)/i.test(s) ? 'all' : '';
}
const edClean = t => t.replace(/^\s*(?:[-–•*▪●]|\(?[\d٠-٩]{1,2}\s*[-.)،]\s)\s*/, '').replace(/\s+/g, ' ').replace(/[.،,…\s]+$/, '').trim();
function edWords(t) { // one edit: { text, at }. A time at its beginning goes to the chip alone
  const at = edAt(t); let s = edClean(t); if (at && at !== 'all') s = edClean(s.replace(/^[\d٠-٩]{1,2}:[\d٠-٩]{2}\s*[:\-–،,]?\s*/, '')) || s; return { text: s, at };
}
const edSplit = t => { const l = t.split(/\n+/).map(edClean).filter(Boolean); return l.length > 1 ? t.split(/\n+/).filter(x => edClean(x)).map(edWords) : [edWords(t)]; };

// ---- pictures: small ones, kept with the list
const edB64 = s => { const [a, b] = s.split(','), t = atob(b), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return new Blob([u], { type: (/data:([^;]+)/.exec(a) || [])[1] || 'image/jpeg' }); };
const edSmall = async (s, n) => { if (!s) return ''; try { const b = await createImageBitmap(edB64(s)), k = Math.max(n / b.width, n / b.height), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, (n - b.width * k) / 2, (n - b.height * k) / 2, b.width * k, b.height * k); return c.toDataURL('image/jpeg', .85); } catch { return ''; } };
const edTint = s => { let k = 0; for (const ch of s) k = (k * 31 + ch.codePointAt(0)) >>> 0; return TINTS[k % TINTS.length]; };
let edCo = ''; // the company he chose to see ('' = all), in small letters
const edCoKey = c => (c || '').trim().toLowerCase(), edCoOf = v => edCoKey(v && v.client), edMine = v => !edCo || edCoOf(v) === edCo;
function edLogoEl(c) { const s = ed.logos[edCoKey(c)], e = h('i', { class: 'gx-edpic logo', style: { '--c': edTint(edCoKey(c)) } }, s ? null : h('b', { style: { fontSize: `${Math.min(34, 150 / Math.max(3, c.length))}cqw` } }, h('bdi', null, c))); if (s) e.style.backgroundImage = `url("${s}")`; return e; }
function edPicOf(v) { // its own picture, or the logo of its company (the company's letters when no logo was chosen)
  if (!v.pic && (v.client || '').trim()) return edLogoEl(v.client);
  const e = h('i', { class: 'gx-edpic', style: { '--c': edTint(v.name) } }, v.pic ? null : icon('film')); if (v.pic) e.style.backgroundImage = `url("${v.pic}")`; return e;
}
const edSrc = n => (known2.get(n) || {}).src || '';
function edFace(n, size) { const e = faceEl(n, edSrc(n), size), p = ed.people[n]; if (p && p.pic && !faces[n]) { e.textContent = ''; e.style.backgroundImage = `url("${p.pic}")`; e.classList.add('pic'); } return e; }
const edAgainDraw = () => { if (edUI && !$('textarea', ui.ed)) edDraw(true); };

// ---- a video added by hand, or changed: its name, its company, a picture and the company's logo
let edNewOn = null;
function edNewClose() { if (!edNewOn) return; const f = edNewOn; edNewOn = null; const a = moving() && play(ui.edNew, [{ opacity: 1 }, { opacity: 0 }], { duration: 130 }), off = () => { if (!edNewOn) ui.edNew.classList.remove('on'); }; if (a && a.finished) a.finished.then(off, off); else off(); return f; }
function edNewOpen(v, then) { // v: the video to change; then(v): what to do with the new one (record the marked messages in it)
  const N = edNewOn = { v, then, name: v ? v.name : '', client: v ? v.client || '' : edCo ? (ed.videos.find(x => edCoOf(x) === edCo) || {}).client || '' : '', pic: v ? v.pic || '' : '', logo: null }; edNewDraw(); ui.edNew.classList.add('on');
  play(ui.edNew, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); play(ui.edNew.firstChild, [{ transform: 'translateY(22px) scale(.96)' }, { transform: 'none' }], { duration: 380, easing: SPRING }); const i = $('input', ui.edNew); if (i) { i.focus(); i.select(); } return N;
}
async function edPickPic(size) { const r = await ipcRenderer.invoke('x:pick-pic'); if (!r) return ''; if (r.error) { toast(tr2('الصورة كبيرة قوي، اختار أصغر من 25 ميجا.', 'That picture is over 25 MB.'), { error: true }); return ''; } const s = await edSmall(r.pic, size); if (!s) toast(tr2('ماعرفتش أفتح الصورة دي.', 'Could not open that picture.'), { error: true }); return s; }
function edNewDraw() {
  const N = edNewOn; if (!N) return; const logo = () => N.logo !== null ? N.logo : ed.logos[edCoKey(N.client)] || '', all = [...new Map(ed.videos.filter(x => (x.client || '').trim()).map(x => [edCoOf(x), x.client.trim()])).values()];
  const shot = (cls, src, ic, label, set, del) => h('div', { class: 'gx-ednpic ' + cls }, h('button', { title: label, 'aria-label': label, style: src ? { backgroundImage: `url("${src}")` } : null, onclick: async () => { const s = await edPickPic(cls === 'logo' ? 200 : 240); if (s && edNewOn === N) { set(s); edNewDraw(); } } }, src ? null : icon(ic)), h('small', null, label), src ? h('button', { class: 'gx-btn del', title: tr2('شيل الصورة', 'Remove'), 'aria-label': tr2('شيل الصورة', 'Remove'), onclick: () => { del(); edNewDraw(); } }, icon('x')) : null);
  const save = () => { const n = N.name.replace(/\s+/g, ' ').trim(); if (!n) { const i = $('input', ui.edNew); if (i) { i.focus(); play(i, [{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 220 }); } return; }
    const co = N.client.replace(/\s+/g, ' ').trim(); if (co && N.logo !== null) { if (N.logo) ed.logos[edCoKey(co)] = N.logo; else delete ed.logos[edCoKey(co)]; }
    let v = N.v; if (v) Object.assign(v, { name: n, client: co, pic: N.pic }); else { v = { id: edId(), name: n, client: co, pic: N.pic, t: Date.now() }; ed.videos.push(v); }
    const then = N.then; edNewClose(); edSave(); if (edUI) { edSee(v.id); edUI.mode = 'v'; edUI.sel = v.id; edDraw(); edStepsIn(); } if (then) then(v); };
  const keys = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); edNewClose(); } if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } };
  const letters = () => { const b = $('.gx-ednlogo', ui.edNew); if (b) setKids(b, logo() || !N.client.trim() ? null : edLogoEl(N.client.trim())); };
  setKids(ui.edNew, h('div', { class: 'gx-ednbox', dir: LANG === 'ar' ? 'rtl' : 'ltr', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr2('فيديو', 'Video') },
    h('h3', null, icon('film'), h('span', null, N.v ? tr2('عدّل الفيديو', 'Change the video') : tr2('فيديو جديد', 'New video')), h('button', { class: 'gx-btn', 'aria-label': 'Close', onclick: edNewClose }, icon('x'))),
    h('label', null, h('span', null, tr2('اسم الفيديو', 'Name of the video')), h('input', { class: 'gx-input', dir: 'auto', value: N.name, spellcheck: 'false', placeholder: tr2('مثلاً: إعلان الافتتاح', 'For example: Opening ad'), oninput: e => { N.name = e.target.value; }, onkeydown: keys })),
    h('label', null, h('span', null, tr2('الشركة أو العميل', 'Company or client')), h('input', { class: 'gx-input', dir: 'auto', value: N.client, spellcheck: 'false', placeholder: tr2('لو سبته فاضي عادي', 'Can stay empty'), oninput: e => { N.client = e.target.value; letters(); }, onkeydown: keys, onchange: edNewDraw })),
    all.length ? h('div', { class: 'gx-chips' }, all.slice(0, 12).map(c => h('button', { class: 'gx-chip' + (edCoKey(c) === edCoKey(N.client) ? ' on' : ''), dir: 'auto', onclick: () => { N.client = c; N.logo = null; edNewDraw(); } }, h('bdi', null, c)))) : null,
    h('div', { class: 'gx-ednpics' }, shot('pic', N.pic, 'image', tr2('صورة للفيديو', 'Picture of the video'), s => { N.pic = s; }, () => { N.pic = ''; }), shot('logo', logo(), 'image', tr2('لوجو الشركة', 'Company logo'), s => { N.logo = s; }, () => { N.logo = ''; }), h('div', { class: 'gx-ednlogo' })),
    h('p', { class: 'gx-note' }, tr2('من غير صورة ولا لوجو، اسم الشركة بيتكتب جوه الدايرة.', 'With no picture and no logo, the letters of the company stand in the circle.')),
    h('button', { class: 'gx-act primary', onclick: save }, icon('check'), tr2('احفظ', 'Save')))); letters();
}

// ------------------------------------------------------------------ the wheel
function buildEdits() {
  ui.edTop = h('div', { class: 'gx-edtop' }); ui.edHead = h('div', { class: 'gx-edhead' }); ui.edFoot = h('div', { class: 'gx-edfoot' }); ui.edCo = h('div', { class: 'gx-edco', role: 'group', 'aria-label': tr2('الشركات', 'Companies') });
  ui.edRing = h('i', { class: 'gx-edring' }); ui.edBow = h('i', { class: 'gx-edbow' }); ui.edLink = h('i', { class: 'gx-edlink' }); ui.edArc = h('div', { class: 'gx-edarc' }); ui.edWheel = h('div', { class: 'gx-edwheel' }); ui.edNone = h('div', { class: 'gx-ednone' }); ui.edTip = h('b', { class: 'gx-edtip', dir: 'auto' });
  ui.ed = h('aside', { id: 'gx-ed', dir: DIR(), 'aria-label': tr2('التعديلات', 'Edits') }, ui.edRing, ui.edBow, ui.edLink, ui.edArc, ui.edWheel, ui.edTip, ui.edNone, ui.edTop, ui.edHead, ui.edFoot, ui.edCo);
  ui.edCard = h('div', { id: 'gx-edcard', class: 'gx-panel', dir: DIR() }); ui.edNew = h('div', { id: 'gx-ednew', onpointerdown: e => { if (e.target === ui.edNew) edNewClose(); } }); ui.edFan = h('div', { id: 'gx-edfan', role: 'dialog', 'aria-label': tr2('في أنهي فيديو؟', 'In which video?') });
  ui.edPeek = h('button', { class: 'gx-edpeek', title: tr2('التعديلات', 'Edits'), 'aria-label': tr2('التعديلات', 'Edits'), tabindex: '-1', onclick: () => { edPeek(false); toggleEdits(true); } }, icon('edits'), h('b', { class: 'gx-edn' }));
  listen(ui.ed, 'wheel', edRoll, { passive: false }); listen(ui.ed, 'keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); toggleEdits(false); } });
  new ResizeObserver(() => { if (edUI) edPlace(); edFanAt(); }).observe(document.documentElement); setTimeout(edLoad, 1200); return [ui.edPeek, ui.ed, ui.edCard, ui.edFan, ui.edNew];
}
// a faint piece of the wheel at the right edge: it fades in when the mouse comes near the middle of that edge, and a press opens the edits
let edPeekT = 0;
function edPeek(on) { clearTimeout(edPeekT); edPeekT = 0; if (ui.edPeek.classList.contains('on') === on) return; if (on) { const n = edOpen(ed.items); $('b', ui.edPeek).textContent = n || ''; } ui.edPeek.classList.toggle('on', on); }
listen(window, 'pointermove', e => {
  if (!ui.edPeek) return; const on = ui.edPeek.classList.contains('on'), c = innerWidth - e.clientX > 170 ? null : edCol(), r = c && c.offsetWidth ? c.getBoundingClientRect() : { right: innerWidth, top: 42, bottom: innerHeight }, mid = (r.top + r.bottom) / 2, root = document.documentElement.classList;
  const near = !!c || innerWidth - e.clientX <= 170, ok = near && !e.buttons && !edUI && !edPick && !lib && !locked && edBig() && !root.contains('gx-view') && r.right - e.clientX < (on ? 130 : 95) && Math.abs(e.clientY - mid) < (on ? 170 : 130) && (on || e.target === ui.edPeek || !e.target.closest || !e.target.closest('#gx-root, [role="dialog"], [role="menu"]'));
  if (!ok) { if (on || edPeekT) edPeek(false); return; }
  if (on || edPeekT) return; Object.assign(ui.edPeek.style, { left: r.right - 18 - 84 + 'px', top: mid - 42 + 'px' }); edPeekT = setTimeout(() => edPeek(true), 90); // passing over the edge shows nothing
}, { passive: true, capture: true });
listen(document, 'pointerleave', e => { if (ui.edPeek && e.target === document.documentElement) edPeek(false); }, true); // on the document: this runs before the page has any element
 listen(window, 'blur', () => ui.edPeek && edPeek(false));
const edCol = () => $('.gx-maincol'), edBig = () => !popOn && !document.documentElement.classList.contains('gx-mini');
const edEye = new ResizeObserver(() => { if (edUI) edPlace(); });
function toggleEdits(on = !edUI) {
  if (on === !!edUI) return; const root = document.documentElement, main = $('#main');
  edFanOff(); if (!on) {
    const was = main && main.getBoundingClientRect(); edUI = null; edEye.disconnect(); ui.tEdits.classList.remove('on'); root.classList.remove('gx-edon'); edVoiceStop(); edNewClose(); edSlide(main, was);
    const a = play(ui.ed, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(120px)', opacity: 0 }], { duration: 240, fill: 'both' }), end = () => { if (!edUI) ui.ed.classList.remove('on'); if (a) a.cancel(); }; if (a) a.finished.then(end, () => {}); else end(); return;
  }
  if (locked || !edBig()) return; edLoad(); if (lib) closeLib();
  const list = edList('v'); edUI = { mode: 'v', sel: (list.find(v => edOpen(edOf(x => x.v === v.id))) || list[0] || {}).id || '', pos: 0, to: 0, spos: 0, sto: 0, acc: 0, sacc: 0, raf: 0 };
  const was = main && main.getBoundingClientRect(); ui.ed.getAnimations().forEach(a => a.cancel()); ui.ed.classList.add('on'); ui.tEdits.classList.add('on'); if (edCol()) edEye.observe(edCol()); edPlace(); edDraw(); edSlide(main, was); // the chat gives it room and slides along
  play(ui.ed, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); edEnter();
}
function edSlide(main, was) { if (!main || !was) return; const now = main.getBoundingClientRect(), dx = was.left + was.width / 2 - now.left - now.width / 2; if (Math.abs(dx) > 2) play(main, [{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 340, easing: EASE, fill: 'none' }); }
function edEnter() { // the wheel rolls in from the edge, the steps follow it
  if (!moving()) return; play(ui.edRing, [{ transform: 'scale(.72)' }, { transform: 'none' }], { duration: 520, easing: EASE }); $$('.gx-edv', ui.edWheel).forEach((e, i) => play(e.firstChild, [{ transform: 'rotate(-50deg) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: SPRING, delay: 60 + i * 45 })); edStepsIn();
}
const edStepsIn = () => $$('.gx-edi', ui.edArc).forEach((e, i) => play(e.firstChild, [{ opacity: 0, transform: 'translateX(46px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE, delay: Math.min(i, 9) * 28 }));

// where everything stands. The drawing was made for a side of 780 x 918 and keeps its shape in any window
function edPlace() {
  const c = edCol(), r = c && c.offsetWidth ? c.getBoundingClientRect() : { left: 0, right: innerWidth, top: 42, bottom: innerHeight, width: innerWidth }; if (!edBig()) return toggleEdits(false);
  const full = r.width < 1080, w = full ? Math.round(r.width) : Math.round(Math.max(560, Math.min(780, r.width * .478))), H = r.bottom - r.top, root = document.documentElement;
  root.style.setProperty('--gx-edw', w + 'px'); root.classList.toggle('gx-edon', !full); ui.ed.classList.toggle('over', full);
  Object.assign(ui.ed.style, { left: r.right - w + 'px', top: r.top + 'px', width: w + 'px', height: H + 'px' });
  const k = Math.min(H / 940, w / 780, 1.1), g = edUI.g = { w, H, k, cx: w + 90 * k, cy: H * .52, r: 300 * k, R: 485 * k };
  ui.ed.style.setProperty('--k', k); for (const [e, d] of [[ui.edRing, 365], [ui.edBow, 485]]) Object.assign(e.style, { left: g.cx - d * k + 'px', top: g.cy - d * k + 'px', width: 2 * d * k + 'px', height: 2 * d * k + 'px' });
  Object.assign(ui.edLink.style, { left: g.cx - g.R + 'px', width: g.R - g.r - 60 * k + 'px', top: g.cy + 'px' }); edTurn();
}

// what is on the wheel, on top and on the arc
function edCoDraw() { // the companies that have videos here; choosing one leaves its videos and the people who asked for something in them
  const all = edAll(), seen = new Map(); for (const v of all) { const k = edCoOf(v); if (k) seen.set(k, [...(seen.get(k) || [v.client.trim()]), v.id]); } if (edCo && !seen.has(edCo)) edCo = '';
  const one = (k, pic, name, ids) => { const n = edOpen(edOf(x => ids.includes(x.v))); return h('button', { class: 'gx-edcb' + (edCo === k ? ' on' : ''), 'data-k': k, title: name, 'aria-label': name, 'aria-pressed': String(edCo === k), onclick: () => edCompany(k) }, h('span', { class: 'gx-edcp' }, pic), h('span', { class: 'gx-edcn', dir: 'auto' }, name), n ? h('b', { class: 'gx-edb' }, String(n)) : null); };
  setKids(ui.edCo, !seen.size ? null : [one('', h('i', { class: 'gx-edpic all' }, icon('list')), tr2('الكل', 'All'), all.map(v => v.id)), ...[...seen].map(([k, [name, ...ids]]) => one(k, edLogoEl(name), name, ids))]);
}
function edCompany(k) { const U = edUI; if (!U || edCo === k && U.mode === 'v') return; edCo = k; U.mode = 'v'; const l = edList('v'); U.sel = (l.find(v => edOpen(edOf(x => x.v === v.id))) || l[0] || {}).id || ''; U.spos = U.sto = 0; edDraw(); edFirst(); edTurn(); [...ui.edWheel.children].filter(e => !e.hidden).forEach((e, i) => play(e.firstChild, [{ transform: 'rotate(-40deg) scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: SPRING, delay: i * 45 })); edStepsIn(); }
const edSee = id => { if (!edMine(edVid(id))) edCo = ''; }; // going to a video of another company shows all again
const edAll = () => { const was = edCo; edCo = ''; try { return edList('v'); } finally { edCo = was; } };
function edList(mode) {
  if (mode === 'v') { const last = v => Math.max(v.t || 0, ...edOf(x => x.v === v.id).map(x => x.t || 0)); return ed.videos.filter(edMine).map(v => [v, edOf(x => x.v === v.id), last(v)]).map(([v, l, t]) => [v, l.length > 0 && !edOpen(l), t]).sort((a, b) => a[1] - b[1] || b[2] - a[2]).map(x => x[0]); } // the finished ones go to the end
  const seen = new Map(); for (const x of ed.items) { if (edCo && !edMine(edVid(x.v))) continue; const o = seen.get(x.who) || { id: x.who, name: x.who, n: 0, t: 0 }; if (!x.done) o.n++; o.t = Math.max(o.t, x.t || 0); seen.set(x.who, o); } return [...seen.values()].sort((a, b) => !a.n - !b.n || b.t - a.t);
}
function edRows() { // the arc: the steps of the video, or everything the client asked for with each video before its own
  const U = edUI; if (U.mode === 'v') return edOf(x => x.v === U.sel).map(it => ({ k: it.id, it }));
  const out = []; for (const v of edList('v')) { const l = edOf(x => x.v === v.id && x.who === U.sel); if (l.length) out.push({ k: 'v' + v.id, v, l }, ...l.map(it => ({ k: it.id, it }))); } return out;
}
const edBadge = (l, cls = '') => { if (!l.length) return h('b', { class: 'gx-edb nil' }); const n = edOpen(l); return h('b', { class: 'gx-edb ' + cls + (n ? '' : ' ok') }, n ? (n > 99 ? '99+' : String(n)) : icon('check')); };
function edDraw(keep) {
  const U = edUI; if (!U) return; edCoDraw(); const list = U.list = edList(U.mode); if (!list.some(x => x.id === U.sel)) { U.sel = (list[Math.min(Math.round(U.to), list.length - 1)] || {}).id || ''; U.spos = U.sto = 0; }
  const at = Math.max(0, list.findIndex(x => x.id === U.sel)); if (!keep) U.pos = at; U.to = at; ui.ed.classList.toggle('none', !list.length); ui.ed.dataset.mode = U.mode;
  setKids(ui.edWheel, list.map((x, i) => {
    const mine = U.mode === 'v' ? edOf(y => y.v === x.id) : edBy(x.id);
    return h('button', { class: 'gx-edv', 'data-id': x.id, 'aria-label': x.name, onclick: () => edSelect(i), onmouseenter: () => edTipOn(i), onmouseleave: () => ui.edTip.classList.remove('on') }, h('span', { class: 'gx-edvin' }, U.mode === 'v' ? edPicOf(x) : edFace(x.id, 120)), edBadge(mine), h('span', { class: 'gx-edvn', dir: 'auto' }, h('bdi', null, x.name)));
  }));
  const top = edList(U.mode === 'v' ? 'c' : 'v').filter(x => U.mode === 'v' || ed.items.some(y => y.v === x.id && y.who === U.sel));
  setKids(ui.edTop, top.map(x => { const l = U.mode === 'v' ? edBy(x.id) : edOf(y => y.v === x.id && y.who === U.sel), here = U.mode === 'c' || l.some(y => y.v === U.sel);
    return h('button', { class: 'gx-edp' + (here ? ' here' : ''), 'data-id': x.id, title: x.name, onclick: () => edSwap(x.id) }, h('span', { class: 'gx-edpin' }, U.mode === 'v' ? edFace(x.id, 54) : edPicOf(x)), edBadge(l), h('span', { class: 'gx-edname', dir: 'auto' }, h('bdi', null, x.name))); }));
  setKids(ui.edNone, list.length ? null : [icon('edits'), h('b', null, tr2('لسه مفيش فيديوهات', 'No videos yet')), h('p', null, tr2('ضيف أول فيديو، وبعدها علّم رسايل العميل اللي فيها تعديلات عليه', 'Add the first video, then mark the client’s messages that ask for changes in it')), h('button', { class: 'gx-act primary', onclick: () => edNewOpen() }, icon('filmplus'), tr2('ضيف فيديو', 'Add a video'))]);
  ui.edTop.classList.remove('more'); edDrawArc(); edTurn(); edFit();
}
const edBy = who => edOf(y => y.who === who && (!edCo || edMine(edVid(y.v)))); // what a client asked for, in the chosen company
const edFit = () => ui.edTop.classList.toggle('more', ui.edTop.scrollWidth > ui.edTop.clientWidth + 2); // cut only when it has to scroll: pictures fly in and out of it
function edDrawArc() {
  const U = edUI, all = edRows(), its = all.filter(x => x.it), done = its.filter(x => x.it.done).length, sel = U.mode === 'v' ? edVid(U.sel) : U.sel && { name: U.sel }; U.rows = all; U.sto = Math.max(0, Math.min(U.sto, all.length - 6)); if (all.length <= 6) U.sto = 0;
  setKids(ui.edArc, all.map(edRow)); ui.ed.classList.toggle('bare', !!sel && !all.length); if (U.list.length) setKids(ui.edNone, all.length ? null : [h('b', null, tr2('مفيش تعديلات على الفيديو ده', 'No edits on this video')), h('p', null, tr2('دوس «علّم رسايل» واختار كلام العميل', 'Press “Mark messages” and pick what the client said'))]);
  setKids(ui.edHead, h('button', { class: 'gx-btn', title: tr2('اقفل', 'Close'), 'aria-label': tr2('اقفل', 'Close'), onclick: () => toggleEdits(false) }, icon('x')), sel ? h('div', null, h('b', { dir: 'auto', title: sel.name }, h('bdi', null, sel.name)), h('small', null, !its.length ? '' : done === its.length ? tr2('خلص كله', 'All done') : tr2(`خلص ${done} من ${its.length}`, `${done} of ${its.length} done`))) : null);
  const act = (ic, l, f, cls = '') => h('button', { class: 'gx-btn ' + cls, title: l, 'aria-label': l, onclick: f }, icon(ic));
  setKids(ui.edFoot, h('button', { class: 'gx-edmark' + (edPick ? ' on' : ''), role: 'switch', 'aria-checked': String(!!edPick), onclick: () => edPick ? edStop() : edMark() }, h('i', { class: 'gx-edsw' }), h('span', null, tr2('علّم رسايل', 'Mark messages'))), act('filmplus', tr2('ضيف فيديو', 'Add a video'), () => edNewOpen()), !sel ? null : U.mode === 'v' ? [act('pen', tr2('عدّل الاسم والصورة', 'Change the name and picture'), () => edNewOpen(edVid(U.sel))), act('trash', tr2('امسح الفيديو ده وتعديلاته', 'Delete this video and its edits'), edDropVideo)] : act('swap', tr2('رجّع الفيديوهات على العجلة', 'Videos back on the wheel'), () => { const v = $('.gx-edp', ui.edTop); if (v) edSwap(v.dataset.id); }));
}
function edRow(x) {
  if (x.v) return h('div', { class: 'gx-edi video', 'data-id': x.k }, h('div', { class: 'gx-edin' }, h('button', { class: 'gx-ednode', title: x.v.name, onclick: () => edSwap(x.v.id) }, edPicOf(x.v)), h('div', { class: 'gx-edtx' }, h('b', { dir: 'auto' }, h('bdi', null, x.v.name)), h('small', null, edOpen(x.l) ? tr2(`فاضل ${edOpen(x.l)}`, `${edOpen(x.l)} left`) : tr2('خلص كله', 'All done')))));
  const it = x.it, busy = it.st === 'wait' || it.st === 'hear', act = (ic, l, f) => h('button', { title: l, 'aria-label': l, onclick: e => { e.stopPropagation(); f(e.currentTarget); } }, icon(ic));
  const say = it.st === 'fail' ? tr2('الفويس ده ماعرفتش أجيبه، دوس تجرّب تاني', 'Could not fetch this voice message, press to try again') : it.voice && !it.text ? tr2('رسالة صوتية', 'Voice message') : it.text;
  return h('div', { class: 'gx-edi' + (it.done ? ' done' : '') + (busy ? ' busy' : '') + (it.st === 'fail' ? ' fail' : ''), 'data-id': it.id }, h('div', { class: 'gx-edin' },
    h('button', { class: 'gx-ednode', role: 'checkbox', 'aria-checked': String(!!it.done), 'aria-label': tr2('خلص', 'Done'), onclick: () => edTick(it) }, icon('check')),
    h('div', { class: 'gx-edtx' }, it.voice && it.st !== 'fail' ? edVoiceEl(it) : null, h('p', { dir: 'auto', title: tr2('دوس تروح لرسالته', 'Press to go to its message'), onclick: () => it.st === 'fail' ? edAgain(it) : edGo(it) }, say),
      h('div', { class: 'gx-edmeta' }, edFace(it.who, 22), it.at ? h('span', { class: 'gx-edat', dir: 'ltr' }, it.at === 'all' ? tr2('كله', 'All') : it.at) : null,
        h('span', { class: 'gx-edacts' }, act('pen', it.voice && !it.text ? tr2('اكتب جنبه ملاحظة', 'Write a note beside it') : tr2('عدّل الكلام', 'Edit the words'), () => edWrite(it)), act('film', tr2('انقلها لفيديو تاني', 'Move to another video'), () => edMove(it)), act('trash', tr2('امسحها', 'Delete'), () => edDrop(it)))))));
}
const edSpread = d => { const a = Math.abs(d); return Math.sign(d) * (a <= 1 ? a * 36 : 36 + (a - 1) * 26) * Math.PI / 180; };
function edTurn() { // places only: called on every frame while something turns
  const U = edUI; if (!U || !U.g) return; const g = U.g, vs = ui.edWheel.children, st = ui.edArc.children, n = st.length;
  for (let i = 0; i < vs.length; i++) { const d = i - U.pos, a = Math.abs(d), e = vs[i], off = a > 4.2; if (e.hidden !== off) e.hidden = off; if (off) continue; const t = edSpread(d), s = (a < 1 ? 124 - 44 * a : 80) * g.k; e.style.translate = `${g.cx - g.r * Math.cos(t)}px ${g.cy + g.r * Math.sin(t)}px`; e.style.setProperty('--s', s / 124); e.style.setProperty('--o', s * .354 + 'px'); e.classList.toggle('sel', i === Math.round(U.to)); e.style.zIndex = String(9 - Math.round(a)); }
  for (let i = 0; i < n; i++) { const deg = (n <= 6 ? i - (n - 1) / 2 : i - U.spos - 2.5) * 17.2, a = Math.abs(deg), e = st[i], off = a > 60; if (e.hidden !== off) e.hidden = off; if (off) continue; const t = deg * Math.PI / 180, x = g.cx - g.R * Math.cos(t); e.style.translate = `${x}px ${g.cy + g.R * Math.sin(t)}px`; e.style.setProperty('--w', Math.min(330, x - 62) + 'px'); const o = Math.max(0, Math.min(1, (52 - a) / 7)); e.style.opacity = o; e.style.pointerEvents = o < .4 ? 'none' : ''; }
  ui.ed.classList.toggle('up', n > 6 && U.spos > .3); ui.ed.classList.toggle('down', n > 6 && U.spos < n - 6.3);
}
function edRun() { // both turnings share one loop, and it stops by itself
  const U = edUI; if (!U || U.raf) return; let last = performance.now();
  const step = t => { if (edUI !== U) return; const f = moving() ? 1 - Math.exp(-Math.min(50, t - last) / 85) : 1; last = t; U.pos += (U.to - U.pos) * f; U.spos += (U.sto - U.spos) * f; if (Math.abs(U.to - U.pos) < .002) U.pos = U.to; if (Math.abs(U.sto - U.spos) < .002) U.spos = U.sto; edTurn(); U.raf = U.pos === U.to && U.spos === U.sto ? 0 : requestAnimationFrame(step); };
  U.raf = requestAnimationFrame(step);
}
function edSelect(i) {
  const U = edUI, x = U.list[Math.max(0, Math.min(U.list.length - 1, i))]; if (!x || x.id === U.sel) return; U.sel = x.id; U.to = U.list.indexOf(x); U.spos = U.sto = 0; ui.edTip.classList.remove('on');
  if (U.mode === 'c') edDraw(true); else { for (const p of ui.edTop.children) p.classList.toggle('here', ed.items.some(y => y.v === U.sel && y.who === p.dataset.id)); edDrawArc(); } edFirst(); edRun(); edTurn(); edStepsIn();
}
const edFirst = () => { const U = edUI, i = U.rows.findIndex(x => x.it && !x.it.done); if (U.rows.length > 6 && i > 3) U.spos = U.sto = Math.min(U.rows.length - 6, i - 1); }; // a long list opens at the first one still open
function edRoll(e) { // over the wheel it turns the wheel, anywhere else the steps, over the top row the row
  const U = edUI; if (!U || !U.g) return; e.preventDefault(); const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 34 : 1); if (!d) return;
  if (e.target.closest('.gx-edco')) { ui.edCo.scrollLeft -= d; return; }
  if (e.target.closest('.gx-edtop') && ui.edTop.scrollWidth > ui.edTop.clientWidth + 2) { ui.edTop.scrollLeft -= d; return; }
  const r = ui.ed.getBoundingClientRect(), far = Math.hypot(e.clientX - r.left - U.g.cx, e.clientY - r.top - U.g.cy) > 392 * U.g.k, k = far ? 'sacc' : 'acc'; if (U[k] * d < 0 || e.timeStamp - (U.wt || 0) > 400) U[k] = 0; U.wt = e.timeStamp; U[k] += d;
  const n = Math.trunc(U[k] / 60); if (!n) return; U[k] = 0; const go = Math.abs(d) >= 60 ? Math.sign(d) * Math.max(1, Math.round(Math.abs(d) / 120)) : Math.sign(n);
  if (far) { const to = Math.max(0, Math.min(U.rows.length - 6, U.sto + go)); if (U.rows.length > 6 && to !== U.sto) { U.sto = to; edRun(); } else edBump(ui.edArc, go); } else { const i = Math.round(U.to) + go; if (i < 0 || i >= U.list.length) edBump(ui.edWheel, go); else edSelect(i); }
}
const edBump = (el, go) => { if (!el.getAnimations().length) play(el, [{ transform: 'none' }, { transform: `translateY(${-9 * Math.sign(go)}px)`, offset: .35 }, { transform: 'none' }], { duration: 300, fill: 'none' }); }; // the end of the list
function edTipOn(i) { const U = edUI, x = U && U.list[i]; if (!x || i === Math.round(U.to)) return; const e = ui.edWheel.children[i], r = e.firstChild.getBoundingClientRect(), p = ui.ed.getBoundingClientRect(); ui.edTip.textContent = x.name; Object.assign(ui.edTip.style, { left: Math.min(r.left + r.width / 2 - p.left, p.width - 70) + 'px', top: r.bottom - p.top + 6 + 'px' }); ui.edTip.classList.add('on'); }

// clients and videos trade places: each picture flies from where it was to where it goes
function edSwap(id) {
  const U = edUI; if (!U || !id) return; const mid = e => { const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width }; }, was = new Map();
  for (const e of ui.edWheel.children) if (!e.hidden) was.set(e.dataset.id, mid(e.firstChild)); for (const e of ui.edTop.children) was.set(e.dataset.id, mid(e.firstChild));
  U.mode = U.mode === 'v' ? 'c' : 'v'; U.sel = id; U.spos = U.sto = 0; edDraw(); edFirst(); edTurn(); ui.edTop.scrollLeft = 0; if (!moving()) return;
  const go = (e, d) => { const a = was.get(e.dataset.id), t = e.firstChild; if (!a) return popIn(t); const b = mid(t); play(t, [{ transform: `translate(${(a.x - b.x) * t.offsetWidth / b.w}px,${(a.y - b.y) * t.offsetWidth / b.w}px) scale(${a.w / b.w})` }, { transform: 'none' }], { duration: 560, easing: EASE, delay: d }); $$('.gx-edb, .gx-edname', e).forEach(x => play(x, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 380 })); };
  [...ui.edWheel.children].filter(e => !e.hidden).forEach((e, i) => go(e, i * 20)); [...ui.edTop.children].forEach((e, i) => go(e, i * 20)); edStepsIn(); ui.edTop.classList.remove('more'); setTimeout(() => edUI === U && edFit(), 900);
}

// ---- working on a step
const edEl = it => $$('.gx-edi', ui.edArc).find(e => e.dataset.id === it.id);
function edCounts() { // badges and the line under the title, without drawing the wheel again
  const U = edUI; if (!U) return; const put = (e, l) => { const o = $('.gx-edb', e), n = edBadge(l); if (o && (o.textContent !== n.textContent || o.className !== n.className)) { o.replaceWith(n); popIn(n); } };
  for (const e of ui.edWheel.children) put(e, U.mode === 'v' ? edOf(y => y.v === e.dataset.id) : edBy(e.dataset.id)); for (const e of ui.edTop.children) put(e, U.mode === 'v' ? edBy(e.dataset.id) : edOf(y => y.v === e.dataset.id && y.who === U.sel));
  edCoDraw(); const its = U.rows.filter(x => x.it), d = its.filter(x => x.it.done).length, s = $('small', ui.edHead); if (s) s.textContent = its.length && d === its.length ? tr2('خلص كله', 'All done') : tr2(`خلص ${d} من ${its.length}`, `${d} of ${its.length} done`);
  for (const x of U.rows) if (x.v) { const e = $$('.gx-edi', ui.edArc).find(y => y.dataset.id === x.k), n = edOpen(x.l); if (e) $('small', e).textContent = n ? tr2(`فاضل ${n}`, `${n} left`) : tr2('خلص كله', 'All done'); }
}
function edTick(it) { it.done = !it.done; it.dt = it.done ? Date.now() : 0; edSave(); const e = edEl(it); if (e) { e.classList.toggle('done', it.done); const n = $('.gx-ednode', e); n.setAttribute('aria-checked', String(it.done)); play(n, [{ transform: 'scale(.6)' }, { transform: 'none' }], { duration: 460, easing: SPRING }); } edCounts(); edScan(); }
function edDrop(it) { const i = ed.items.indexOf(it); if (i < 0) return; ed.items.splice(i, 1); edSave(); edDraw(); edScan(); toast(tr2('اتمسحت.', 'Deleted.'), { icon: 'trash', ms: 7000, action: { label: tr2('رجّعها', 'Undo'), run: () => { ed.items.splice(i, 0, it); edSave(); edDraw(); edScan(); } } }); }
function edDropVideo() {
  const v = edVid(edUI && edUI.sel); if (!v) return; const mine = ed.items.map((x, i) => [i, x]).filter(([, x]) => x.v === v.id), at = ed.videos.indexOf(v); ed.items = ed.items.filter(x => x.v !== v.id); ed.videos.splice(at, 1); edSave(); edDraw(); edStepsIn(); edScan();
  toast(tr2('الفيديو وتعديلاته اتمسحوا.', 'The video and its edits were deleted.'), { icon: 'trash', ms: 9000, action: { label: tr2('رجّعهم', 'Undo'), run: () => { if (!ed.videos.includes(v)) ed.videos.splice(at, 0, v); for (const [i, x] of mine) ed.items.splice(i, 0, x); edSave(); if (edUI && edUI.mode === 'v') edUI.sel = v.id; edDraw(); edScan(); } } });
}
const edField = (val, done, cls) => { let over = false; const end = ok => { if (over) return; over = true; done(ok ? i.value.trim() : null); }, i = h('textarea', { class: 'gx-input ' + cls, dir: 'auto', rows: '2', spellcheck: 'false', onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); end(false); } else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); end(true); } }, onblur: () => end(true) }); i.value = val; setTimeout(() => { i.focus(); i.select(); }, 0); return i; };
function edWrite(it) { const e = edEl(it), p = e && $('p', e); if (!p) return; p.replaceWith(edField((it.at && it.at !== 'all' ? it.at + ' ' : '') + (it.text || ''), t => { if (t) { const w = edWords(t); it.text = w.text; it.at = w.at || (it.at === 'all' ? 'all' : ''); it.st = ''; edSave(); } if (edUI) { edDrawArc(); edTurn(); } }, 'gx-edfield')); }
async function edGo(it) { // to its message in the chat, even an old one
  if (getSelection && String(getSelection())) return; const row = () => $$('#main [data-id]').find(r => it.mid && (r.getAttribute('data-id') === it.mid || (it.key && r.getAttribute('data-id').includes(it.key)))), over = ui.ed.classList.contains('over');
  try {
    if (!row()) {
      const C = wa('WAWebCollections'), chat = C.Chat.getModelsArray().find(c => String(c.id && c.id._serialized || c.id) === it.cid); if (!chat) { if (!(await openChatByName(it.chat))) throw new Error('no chat'); }
      else { const m = matMsg(it.key || it.mid); let k = m && m.id; if (!k) { const K = wa('WAWebMsgKey'), F = K && (K.fromString || K.default && K.default.fromString); k = F ? F.call(K.default || K, it.mid) : it.mid; } endRun++; lineWheel = performance.now(); const c = await wa('WAWebChatMessageSearch').getSearchContext({ chat, msgKey: k }); await wa('WAWebCmd').Cmd.openChatAt({ chat, msgContext: c }); }
    }
    if (over) toggleEdits(false); const r = await waitFor(row, 3000, 60); if (!r) throw new Error('no row'); const m = $('[data-testid="msg-container"]', r) || r; r.scrollIntoView({ block: 'center', behavior: moving() ? 'smooth' : 'instant' }); await sleep(250); play(m, [{ filter: 'none' }, { filter: 'brightness(1.7)' }, { filter: 'none' }, { filter: 'brightness(1.5)' }, { filter: 'none' }], { duration: 1300, fill: 'none' }); return true;
  } catch (e) { logErr('edGo', e); toast(tr2('ماعرفتش أوصل للرسالة دي.', 'Could not reach that message.'), { error: true }); return false; }
}

// ------------------------------------------------------------------ marking messages
const edRowOf = t => { const r = t.closest && !t.closest('#gx-root') && t.closest('#main [data-testid="conversation-panel-messages"] [role="row"], #main [data-gx]'); return r && (r.matches('[data-gx]') ? r : $('[data-gx]', r)); };
function edTake(m) { // what is known about a message, read while it is on screen
  const id = matId(m), x = matMsg(id), g = edPick.group, words = $$('[data-testid="selectable-text"], .selectable-text', m).filter((e, i, a) => !a.some(o => o !== e && o.contains(e)) && !e.closest('[data-testid*="quoted"], [aria-label*="Quoted"]')).map(e => e.innerText.trim()).filter(Boolean).join('\n');
  const mine = x && x.id ? !!x.id.fromMe : m.dataset.gx === 'me'; let who = edPick.chat;
  if (g) { who = tr2('أنا', 'Me'); if (!mine) { who = ''; try { const a = x && (x.author || (x.id && x.id.participant)), c = a && wa('WAWebCollections').Contact.get(a); who = c && String(c.name || c.formattedName || c.pushname || '').trim(); } catch {} if (!who) who = edPick.chat; } }
  const voice = !!$(VOICE, m) || !!x && x.type === 'ptt', txt = x && x.type === 'chat' && x.body ? String(x.body) : words || (x && x.caption) || '';
  return { mid: x && x.id ? String(x.id._serialized || x.id) : id, key: x && x.id && x.id.id || '', who, text: voice ? '' : txt, voice, secs: x && +x.duration || 0, t: x && x.t || Date.now() / 1000, thumb: x && /^(video|image)$/.test(x.type) ? libPic64(x.body) : '', at: m.dataset.gx };
}
function edMark(first) {
  if (locked || edPick) return; if (!chatOpen()) return toast(tr2('افتح شات العميل الأول.', 'Open the client’s chat first.'), { icon: 'bubble' }); edLoad(); const c = waChat();
  if (edUI && ui.ed.classList.contains('over')) toggleEdits(false);
  edPick = { chat: chatTitle(), cid: c && c.id ? String(c.id._serialized || c.id) : '', group: !!(c && c.id && /g\.us/.test(String(c.id._serialized || c.id.server || c.id))), marks: new Map(), last: null }; document.documentElement.classList.add('gx-edpicking'); edMarkBtn(); if (first) edFlip(first); edScan(); edCard();
}
function edFlip(m) { const id = matId(m); if (!id) return; if (edPick.marks.has(id)) edPick.marks.delete(id); else edPick.marks.set(id, edTake(m)); edPick.last = m; edScan(); const t = $('.gx-edtick', m); if (t) play(t, [{ transform: 'scale(.4)' }, { transform: 'none' }], { duration: 420, easing: SPRING }); edCard(); }
function edStop() { if (!edPick) return; edPick = null; document.documentElement.classList.remove('gx-edpicking'); ui.edCard.classList.remove('on'); edFanOff(); edMarkBtn(); edScan(); }
function edScan() { // a circle beside every message while marking; a small sign on the ones already recorded
  const root = document.documentElement; if (!$('#main')) return; if (edPick && chatTitle() !== edPick.chat) return edStop(); if (!edPick && !ed.items.length && !$('#main .gx-edtick')) return;
  const got = new Map(); for (const it of ed.items) for (const k of [it.key, it.mid]) if (k) { const o = got.get(k) || []; if (!o.includes(it)) o.push(it); got.set(k, o); }
  for (const m of $$('#main [data-gx]')) {
    const id = matId(m); if (!id) continue; const mark = edPick ? (edPick.marks.has(id) ? 'on' : 'off') : '', l = got.get(id) || got.get(id.split(/[_-]/).pop()) || got.get(id.replace(/^conv-msg-/, '')) || [], rec = l.length ? (edOpen(l) ? 'open' : 'done') : ''; let t = $(':scope > .gx-edtick', m);
    if (!mark && !rec) { if (t) t.remove(); m.removeAttribute('data-gxmark'); continue; }
    if (!t) { t = h('button', { class: 'gx-edtick', onclick: e => { if (edPick) return; e.preventDefault(); e.stopPropagation(); edShow(t.gxItems[0]); } }, icon('check')); for (const n of ['pointerdown', 'mousedown', 'mouseup']) listen(t, n, e => e.stopPropagation()); m.append(t); }
    t.gxItems = l; const say = rec ? tr2('مسجّلة في التعديلات', 'In the edits') : ''; if (t.title !== say) { t.title = say; t.setAttribute('aria-label', say || tr2('علّم', 'Mark')); } if (t.dataset.rec !== rec) t.dataset.rec = rec; if (mark) { if (m.getAttribute('data-gxmark') !== mark) m.setAttribute('data-gxmark', mark); } else m.removeAttribute('data-gxmark');
  }
}
function edShow(it) { if (!it) return; if (!edUI) toggleEdits(true); if (!edUI) return; const U = edUI; edSee(it.v); U.mode = 'v'; U.sel = it.v; edDraw(); const i = U.rows.findIndex(x => x.it === it); if (U.rows.length > 6) U.spos = U.sto = Math.max(0, Math.min(U.rows.length - 6, i - 2)); edTurn(); const e = edEl(it); if (e) play($('.gx-edtx', e), [{ transform: 'none' }, { transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 600, delay: 200 }); }
for (const n of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'auxclick']) listen(window, n, e => { // while marking, a press on a message only marks it
  if (!edPick || edNewOn || e.button) return; const m = edRowOf(e.target); if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); if (n === 'click') edFlip(m);
}, true);
listen(window, 'keydown', e => { if (edNewOn && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); edNewClose(); } else if (edPick && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); edStop(); } }, true);

// the icon in the row of a message
function edInMenu(items) {
  if (popOn || items.some(x => x.hasAttribute('data-gxedit'))) return items; const d = items.find(x => /copy/i.test(svgTitle(x))) || items.find(x => /ic-reply/.test(svgTitle(x))); if (!d) return items;
  const b = d.cloneNode(true), l = tr2('سجّلها تعديل', 'Record as an edit'), old = $('svg', b); b.setAttribute('data-gxedit', '1'); b.removeAttribute('id'); b.setAttribute('aria-label', l); b.title = l; if (old) { const i = icon('edits'); i.setAttribute('width', '20'); i.setAttribute('height', '20'); i.classList.add('gx-edmi'); old.replaceWith(i); }
  d.after(b); const o = [...items]; o.splice(items.indexOf(d) + 1, 0, b); return o;
}
for (const n of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) listen(window, n, e => { const b = e.target.closest && e.target.closest('[data-gxedit]'); if (!b || !mmFor) return; e.preventDefault(); e.stopImmediatePropagation(); if (n !== 'click') return; const m = mmFor.m; mmLeave(); setTimeout(() => m.isConnected && edMark(m), 60); }, true);

// ---- "in which video?"
function edChoices() { // the ones used with this client first, then the rest on the wheel
  const who = edPick ? edPick.chat : '', out = [], seen = new Set(), put = x => { const k = x.id; if (k && !seen.has(k)) { seen.add(k); out.push(x); } };
  const last = v => Math.max(0, ...edOf(y => y.v === v.id && (y.chat === who || y.who === who)).map(y => y.t || 0)); [...ed.videos].filter(last).sort((a, b) => last(b) - last(a)).forEach(put);
  edAll().forEach(put); return out;
}
function edCard(move) { // nothing marked yet: a hint on the writing bar. Something marked: the videos stand round the message
  const n = edPick ? edPick.marks.size : 0, C = ui.edCard, hint = !move && edPick && !n; if (!hint) { C.classList.remove('on'); if (move || n) edFanDraw(move); return; } edFanOff();
  const was = C.classList.contains('on'); setKids(C, h('b', { dir: 'auto' }, tr2('دوس على الرسايل اللي فيها التعديلات', 'Press the messages that hold the edits')), h('button', { class: 'gx-btn', title: tr2('إلغاء', 'Cancel'), 'aria-label': tr2('إلغاء', 'Cancel'), onclick: edStop }, icon('x'))); C.classList.add('on');
  const M = ($('#main') || document.body).getBoundingClientRect(); Object.assign(C.style, { left: Math.round(M.left + (M.width - C.offsetWidth) / 2) + 'px', top: Math.round(innerHeight - C.offsetHeight - 8) + 'px' }); if (!was) play(C, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
}
let edFan = null; // while the videos stand round a message: { move, len, top, g }
function edFanOff() { if (!edFan) return; edFan = null; ui.edFan.classList.remove('on'); }
function edFanDraw(move) {
  const P = edPick, n = P ? P.marks.size : 1, whos = P ? [...new Set([...P.marks.values()].map(x => x.who))] : [], list = edChoices(), fresh = !edFan, from = edFan ? edFan.top : 0;
  const msgs = n === 1 ? 'رسالة' : n === 2 ? 'رسالتين' : n <= 10 ? `${n} رسايل` : `${n} رسالة`, head = move ? tr2('ينتقل لأنهي فيديو؟', 'Move to which video?') : tr2(`${msgs}${whos.length === 1 ? ' من ' + whos[0] : ''}، في أنهي فيديو؟`, `${n} message${n > 1 ? 's' : ''}${whos.length === 1 ? ' from ' + whos[0] : ''}, in which video?`);
  const node = (cls, title, f, ic, text, small) => h('button', { class: 'gx-edf ' + cls, title, 'aria-label': title, onclick: f }, h('span', { class: 'gx-edfc' }, ic), h('span', { class: 'gx-edfl', dir: 'auto' }, h('bdi', null, text), small ? h('small', null, small) : null));
  const kids = [node('end head', tr2('إلغاء', 'Cancel'), () => { edFanOff(); edStop(); }, icon('x'), head), ...list.map(v => node('gx-edtile', (v.client ? v.client + ' - ' : '') + v.name, () => { edFanOff(); if (move) edPut(move, v); else edRecord(v); }, edPicOf(v), v.name)), node('end new', tr2('فيديو جديد', 'New video'), () => { const m = edFan && edFan.move; edNewOpen(null, v => { if (m) edPut(m, v); else if (edPick) edRecord(v); }); }, icon('filmplus'), tr2('فيديو جديد', 'New video'))];
  edFan = { move, len: Math.max(1, list.length), top: Math.min(from, Math.max(0, list.length - 5)), g: edFan && edFan.g }; setKids(ui.edFan, [h('i', { class: 'gx-edfback' }), h('i', { class: 'gx-edfbow' }), h('i', { class: 'gx-edflink' }), ...kids]); ui.edFan.classList.add('on'); edFanAt();
  if (fresh) { $$('.gx-edf', ui.edFan).filter(e => !e.classList.contains('off')).forEach((e, i) => { play(e.children[0], [{ opacity: 0, transform: `translateX(${-60 * edFan.g.s}px) scale(.3)` }, { opacity: 1, transform: 'none' }], { duration: 460, easing: SPRING, delay: i * 32 }); play(e.children[1], [{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 160 + i * 32 }); }); play($('.gx-edfbow', ui.edFan), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE }); play($('.gx-edfback', ui.edFan), [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); }
}
function edFanAt() { // the arc bends round the side of the message that looks at the line, and stays between the head and the writing bar
  const F = edFan; if (!F) return; const M = ($('#main') || document.body).getBoundingClientRect(), roof = ($('#main header') || $('#main') || document.body).getBoundingClientRect().bottom, low = $('#main footer') ? $('#main footer').getBoundingClientRect().top : M.bottom, box = F.move ? { left: 0, right: innerWidth, top: roof, bottom: innerHeight } : { left: M.left, right: M.right, top: roof, bottom: low };
  const el = F.move ? (edUI && edEl(F.move) ? $('.gx-edtx', edEl(F.move)) : null) : edPick && edPick.last; if (el && el.isConnected && el.offsetWidth) { const q = el.getBoundingClientRect(); F.q = { left: q.left, right: q.right, top: q.top, bottom: q.bottom }; } const q = F.q || (F.g && F.g.q) || { left: M.left + 60, right: M.left + M.width / 2, top: (roof + low) / 2 - 30, bottom: (roof + low) / 2 + 30 };
  const s = F.move ? -1 : (q.left + q.right) / 2 < M.left + M.width / 2 ? 1 : -1, show = Math.min(5, F.len), step = 23, A = (show - 1) / 2 * step + 34, sin = Math.sin(Math.min(90, A) * Math.PI / 180), R = Math.max(120, Math.min(212, (box.bottom - box.top - 84) / 2 / sin)), my = (q.top + q.bottom) / 2, room = R * sin + 38;
  const cy = box.bottom - box.top < 2 * room ? (box.top + box.bottom) / 2 : Math.max(box.top + room, Math.min(my, box.bottom - room)), tip = R * sin, hits = [cy - tip, cy + tip].some(y => y + 34 > q.top && y - 34 < q.bottom), edge = s > 0 ? q.right : q.left, out = hits ? Math.max(104, R * (1 - Math.cos(Math.min(90, A) * Math.PI / 180)) + 38) : 104, mid = Math.max(box.left + (s < 0 ? 200 : 44), Math.min(edge + s * out, box.right - (s > 0 ? 200 : 44))), cx = mid - s * R, was = F.g; F.g = { s, q, cx, cy, R, box };
  const at = [s, cx, cy, R].map(Math.round).join(), moved = !was || was.key !== at; F.g.key = at; ui.edFan.classList.toggle('left', s < 0); Object.assign(ui.edFan.style, { left: box.left + 'px', top: box.top + 'px', width: box.right - box.left + 'px', height: box.bottom - box.top + 'px' });
  const put = (e, r) => Object.assign(e.style, { left: cx - r - box.left + 'px', top: cy - r - box.top + 'px', width: 2 * r + 'px', height: 2 * r + 'px' }), bow = $('.gx-edfbow', ui.edFan), back = $('.gx-edfback', ui.edFan), link = $('.gx-edflink', ui.edFan), dir = s > 0 ? 90 : 270; put(bow, R); put(back, R + 330);
  bow.style.maskImage = `conic-gradient(from ${dir - A}deg, #000 ${2 * A}deg, transparent 0)`; back.style.background = `radial-gradient(closest-side, transparent ${(R - 90) / (R + 330) * 100}%, var(--dark) ${(R - 22) / (R + 330) * 100}%, var(--dark) ${(R + 150) / (R + 330) * 100}%, transparent)`; back.style.maskImage = `conic-gradient(from ${dir - A - 26}deg, transparent, #000 26deg ${2 * A + 26}deg, transparent ${2 * A + 52}deg)`;
  const lx = s > 0 ? edge + 5 : mid + 2, lw = Math.abs(mid - edge) - 7; Object.assign(link.style, { display: cy > q.top + 6 && cy < q.bottom - 6 && lw > 8 ? '' : 'none', left: lx - box.left + 'px', top: cy - box.top + 'px', width: Math.max(0, lw) + 'px' });
  const nodes = $$('.gx-edf', ui.edFan), vids = nodes.filter(e => e.classList.contains('gx-edtile')); ui.edFan.classList.toggle('still', moved);
  nodes.forEach(e => { const v = vids.indexOf(e), head = e.classList.contains('head'), slot = v < 0 ? 0 : 1 + v - F.top, off = v >= 0 && (slot < 1 || slot > show), t = (v < 0 ? (head ? -A : A) : (Math.max(.4, Math.min(show + .6, slot)) - (show + 1) / 2) * step) * Math.PI / 180, x = cx + s * R * Math.cos(t); e.classList.toggle('off', off); e.tabIndex = off ? -1 : 0; e.classList.toggle('dim', !off && v >= 0 && (slot === 1 && F.top > 0 || slot === show && F.top + show < F.len)); e.style.translate = `${x - box.left}px ${cy + R * Math.sin(t) - box.top}px`; e.style.setProperty('--w', Math.max(90, (s > 0 ? box.right - x : x - box.left) - 52) + 'px'); });
  if (moved) { ui.edFan.classList.add('new'); clearTimeout(edFanAt.t); edFanAt.t = setTimeout(() => ui.edFan.classList.remove('new'), 380); requestAnimationFrame(() => ui.edFan.classList.remove('still')); } // right after it moves a press goes to what is behind it: he may be marking fast
}
listen(window, 'wheel', e => { // over the arc the wheel turns the videos, when there are more than five
  const F = edFan; if (!F || !F.g) return; const g = F.g, d = Math.hypot(e.clientX - g.cx, e.clientY - g.cy); if (g.s * (e.clientX - g.cx) < 0 || d < g.R - 45 || d > g.R + 150 || F.len <= 5) return; e.preventDefault(); e.stopImmediatePropagation();
  F.acc = (F.acc || 0) + e.deltaY * (e.deltaMode ? 34 : 1); if (Math.abs(F.acc) < 60) return; const to = Math.max(0, Math.min(F.len - 5, F.top + Math.sign(F.acc))); F.acc = 0; if (to !== F.top) { F.top = to; edFanAt(); }
}, { capture: true, passive: false });
let edFanRaf = 0; listen(document, 'scroll', () => { if (edFan && !edFan.move && !edFanRaf) edFanRaf = requestAnimationFrame(() => { edFanRaf = 0; edFanAt(); }); }, { capture: true, passive: true });
listen(window, 'pointerdown', e => { if (edFan && edFan.move && !(e.target.closest && e.target.closest('.gx-edf'))) edFanOff(); }, true);
const edMarkBtn = () => { const b = $('.gx-edmark', ui.edFoot); if (b) { b.classList.toggle('on', !!edPick); b.setAttribute('aria-checked', String(!!edPick)); } }; // the button is a switch: on while the circles are there
function edPut(it, v) { edFanOff(); const x = v; if (it.v === x.id) return; it.v = x.id; edSave(); edDraw(); edStepsIn(); toast(tr2(`اتنقلت لـ «${x.name}»`, `Moved to “${x.name}”`), { icon: 'film' }); }
const edMove = it => edCard(it);
function edRecord(v) {
  const P = edPick; if (!P || !P.marks.size) return; const l = [...P.marks.values()].sort((a, b) => a.t - b.t), x = v, made = [], had = new Set(edOf(y => y.v === x.id).map(y => y.mid)); let again = 0; const shot = (l.find(m => m.thumb) || {}).thumb; if (shot && !x.pic && !x.client) edSmall(shot, 160).then(p => { if (p && !x.pic) { x.pic = p; edSave(); edAgainDraw(); } }); // a video with no picture takes the one in the message
  for (const m of l) {
    if (had.has(m.mid)) { again++; continue; } const base = { v: x.id, who: m.who, chat: P.chat, cid: P.cid, mid: m.mid, key: m.key, t: Date.now(), done: false };
    if (m.voice) made.push({ id: edId(), ...base, text: '', at: '', voice: true, secs: m.secs, st: 'wait' }); else for (const w of m.text.trim() ? edSplit(m.text) : [{ text: tr2('صورة أو فيديو في الشات', 'A picture or video in the chat'), at: '' }]) made.push({ id: edId(), ...base, ...w });
    if (!ed.people[m.who]) { ed.people[m.who] = { pic: '' }; const s = edSrc(m.who); if (s) picData(s).then(d => edSmall(d, 96)).then(d => { if (d && ed.people[m.who]) { ed.people[m.who].pic = d; edSave(); } }); }
  }
  ed.items.push(...made); edSave(); edStop(); edScan(); if (edBig()) { if (!edUI) toggleEdits(true); if (edUI) { edSee(x.id); edUI.mode = 'v'; edUI.sel = x.id; edUI.spos = edUI.sto = 0; edDraw(); if (edUI.rows.length > 6) { edUI.spos = edUI.sto = edUI.rows.length - 6; edTurn(); } const s = $('.gx-edv.sel', ui.edWheel); if (s) popIn(s.firstChild); edStepsIn(); } }
  const n = made.length; toast(!n ? tr2('الرسايل دي متسجّلة قبل كده في الفيديو ده.', 'These are already recorded in this video.') : tr2(`${n === 1 ? 'تعديل واحد اتسجّل' : n === 2 ? 'تعديلين اتسجّلوا' : n <= 10 ? n + ' تعديلات اتسجّلوا' : n + ' تعديل اتسجّلوا'} في «${x.name}»${again ? '، والباقي متسجّل قبل كده' : ''}`, `${n} recorded in “${x.name}”`), { icon: 'edits' });
  edVoiceNext();
}

// ---- voice messages: brought from WhatsApp once and kept inside the edit, so they play from here even after the message is gone. Nobody is told
let edBusy = false; const edPlay = { id: '', a: null, url: '', t: 0 };
async function edModel(it) { let m = matMsg(it.key || it.mid); if (m) return m; try { const G = wa('WAWebDBMessageFindLocal'), chat = wa('WAWebCollections').Chat.getModelsArray().find(c => String(c.id && c.id._serialized || c.id) === it.cid), K = wa('WAWebMsgKey'), F = K && (K.fromString || K.default && K.default.fromString); if (chat && F) { const c = await wa('WAWebChatMessageSearch').getSearchContext({ chat, msgKey: F.call(K.default || K, it.mid) }); m = matMsg(it.key || it.mid) || (c && c.msg) || null; } } catch (e) { logErr('edModel', e); } return m; }
async function edVoiceNext() {
  if (edBusy || !edCan) return; const it = ed.items.find(x => x.st === 'wait'); if (!it) return; edBusy = true; it.st = 'hear'; edPaint(it); let ok = false;
  try { const m = await edModel(it); if (!m) throw new Error('no message'); const b = await libBytes({ m, kind: 'ptt' }); ok = b.size > 0 && await ipcRenderer.invoke('x:ed-voice-keep', it.id, await edB64Of(b)); } catch (e) { logErr('edVoice', e); }
  edBusy = false; if (ed.items.includes(it)) { it.st = ok ? '' : 'fail'; edSave(); edPaint(it); } setTimeout(edVoiceNext, 50);
}
const edB64Of = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(b); });
const edAgain = it => { it.st = 'wait'; edPaint(it); edVoiceNext(); }, edMin = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function edVoiceEl(it) { // a small player: play, a bar that can be pressed, the time
  const on = edPlay.id === it.id && edPlay.a, busy = it.st === 'wait' || it.st === 'hear', l = tr2('شغّل الفويس', 'Play the voice message');
  return h('div', { class: 'gx-edvo' + (on && !edPlay.a.paused ? ' on' : ''), 'data-vo': it.id, dir: 'ltr' }, h('button', { title: l, 'aria-label': l, disabled: busy ? 'true' : null, onclick: e => { e.stopPropagation(); edVoicePlay(it); } }, icon(on && !edPlay.a.paused ? 'vstop' : 'vplay')),
    h('i', { onclick: e => { e.stopPropagation(); const q = e.currentTarget.getBoundingClientRect(); if (edPlay.id === it.id && edPlay.a && edLong(it)) { edPlay.a.currentTime = edLong(it) * Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)); edVoiceTick(); } } }, h('b')), h('small', null, edMin(it.secs)));
}
const edLong = it => { const d = edPlay.a && edPlay.a.duration; return isFinite(d) && d ? d : it.secs || 0; };
function edVoiceTick() {
  const P = edPlay, it = ed.items.find(x => x.id === P.id), e = it && $$('.gx-edvo', ui.edArc).find(x => x.dataset.vo === it.id), on = !!P.a && !P.a.paused; if (e) { const p = P.a && edLong(it) ? Math.min(1, P.a.currentTime / edLong(it)) : 0; $('b', e).style.transform = `scaleX(${p})`; $('small', e).textContent = edMin(on || p ? P.a.currentTime : it.secs); if (e.classList.contains('on') !== on) { e.classList.toggle('on', on); setKids($('button', e), icon(on ? 'vstop' : 'vplay')); } }
  clearTimeout(P.t); if (on) P.t = setTimeout(edVoiceTick, 100);
}
function edVoiceStop() { const P = edPlay; clearTimeout(P.t); if (P.a) P.a.pause(); edVoiceTick(); if (P.url) URL.revokeObjectURL(P.url); Object.assign(P, { id: '', a: null, url: '' }); }
async function edVoicePlay(it) {
  const P = edPlay; if (P.id === it.id && P.a) { if (P.a.paused) await P.a.play().catch(() => {}); else P.a.pause(); return edVoiceTick(); }
  edVoiceStop(); P.id = it.id; const s = await ipcRenderer.invoke('x:ed-voice', it.id); if (P.id !== it.id) return; if (!s) { edPlay.id = ''; return edAgain(it); }
  P.url = URL.createObjectURL(edB64('data:audio/ogg;base64,' + s)); P.a = new Audio(P.url); P.a.onended = () => { P.a.currentTime = 0; edVoiceTick(); }; P.a.onloadedmetadata = () => { if (!it.secs && isFinite(P.a.duration)) { it.secs = P.a.duration; edSave(); } }; try { await P.a.play(); } catch (e) { logErr('edVoicePlay', e); } edVoiceTick();
}
function edPaint(it) { const e = edUI && edEl(it); if (!e || $('textarea', e)) return; const n = edRow({ k: it.id, it }); e.replaceWith(n); edTurn(); if (!it.st) play($('.gx-edtx', n), [{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 320 }); }
