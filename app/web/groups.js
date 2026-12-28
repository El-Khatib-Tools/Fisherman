// The people side: stacked panels (work, friends, family, the rest). The open one shows its people as circles.
// WhatsApp's own list keeps living off screen, so it goes on receiving; we only read names, pictures and unread counts from it.
Object.assign(ICONS, {
  work: ['M4 8h16v11H4z', 'M9 8V5h6v3', 'M4 13h16'],
  pals: ['M9 5.800a3.200 3.200 0 1 0 0 6.400a3.200 3.200 0 1 0 0-6.400z', 'M17 7.600a2.400 2.400 0 1 0 0 4.800a2.400 2.400 0 1 0 0-4.800z', 'M3 19c.6-3.600 3-5 6-5s5.400 1.400 6 5', 'M16 15c2.600 0 4.300 1.300 5 4'],
  person: ['M12 4.500a3.700 3.700 0 1 0 0 7.400a3.700 3.700 0 1 0 0-7.400z', 'M4.800 20c.7-4 3.500-5.800 7.200-5.800s6.500 1.800 7.200 5.800'],
  sstar: ['M12 4l2.500 5.300 5.700.700-4.200 4 1.100 5.800-5.100-2.900-5.100 2.900 1.100-5.800-4.200-4 5.700-.700z'],
  sheart: ['M12 19.500C6 15.500 3.500 12.300 3.500 9.200A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8.500 1.700c0 3.100-2.500 6.300-8.500 10.300z'],
  scam: ['M3 7h12v10H3z', 'M15 10.500l6-3v9l-6-3'],
  sbag: ['M5 8h14l1 12H4z', 'M8.500 8a3.500 3.500 0 0 1 7 0'],
  scap: ['M2 9.500L12 5l10 4.500L12 14z', 'M6.500 11.700V16c3 2.300 8 2.300 11 0v-4.300'],
  spen: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3'],
  home: ['M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z'],
  rest: ['M4 5h16v11H9l-5 4z'],
  list: ['M8 6h12', 'M8 12h12', 'M8 18h12', 'M4 6h.01', 'M4 12h.01', 'M4 18h.01'],
  archive: ['M4 5h16v4H4z', 'M5.500 9v10h13V9', 'M10 13h4'],
  dots: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01']
});
const REST = 'rest', ARCH = 'archived', isOurs = id => id === REST || id === ARCH; // the two sections that are always there
let gLate = 0, gOpen = null, gSig = '', gTimer = 0, gPick = null, gBusy = '', gRun = 0;
const PIC_KEY = 'gxFaces';
let faces = {}; try { faces = JSON.parse(localStorage.getItem(PIC_KEY) || '{}'); } catch { faces = {}; }
const groupsOf = () => (Array.isArray(S.groups) ? S.groups : []).map(g => ({ ...g, people: Array.isArray(g.people) ? g.people : [] }));
const groupTitle = g => g.id === REST ? tr2('الباقي', 'The rest') : g.id === ARCH ? tr2('الأرشيف', 'Archived') : g.name;
const groupsOn = () => S.layout !== 'list' && !popOn && !document.documentElement.classList.contains('gx-mini') && !S.focusMode;
// two buttons on top: groups | people. WhatsApp's own store says which chat is a group; the sections under them are the same, each shows only its kind.
const idSeen = new Map(); // name -> the chat's own id, also for names a chat had before
let gKind = '', kindMap = new Map(), kindAt = -1e9;
function kinds(now) {
  if (!now && performance.now() - kindAt < (kindMap.size ? 1500 : 300)) return kindMap; kindAt = performance.now();
  let all = []; try { all = wa('WAWebCollections').Chat.getModelsArray(); } catch {}
  if (all.length) { const m = new Map(); for (const c of all) { const name = String(c.formattedTitle || c.name || '').trim(), group = !!c.id && c.id.server === 'g.us'; if (name && !(m.has(name) && !group)) m.set(name, { group, t: c.t || 0, n: Math.max(0, c.unreadCount || 0), old: !!c.archive, mute: !!c.mute && (c.mute.isMuted === true || c.mute.expiration === -1 || c.mute.expiration * 1000 > Date.now()), id: c.id }); } kindMap = m; for (const [n, k] of m) if (k.id) idSeen.set(n, chatKey(k.id)); }
  return kindMap;
}
// the picture of a group that WhatsApp has not drawn in its list yet: asked for once, one after the other
const picAsked = new Set(); let picLine = Promise.resolve();
function groupPic(name, k) {
  if (!k.id || picAsked.has(name)) return; picAsked.add(name);
  picLine = picLine.then(async () => {
    const all = wa('WAWebCollections').ProfilePicThumb; let p = all.get(k.id); if (!p || !(p.img || p.eurl)) p = await Promise.race([all.find(k.id), sleep(4000)]);
    const src = p && (p.img || p.eurl), x = known2.get(name); if (src && x && !x.src) { known2.set(name, { ...x, src }); queueGroups(); }
  }).catch(() => {});
}
const kindOf = n => { const m = kinds(); return !m.size ? '' : m.has(n) && m.get(n).group ? 'groups' : 'people'; }; // '' = not known yet
const ofKind = n => (kindOf(n) || gKind) === gKind;
function setKind(k) {
  if (gKind === k) return; const dir = k === 'groups' ? 1 : -1; gKind = k; gPick = null; closeMenu(); ui.groups.textContent = ''; drawGroups(true); set({ groupKind: k });
  play(ui.groups.querySelector('.gx-kinds > i'), [{ transform: `translateX(${dir * -100}%)` }, { transform: 'none' }], { duration: 320, easing: SPRING });
  play(ui.groups.querySelector('.gx-gbody'), [{ opacity: 0, transform: `translateX(${dir * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 260 });
}
function kindBar(m) {
  const one = (k, ic, label) => h('button', { class: 'gx-kind', role: 'tab', 'aria-selected': String(gKind === k), 'data-key': 't:' + k, onclick: () => setKind(k) }, icon(ic), h('span', null, label), m.n[k] ? h('b', { class: 'gx-gn' }, m.n[k] > 99 ? '99+' : String(m.n[k])) : null);
  return h('div', { class: 'gx-kinds ' + gKind, role: 'tablist' }, h('i'), one('groups', 'pals', tr2('جروبات', 'Groups')), one('people', 'person', tr2('ناس', 'People')));
}
const groupOfPerson = n => groupsOf().find(g => g.people.includes(n));

// ---- what we know about people: the list as WhatsApp orders it, then those seen earlier
function listNow() {
  return cells().map(c => ({ c, top: c.getBoundingClientRect().top })).sort((a, b) => a.top - b.top)
    .map(({ c }) => ({ name: cellName(c), src: cellPic(c), n: cellUnread(c) })).filter(x => x.name);
}
const known2 = new Map(); // name -> {name, src, n}
function learn(list) {
  const here = new Set();
  for (const x of list) { if (here.has(x.name)) continue; here.add(x.name); known2.set(x.name, { ...x, src: x.src || (known2.get(x.name) || {}).src || '' }); }
}
const facesWait = new Set();
let twinNames = new Set(), twinSrc = '';
let facesTimer = 0;
function face(name, src, el) {
  const put = d => { el.textContent = ''; el.style.backgroundImage = `url("${d}")`; el.classList.add('pic'); };
  const two = twinNames.has(name); // two chats, one name: each keeps its own picture
  if (two) { if (src) picData(src).then(d => d && put(d)); return; }
  if (faces[name]) put(faces[name]);
  if (!src || facesWait.has(src)) return;
  facesWait.add(src);
  picData(src).then(d => {
    facesWait.delete(src);
    if (!d) { picCache.delete(src); return; }
    if (faces[name] === d) return;
    if (d.length < 40000) faces[name] = d;
    $$('.gx-face').filter(f => f.dataset.name === name).forEach(f => { f.textContent = ''; f.style.backgroundImage = `url("${d}")`; f.classList.add('pic'); });
    clearTimeout(facesTimer);
    facesTimer = setTimeout(() => { // only people inside a group are kept for the next start
      const keep = {}; groupsOf().forEach(g => g.people.forEach(n => { if (faces[n]) keep[n] = faces[n]; }));
      try { localStorage.setItem(PIC_KEY, JSON.stringify(keep)); } catch {}
    }, 1500);
  });
}
const TINTS = ['#c2563b', '#3f7f8c', '#8a5aa8', '#a07522', '#4d8a5b', '#a8486b', '#5569b5', '#7d6a5c'];
function faceEl(name, src, size) {
  let k = 0; for (const ch of name) k = (k * 31 + ch.codePointAt(0)) >>> 0;
  const c = TINTS[k % TINTS.length];
  const el = h('i', { class: 'gx-face', 'data-name': name, style: { width: size + 'px', height: size + 'px', fontSize: Math.round(size * .42) + 'px', background: `center/cover linear-gradient(145deg, ${c}, ${c}bb)` } });
  el.textContent = (name.match(/[\p{L}\p{N}]/u) || ['؟'])[0];
  face(name, src, el);
  return el;
}

// WhatsApp's own "Archived" row (the checks open it; he has a section for it)
const archiveRow = () => $('[data-testid="chatlist-panel-archived-button"]') || $$('#pane-side button').find(b => /archive/i.test(svgTitle(b)));
const archiveCount = () => { const b = archiveRow(); return b ? cellUnread(b.querySelector('[data-testid="cell-frame-container"]') || b) : 0; };
async function openArchive() { setLayout('list'); await sleep(250); const b = archiveRow(); if (b) realClick(b); }

// ---- drawing
function buildGroups() {
  ui.groups = h('div', { id: 'gx-groups', dir: DIR() });
  ui.gmenu = h('div', { id: 'gx-gmenu', class: 'gx-panel', dir: DIR() });
  ui.secbox = h('div', { id: 'gx-secbox', class: 'gx-panel', dir: DIR(), role: 'dialog', onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape') closeSection(); } });
  listen(window, 'pointerdown', e => { if (!ui.gmenu.contains(e.target)) closeMenu(); if (!ui.secbox.contains(e.target) && !ui.tNewSec.contains(e.target)) closeSection(); }, true);
  ui.edge = h('div', { id: 'gx-edge', dir: 'ltr' });
  return [ui.groups, ui.edge, ui.gmenu, ui.secbox, ...buildSound()];
}
function queueGroups() { if (!gTimer) gTimer = setTimeout(() => { gTimer = 0; drawGroups(); }, 120); }
// ---- a contact he saved (or renamed) gets a new name in WhatsApp: our sections, the silenced ones and the rest of what is kept by name follow it.
// Every name kept is remembered with its chat's own id; a number kept before that is matched by the number itself.
const digitsOf = s => String(s || '').replace(/\D/g, ''), isNumber = n => /^\+?[\d()-]{8,}$/.test(String(n).replace(/[\s\u00a0\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ''));
let followed = null; const newName = new Map(); // old name -> [new name, since when]
const chatKey = id => String(id && id._serialized || id || '');
function followNames() {
  if (!accOk) return;
  const m = kinds(); if (!m.size || m === followed) return; followed = m;
  const names = new Set([...groupsOf().flatMap(g => g.people), ...quietNames()]); if (!names.size) return;
  let all = []; try { all = wa('WAWebCollections').Chat.getModelsArray(); } catch { return; }
  const nameOf = c => String(c.formattedTitle || c.name || '').trim(), times = new Map(), byId = new Map(); for (const c of all) { const n = nameOf(c); times.set(n, (times.get(n) || 0) + 1); byId.set(chatKey(c.id), c); }
  const ids = {}, was = S.chatIds || {}, go = [];
  for (const n of names) {
    if (m.has(n)) { newName.delete(n); const k = times.get(n) === 1 ? chatKey(m.get(n).id) : was[n]; if (k) ids[n] = k; continue; }
    if (was[n]) ids[n] = was[n];
    const d = isNumber(n) ? digitsOf(n) : '', c = byId.get(was[n]) || (d && all.find(c => c.id && c.id.server !== 'g.us' && (digitsOf(c.id.user) === d || digitsOf(c.contact && c.contact.phoneNumber && c.contact.phoneNumber.user) === d))), to = c ? nameOf(c) : '';
    if (!to || times.get(to) !== 1) { newName.delete(n); continue; }
    const p = newName.get(n); if (!p || p[0] !== to) { newName.set(n, [to, performance.now()]); setTimeout(queueGroups, 5200); continue; }
    if (performance.now() - p[1] > (isNumber(to) ? 60000 : 5000)) { go.push([n, to]); newName.delete(n); ids[to] = chatKey(c.id); delete ids[n]; } // while WhatsApp is still starting, names come late
  }
  const patch = {};
  if (go.length) {
    const map = new Map(go), one = n => map.get(n) || n, list = a => [...new Set(a.map(one))];
    patch.groups = groupsOf().map(g => ({ ...g, people: list(g.people) })); patch.quiet = list(quietNames()); if (S.sendRecent) patch.sendRecent = list(S.sendRecent);
    for (const k of ['sendCount', 'notes', 'saveLast']) if (S[k]) { const o = { ...S[k] }; for (const [a, b] of go) if (a in o) { if (!(b in o)) o[b] = o[a]; delete o[a]; } patch[k] = o; }
    for (const [a, b] of go) { if (faces[a] && !faces[b]) faces[b] = faces[a]; delete faces[a]; known2.delete(a); } window.__gxFollowed = (window.__gxFollowed || 0) + go.length;
  }
  if (JSON.stringify(ids) !== JSON.stringify(was)) patch.chatIds = ids;
  if (Object.keys(patch).length) { S = { ...S, ...patch }; set(patch); }
}
// ---- the order of the sections, the rest included: he drags them by their heads
function orderOf(ids) {
  const o = (Array.isArray(S.groupOrder) ? S.groupOrder : []).filter(x => ids.includes(x)); if (!o.length) return ids;
  for (const x of ids) if (!o.includes(x)) { let i = o.length; if (!isOurs(x)) while (i && isOurs(o[i - 1])) i--; o.splice(i, 0, x); }
  return o;
}
function saveOrder(shown) { // the ones hidden under the other button keep their places
  let i = 0; const groupOrder = orderOf([...groupsOf().map(g => g.id), REST, ARCH]).map(x => shown.includes(x) ? shown[i++] : x); S = { ...S, groupOrder }; drawGroups(true); set({ groupOrder });
}
let gDrag = null, gDragged = 0;
function grabSection(e, id) {
  if (e.button || gDrag || e.target.closest('.gx-gedit')) return; const el = e.currentTarget.closest('.gx-g'), root = ui.groups;
  const d = gDrag = { id, el, on: false, y0: e.clientY, y: e.clientY, s0: root.scrollTop, late: false, raf: 0 };
  const begin = () => {
    d.on = true; closeMenu(); closeSection(); d.gap = 10; d.all = $$('.gx-g', root).map(g => ({ g, id: g.dataset.id, top: g.offsetTop, h: g.offsetHeight })); d.i = d.to = d.all.findIndex(x => x.g === el); d.me = d.all[d.i];
    root.classList.add('gx-sorting'); el.classList.add('gx-held'); d.raf = requestAnimationFrame(roll);
  };
  const place = () => {
    const last = d.all[d.all.length - 1], dy = Math.max(d.all[0].top - d.me.top - 14, Math.min(last.top + last.h - d.me.top - d.me.h + 14, d.y - d.y0 + root.scrollTop - d.s0)), top = d.me.top + dy, low = top + d.me.h; let to = d.i;
    d.all.forEach((x, i) => { if (i < d.i && top < x.top + x.h - Math.min(x.h / 2, 40)) to = Math.min(to, i); if (i > d.i && low > x.top + Math.min(x.h / 2, 40)) to = Math.max(to, i); });
    el.style.transform = `translateY(${dy}px)`;
    if (to !== d.to || !d.set) { d.to = to; d.set = true; d.all.forEach((x, i) => { if (x !== d.me) x.g.style.transform = i >= to && i < d.i ? `translateY(${d.me.h + d.gap}px)` : i <= to && i > d.i ? `translateY(${-d.me.h - d.gap}px)` : ''; }); }
  };
  const roll = () => { if (gDrag !== d || !d.on) return; const r = root.getBoundingClientRect(), up = r.top + 90 - d.y, down = d.y - r.bottom + 50, v = up > 0 ? -Math.min(14, up / 5) : down > 0 ? Math.min(14, down / 5) : 0; if (v && root.scrollHeight > root.clientHeight) { root.scrollTop += v; place(); } d.raf = requestAnimationFrame(roll); };
  const move = x => { d.y = x.clientY; if (!d.on) { if (Math.abs(d.y - d.y0) < 6) return; begin(); } x.preventDefault(); place(); };
  const end = ok => {
    for (const [t, f] of on) unlisten(window, t, f, true); if (!d.on) { gDrag = null; return; } gDragged = performance.now(); cancelAnimationFrame(d.raf); d.on = false;
    const to = ok ? d.to : d.i, ids = d.all.map(x => x.id); ids.splice(to, 0, ids.splice(d.i, 1)[0]); if (!ok) d.all.forEach(x => { if (x !== d.me) x.g.style.transform = ''; });
    const slot = to === d.i ? 0 : to > d.i ? d.all[to].top + d.all[to].h - d.me.top - d.me.h : d.all[to].top - d.me.top; el.classList.add('gx-drop'); el.style.transform = `translateY(${slot}px)`;
    const done = () => { gDrag = null; root.classList.remove('gx-sorting'); el.classList.remove('gx-held', 'gx-drop'); d.all.forEach(x => { x.g.style.transform = ''; }); if (to !== d.i) saveOrder(ids); else drawGroups(true); };
    moving() ? setTimeout(done, 190) : done();
  };
  const on = [['pointermove', move], ['pointerup', () => end(true)], ['pointercancel', () => end(false)], ['blur', x => { if (x.target === window) end(false); }], ['keydown', x => { if (x.key === 'Escape' && d.on) { x.preventDefault(); x.stopPropagation(); end(false); } }]]; for (const [t, f] of on) listen(window, t, f, true);
}
function stepSection(id, by) { const ids = $$('.gx-g', ui.groups).map(g => g.dataset.id), i = ids.indexOf(id), j = i + by; if (j < 0 || j >= ids.length) return; ids.splice(j, 0, ids.splice(i, 1)[0]); saveOrder(ids); }
function model() {
  followNames(); const list = listNow(); learn(list); if (!gKind) gKind = S.groupKind === 'groups' ? 'groups' : 'people';
  const here = new Set(list.map(x => x.name)); // groups further down WhatsApp's list are known from its store
  for (const [name, k] of [...kinds()].sort((a, b) => b[1].t - a[1].t)) if (k.group && !k.old && !here.has(name)) { known2.set(name, { src: '', ...known2.get(name), name, n: k.n }); if (gKind === 'groups' && !known2.get(name).src) groupPic(name, k); }
  const arch = [...kinds()].filter(([, k]) => k.old).sort((a, b) => b[1].t - a[1].t), away = new Set(arch.map(x => x[0]));
  for (const [name, k] of arch) { known2.set(name, { src: '', ...known2.get(name), name, n: k.n }); if ((k.group ? 'groups' : 'people') === gKind && !known2.get(name).src) groupPic(name, k); }
  // a section made for one kind hides under the other button; anyone of the other kind left in it goes back to the rest
  const groups = groupsOf().map(g => ({ ...g, people: g.people.filter(n => !g.kind || (kindOf(n) || g.kind) === g.kind) })), inGroup = new Set(groups.flatMap(g => g.people));
  const order = new Map([...known2.keys()].map((n, i) => [n, i]));
  const twin = new Set(); { const s = new Map(); for (const x of list) { if (s.has(x.name) && s.get(x.name) !== x.src) twin.add(x.name); s.set(x.name, x.src); } }
  twinNames = twin;
  const person = n => ({ name: n, src: '', n: 0, ...(known2.get(n) || {}) });
  const out = groups.map(g => ({ ...g, list: g.people.map(person) }));
  const first = list.filter(x => (!inGroup.has(x.name) || twin.has(x.name)) && !away.has(x.name)), have = new Set(first.map(x => x.name));
  out.push({ id: REST, icon: 'rest', people: [], list: [...first, ...[...known2.values()].filter(x => (!idSeen.has(x.name) || kindMap.has(x.name)) && !have.has(x.name) && !inGroup.has(x.name) && !away.has(x.name)).sort((a, b) => order.get(a.name) - order.get(b.name))] });
  if (arch.length) out.push({ id: ARCH, icon: 'archive', people: [], list: arch.map(x => person(x[0])) });
  { const o = orderOf(out.map(g => g.id)); out.sort((a, b) => o.indexOf(a.id) - o.indexOf(b.id)); }
  const count = { groups: 0, people: 0 }; for (const g of out) if (g.id !== ARCH) for (const p of g.list) count[kindOf(p.name) || gKind] += p.n;
  for (const g of out) { g.list = g.list.filter(p => ofKind(p.name)).slice(0, 90); g.n = g.list.reduce((a, p) => a + p.n, 0); }
  const shown = out.filter(g => !g.kind || g.kind === gKind); shown.n = count; return shown;
}
function drawGroups(force) {
  if (!accOk) return; // whose sections these are is not known yet
  if (!ui.groups) return; if (gDrag && (gDrag.on || gDrag.el.classList.contains('gx-drop'))) return; // he is holding a section: it is drawn again when he lets go
  const root = document.documentElement, on = groupsOn() && !!document.getElementById('side');
  if (root.classList.contains('gx-groups') !== on) { root.classList.toggle('gx-groups', on); if (on) play(ui.groups, [{ opacity: 0, transform: 'translateX(-40px)' }, { opacity: 1, transform: 'none' }], { duration: 360 }); play($('#app'), [{ opacity: .3 }, { opacity: 1 }], { duration: 260 }); queueTag(); window.dispatchEvent(new Event('resize')); }
  ui.tList.classList.toggle('on', S.layout === 'list');
  if (!on) { gSig = ''; liveEdge(); return; }
  const m = model();
  if (!gOpen || !m.some(g => g.id === gOpen)) gOpen = m.some(g => g.id === S.groupOpen) ? S.groupOpen : ((m.find(g => g.list.length) || m[0]).id);
  const now = gBusy || (chatOpen() ? chatTitle() : '');
  const sig = JSON.stringify([liveSig(), gKind, m.n, gOpen, now, twinSrc, !!archiveRow(), archiveCount(), gBusy, gPick && gPick.id, S.hidePreviews, S.quiet, m.map(g => [g.id, g.name, g.icon, g.list.map(p => [p.name, p.src, p.n])])]);
  if (!force && sig === gSig) return;
  if (!force && performance.now() < gMoveEnd) { clearTimeout(gLate); gLate = setTimeout(drawGroups, gMoveEnd - performance.now() + 30); return; }
  gSig = sig; if (!window.__gxShown) window.__gxShown = Math.round(performance.now()); const snap = snapGroups();
  const old = ui.groups.querySelector('.gx-gbody'), top = old && old.dataset.id === gOpen ? old.scrollTop : 0, ol = ui.groups.querySelector('.gx-gplist'), ltop = ol ? ol.scrollTop : 0;
  const focused = document.activeElement && ui.groups.contains(document.activeElement) ? document.activeElement.dataset.key : '';
  setKids(ui.groups, kindBar(m), liveAway(m), m.map(g => {
    const open = g.id === gOpen;
    const head = h('button', { class: 'gx-ghead', 'data-key': 'g:' + g.id, 'aria-expanded': String(open), title: tr2('اسحبه لفوق أو لتحت عشان تغيّر مكانه', 'Drag it up or down to move it'), onpointerdown: e => grabSection(e, g.id), onkeydown: e => { if (e.altKey && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); stepSection(g.id, e.key === 'ArrowUp' ? -1 : 1); } }, onclick: () => { if (performance.now() - gDragged > 250) openGroup(g.id); }, oncontextmenu: e => { e.preventDefault(); if (!isOurs(g.id)) sectionBox(g.id, e.clientX, e.clientY); } }, icon(ICONS[g.icon] ? g.icon : 'rest'), h('span', null, h('bdi', null, groupTitle(g))),
      open ? null : h('div', { class: 'gx-gfaces' }, g.list.slice(0, 3).map(p => faceEl(p.name, p.src, 30))), g.n ? h('b', { class: 'gx-gn' }, g.n > 99 ? '99+' : String(g.n)) : null);
    return h('section', { class: 'gx-g' + (open ? ' on' : ''), 'data-id': g.id }, head, open && !isOurs(g.id) ? h('button', { class: 'gx-gedit', 'data-key': 'e:' + g.id, 'aria-label': tr2('عدّل المربع', 'Edit the section'), title: tr2('عدّل المربع', 'Edit the section'), onclick: e => { const r = e.currentTarget.getBoundingClientRect(); sectionBox(g.id, r.left, r.bottom + 6); } }, icon('spen')) : null, open ? h('div', { class: 'gx-gbody' + (gPick && gPick.id === g.id ? ' pick' : ''), 'data-id': g.id }, gPick && gPick.id === g.id ? pickBody(g) : gridOf(g, now)) : liveRows(g.list));
  })); liveIn();
  const body = ui.groups.querySelector('.gx-gbody'); if (body) body.scrollTop = top;
  moveGroups(snap);
  const nl = ui.groups.querySelector('.gx-gplist'); if (nl) nl.scrollTop = ltop;
  if (gPick) { const i = ui.groups.querySelector('.gx-gfind'); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange(gPick.at, gPick.at); } }
  else if (focused) { const f = $$('[data-key]', ui.groups).find(x => x.dataset.key === focused); if (f) f.focus({ preventScroll: true }); }
}
function openGroup(id) { if (gOpen === id) return; gOpen = id; gPick = null; closeMenu(); drawGroups(true); set({ groupOpen: id }); }
function quietButton(name) {
  const q = isQuiet(name), t = q ? tr2('ساكت: دوس عشان يظهرلك برّه تاني', 'Silenced: press to show it outside again') : tr2('سكّته: ما يظهرليش برّه لما يبعت', 'Silence: show nothing outside');
  return h('button', { class: 'gx-pbell' + (q ? ' on' : ''), 'data-key': 'q:' + name, 'aria-pressed': String(q), 'aria-label': t, title: t, onclick: e => { e.stopPropagation(); setQuiet(name, !isQuiet(name)); }, onkeydown: e => e.stopPropagation() }, icon(q ? 'belloff' : 'bell'));
}
function gridOf(g, now) {
  const tiles = g.list.map(p => Object.assign(h('div', { class: 'gx-p' + (p.name === now && (!twinNames.has(p.name) || p.src === twinSrc) ? ' sel' : '') + (p.name === gBusy ? ' busy' : ''), role: 'button', tabindex: '0', title: p.name, 'data-key': 'p:' + p.name,
    onclick: () => goPerson(p), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goPerson(p); } }, oncontextmenu: e => { e.preventDefault(); personMenu(p, g, e.clientX, e.clientY); } },
    h('div', { class: 'gx-pf' }, faceEl(p.name, p.src, 54), p.n ? h('b', { class: 'gx-gn' }, p.n > 99 ? '99+' : String(p.n)) : null),
    h('span', { dir: 'auto' }, p.name),
    h('button', { class: 'gx-pmore', tabindex: '-1', 'aria-label': tr2('انقله أو شيله', 'Move or remove'), onclick: e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); personMenu(p, g, r.left, r.bottom + 4); } }, icon('dots')),
    quietButton(p.name)), { gxP: p }));
  const extra = (ic, label, run, key, n) => h('button', { class: 'gx-p gx-padd', 'data-key': key, onclick: run }, h('div', { class: 'gx-pf' }, h('i', { class: 'gx-face add' }, icon(ic)), n ? h('b', { class: 'gx-gn' }, String(n)) : null), h('span', null, label));
  return [g.id === ARCH && !g.list.length ? h('p', { class: 'gx-gempty' }, gKind === 'groups' ? tr2('مفيش جروبات في الأرشيف.', 'No archived groups.') : tr2('مفيش ناس في الأرشيف.', 'No archived people.')) : !isOurs(g.id) && !g.list.length ? h('p', { class: 'gx-gempty' }, gKind === 'groups' ? tr2('لسه مفيش جروبات هنا. دوس ضيف واختار.', 'No groups here yet. Press Add and choose.') : tr2('لسه مفيش حد هنا. دوس ضيف واختار الناس.', 'Nobody here yet. Press Add and choose people.')) : null,
    h('div', { class: 'gx-ggrid' }, tiles, isOurs(g.id) ? null : extra('plus', tr2('ضيف', 'Add'), () => { gPick = { id: g.id, q: '', at: 0, found: [] }; drawGroups(true); }, 'x:add'))];
}
function setLayout(l) { closeMenu(); gPick = null; S = { ...S, layout: l }; drawGroups(true); set({ layout: l }); }

// ---- opening someone. While it opens the old chat cannot take typing.
async function goPerson(p) {
  if (sending) return toast(tr2('استنى لما الإرسال يخلص.', 'Wait until sending ends.'), { error: true });
  if (locked) return; if (hold && !holdGiving) holdMini(); // he looks at a chat while the box keeps his file
  const run = ++gRun, root = document.documentElement, isTwin = twins(p.name);
  closeLib(); if (!isTwin && chatTitle() === p.name) { chatEnd(); const b = composeBox(); if (b) b.focus(); return true; }
  if (isTwin) twinSrc = p.src;
  gBusy = p.name; root.classList.add('gx-opening'); if (document.activeElement) document.activeElement.blur(); drawGroups();
  let ok = false;
  try {
    if (isTwin) { // two chats with one name: the exact row he clicked, told apart by the picture
      const c = cells().find(x => cellName(x) === p.name && cellPic(x) === p.src); if (c) { realClick(c); await sleep(700); ok = chatTitle() === p.name; }
    } else ok = await openChatByName(p.name);
  } catch (e) { logErr('goPerson', e); }
  if (run !== gRun) return;
  gBusy = ''; root.classList.remove('gx-opening');
  if (ok) { chatIn(); watchMain(); endTitle = chatTitle(); chatEnd(); queueMat(); const b = composeBox(); if (b) b.focus(); } else toast(tr2(`ماعرفتش أفتح شات «${p.name}».`, `Could not open “${p.name}”.`), { error: true, ms: 6000 });
  drawGroups(true); return ok;
}

// ---- who is in which group
function putIn(name, id) { // id '' = the rest
  if (id && twins(name)) { toast(tr2(`فيه أكتر من شات اسمه «${name}»، فمش هقدر أفرّق بينهم في مجموعة.`, `More than one chat is called “${name}”, so it cannot go in a group.`), { error: true, ms: 7000 }); return; }
  const groups = groupsOf().map(g => ({ ...g, people: g.people.filter(n => n !== name) }));
  const g = groups.find(x => x.id === id); if (g) g.people.push(name);
  S = { ...S, groups }; drawGroups(true); set({ groups });
}
function closeMenu() { if (ui.gmenu) ui.gmenu.classList.remove('on'); }
function personMenu(p, g, x, y) {
  const item = (ic, label, run) => h('button', { onclick: () => { closeMenu(); run(); } }, icon(ic), h('span', null, label));
  setKids(ui.gmenu, h('b', null, h('bdi', null, p.name)),
    groupsOf().filter(o => o.id !== g.id && (!o.kind || o.kind === gKind)).map(o => item(ICONS[o.icon] ? o.icon : 'rest', tr2(`انقله لـ «${o.name}»`, `Move to “${o.name}”`), () => putIn(p.name, o.id))),
    !isOurs(g.id) ? item('x', tr2('شيله من المجموعة', 'Take out of the group'), () => putIn(p.name, '')) : null,
    item('bubble', tr2('افتحه فقاعة', 'Open as a bubble'), async () => ipcRenderer.invoke('x:bubble-this', { name: p.name, pic: faces[p.name] || await picData(p.src) })));
  ui.gmenu.classList.add('on'); play(ui.gmenu, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, offset: .3 }, { opacity: 1, transform: 'none' }], { duration: 400, easing: SPRING });
  const w = ui.gmenu.offsetWidth, hh = ui.gmenu.offsetHeight;
  ui.gmenu.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'; ui.gmenu.style.top = Math.max(50, Math.min(y, innerHeight - hh - 8)) + 'px';
}

// ---- his own sections: a new one, or a change to one he has
const SEC_ICONS = ['work', 'pals', 'home', 'sstar', 'sheart', 'scam', 'sbag', 'scap'];
const SEC_WORDS = { work: ['شغل', 'Work'], pals: ['صحاب', 'Friends'], home: ['بيت', 'Home'], sstar: ['نجمة', 'Star'], sheart: ['قلب', 'Heart'], scam: ['كاميرا', 'Camera'], sbag: ['شنطة', 'Bag'], scap: ['دراسة', 'Study'] };
let secOn = null;
function closeSection() { if (!secOn) return; secOn = null; ui.secbox.classList.remove('on'); }
function sectionBox(id, x, y) {
  if (locked) return; if (secOn && !id && !secOn.id) return closeSection();
  closeMenu(); const g = groupsOf().find(o => o.id === id); secOn = { id: g ? id : '', icon: g ? g.icon : 'sstar', kind: g ? g.kind || '' : gKind || 'people', sure: false };
  const name = h('input', { class: 'gx-input', maxlength: '24', dir: 'auto', spellcheck: 'false', value: g ? g.name : '', placeholder: tr2('اسم المربع، مثلًا: ترو تد', 'Name of the section'), oninput: () => note(''), onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); save(); } } });
  const msg = h('p', { class: 'gx-secmsg' }), note = t => { msg.textContent = t; };
  const pick = (box, of) => $$('button', box).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === secOn[of])));
  const kindsBox = h('div', { class: 'gx-seckinds' }, [['groups', 'pals', tr2('جروبات', 'Groups')], ['people', 'person', tr2('ناس', 'People')], ['', 'rest', tr2('الاتنين', 'Both')]].map(([v, ic, l]) => h('button', { 'data-v': v, onclick: () => { secOn.kind = v; pick(kindsBox, 'kind'); } }, icon(ic), h('span', null, l))));
  const iconsBox = h('div', { class: 'gx-secicons' }, SEC_ICONS.map(v => h('button', { 'data-v': v, 'aria-label': tr2(...SEC_WORDS[v]), onclick: () => { secOn.icon = v; pick(iconsBox, 'icon'); } }, icon(v))));
  const save = () => {
    const n = name.value.trim().replace(/\s+/g, ' '); if (!n) { note(tr2('اكتب اسم المربع الأول.', 'Write a name first.')); name.focus(); return; }
    if ([...groupsOf().filter(o => o.id !== secOn.id).map(o => o.name), groupTitle({ id: REST }), groupTitle({ id: ARCH })].some(o => o.toLowerCase() === n.toLowerCase())) { note(tr2('فيه مربع بالاسم ده، اختار اسم تاني.', 'There is a section with that name.')); name.focus(); return; }
    const { kind, icon: ic } = secOn, groups = groupsOf(), to = secOn.id || 's' + Date.now().toString(36), old = groups.find(o => o.id === to); if (old) Object.assign(old, { name: n, icon: ic, kind }); else groups.push({ id: to, name: n, icon: ic, kind, people: [] });
    closeSection(); if (kind && kind !== gKind) { gKind = kind; ui.groups.textContent = ''; }
    gOpen = to; gPick = old ? null : { id: to, q: '', at: 0, found: [] }; S = { ...S, groups, groupOpen: to, groupKind: gKind, layout: 'groups' }; drawGroups(true); set({ groups, groupOpen: to, groupKind: gKind, layout: 'groups' });
    const s = $('.gx-g.on', ui.groups); if (s) s.scrollIntoView({ block: 'nearest' });
  };
  const wipe = g && h('button', { class: 'gx-act gx-secdel', onclick: () => {
    if (!secOn.sure) { secOn.sure = true; wipe.textContent = tr2('متأكد؟ دوس تاني', 'Sure? Press again'); note(tr2('الشات نفسه مش هيتمسح، اللي فيه هيرجعوا للباقي.', 'No chat is deleted; they go back to the rest.')); return; }
    const groups = groupsOf().filter(o => o.id !== secOn.id); closeSection(); gOpen = groups.length ? groups[0].id : REST; gPick = null; S = { ...S, groups, groupOpen: gOpen }; drawGroups(true); set({ groups, groupOpen: gOpen });
  } }, tr2('امسح المربع', 'Delete'));
  setKids(ui.secbox, h('b', null, g ? tr2('عدّل المربع', 'Edit the section') : tr2('مربع جديد', 'New section')), name, h('small', null, tr2('هيبقى فيه إيه؟', 'What goes in it?')), kindsBox, h('small', null, tr2('الأيقونة', 'Icon')), iconsBox, msg,
    h('div', { class: 'gx-secend' }, wipe, h('button', { class: 'gx-act primary', onclick: save }, g ? tr2('احفظ', 'Save') : tr2('ضيف المربع', 'Add'))));
  pick(kindsBox, 'kind'); pick(iconsBox, 'icon'); ui.secbox.classList.add('on');
  const r = ui.tNewSec.getBoundingClientRect(), w = ui.secbox.offsetWidth, hh = ui.secbox.offsetHeight; if (x === undefined) { x = r.right - w; y = r.bottom + 10; }
  ui.secbox.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'; ui.secbox.style.top = Math.max(50, Math.min(y, innerHeight - hh - 8)) + 'px';
  play(ui.secbox, [{ opacity: 0, transform: 'translateY(-10px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: SPRING }); name.focus();
}

// ---- choosing people for a group
let pickTimer = 0, pickBusy = false;
function pickBody(g) {
  const box = h('div', { class: 'gx-gplist' });
  const input = h('input', { class: 'gx-input gx-gfind', value: gPick.q, placeholder: gKind === 'groups' ? tr2('دوّر على جروب…', 'Search a group…') : tr2('دوّر على اسم…', 'Search a name…'), spellcheck: 'false',
    oninput: e => { gPick.q = e.target.value; gPick.at = e.target.selectionStart; gPick.found = []; fillPick(box, g.id); clearTimeout(pickTimer); if (gPick.q.trim().length > 1) pickTimer = setTimeout(pickDeep, 500); },
    onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); gPick = null; drawGroups(true); } } });
  fillPick(box, g.id);
  return h('div', { class: 'gx-gpick' }, h('div', { class: 'gx-gptop' }, input, h('button', { class: 'gx-act primary small', onclick: () => { gPick = null; drawGroups(true); } }, tr2('تمام', 'Done'))), box);
}
function fillPick(box, id) {
  const q = gPick.q.trim().toLowerCase(), have = new Set(), rows = [];
  for (const x of [...known2.values(), ...gPick.found]) if (!have.has(x.name) && ofKind(x.name) && (!q || x.name.toLowerCase().includes(q))) { have.add(x.name); rows.push(x); }
  setKids(box, rows.slice(0, 80).map(x => {
    const at = groupOfPerson(x.name), here = at && at.id === id;
    return h('button', { class: 'gx-gpr' + (here ? ' on' : ''), 'aria-pressed': String(!!here), 'data-key': 'k:' + x.name, onclick: () => { known2.has(x.name) || known2.set(x.name, { ...x, n: 0 }); putIn(x.name, here ? '' : id); } },
      faceEl(x.name, x.src, 34), h('span', { dir: 'auto' }, x.name), at && !here ? h('small', null, h('bdi', null, at.name)) : null, here ? icon('check') : null);
  }), rows.length ? null : h('p', { class: 'gx-note' }, q.length > 1 && !gPick.done ? tr2('بدوّر…', 'Searching…') : gKind === 'groups' ? tr2('مفيش جروب بالاسم ده.', 'No group by that name.') : tr2('مفيش حد بالاسم ده.', 'Nobody by that name.')));
}
async function pickDeep() { // people who are not in the visible part of the list: WhatsApp's own search finds them
  if (pickBusy || sending || !gPick) return; pickBusy = true;
  const q = gPick.q.trim(), mine = gPick; mine.done = false;
  try {
    await typeSearch(q); await sleep(1100);
    const f = listNow().filter(x => x.name.toLowerCase().includes(q.toLowerCase()));
    await typeSearch('');
    if (gPick !== mine) return;
    const i = ui.groups.querySelector('.gx-gfind'); if (i) { i.focus(); i.setSelectionRange(mine.at, mine.at); }
    if (q === mine.q.trim()) { mine.found = f; mine.done = true; const b = ui.groups.querySelector('.gx-gplist'); if (b) fillPick(b, mine.id); }
  } finally { pickBusy = false; if (gPick === mine && mine.q.trim() !== q && mine.q.trim().length > 1) pickDeep(); }
}

// ---- the search box on top also finds people
function peopleCommands(q) {
  if (!q) return [];
  const out = [...known2.values()].filter(x => x.name.toLowerCase().includes(q)).slice(0, 8).map(x => ({ label: x.name, icon: 'rest', hint: tr2('شات', 'Chat'), run: () => goPerson(x) }));
  out.push({ label: tr2(`دوّر في واتساب عن «${q}»`, `Search WhatsApp for “${q}”`), icon: 'search', run: () => { setLayout('list'); setTimeout(() => typeSearch(q), 250); } });
  return out;
}
// the list tells us when it changes (scanUnread); this is only for the open chat's name and as a safety net
let gTick = 0, gTitle = '';
setInterval(() => { if (!ui.groups || document.hidden) return; watchMain(); libPlace(); voiceScan(); const t = chatOpen() ? chatTitle() : ''; if (t !== gTitle || !(++gTick % 6)) { gTitle = t; drawGroups(); } }, 900);


// which of WhatsApp's empty layers draw lines or backgrounds: tags and sizes only
function layersNow() {
  const out = [];
  for (const e of $$('#app *')) {
    if (e.closest('#side, #main') || !e.offsetWidth || e.offsetHeight < 60) continue;
    const c = getComputedStyle(e), b = e.getBoundingClientRect();
    if (b.width < 200 && b.height < 300) continue;
    const line = ['Left', 'Right', 'Top', 'Bottom'].filter(k => parseFloat(c['border' + k + 'Width']) > 0 && !/, 0\)$|transparent/.test(c['border' + k + 'Color'])).map(k => k[0] + c['border' + k + 'Color']);
    const fill = !/, 0\)$|transparent/.test(c.backgroundColor);
    const own = [...e.classList].filter(x => /^gx-/.test(x)).join('.');
    if (line.length || fill || c.boxShadow !== 'none' || own || e.parentElement.classList.contains('gx-clear') || e.parentElement.id === 'app') out.push([e.tagName, own, e.getAttribute('data-testid') || '', [b.left, b.top, b.width, b.height].map(Math.round).join(','), line.join(' '), fill ? c.backgroundColor : '', c.boxShadow === 'none' ? '' : 'shadow', c.pointerEvents, e.childElementCount, c.position, c.zIndex].join('|'));
  }
  return out.slice(0, 60);
}



// checks only: the archive section under both buttons; opens one archived chat with nothing unread. Counts only.
// how the small buttons stand on a tile: the least room between each and the round picture (its real edge), and how many share a spot
function corners() {
  const v = []; for (const t of $$('.gx-g.on .gx-p:not(.gx-padd)', ui.groups)) { const f = $('.gx-face', t).getBoundingClientRect(), T = t.getBoundingClientRect(), cx = f.left + f.width / 2, cy = f.top + f.height / 2; for (const k of ['.gx-pmore', '.gx-pbell']) { const q = $(k, t).getBoundingClientRect(), x = Math.max(q.left, Math.min(cx, q.right)), y = Math.max(q.top, Math.min(cy, q.bottom)); v.push([k === '.gx-pmore' ? 'dots' : 'bell', Math.round(Math.hypot(cx - x, cy - y) - f.width / 2), Math.round(q.left - T.left), Math.round(T.right - q.right), Math.round(q.top - T.top)].join()); } }
  return [...new Set(v)];
}
