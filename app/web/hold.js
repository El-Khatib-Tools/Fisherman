// A file dragged in from outside: the newest chats beside a box that keeps the file for a moment. From either one it goes to a person; he presses Send himself.
Object.assign(ICONS, {
  hbox: ['M4 13l2.500-8h11L20 13v6H4z', 'M4 13h5l1.500 2.500h3L15 13h5'],
  hdown: ['M12 4v11', 'M7 10.500l5 5 5-5', 'M5 20h14'], heye: ['M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z', 'M12 9.200a2.800 2.800 0 1 0 0 5.600a2.800 2.800 0 0 0 0-5.600z'],
  hmic: ['M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z', 'M5.500 11a6.500 6.500 0 0 0 13 0', 'M12 17.500V21'], hpen: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3']
});

// ---- the name of a file before it goes
const extOf = n => (/\.[A-Za-z0-9]{1,8}$/.exec(n) || [''])[0];
const renamed = (f, base) => { const e = extOf(f.name), n = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().replace(/\.+$/, ''); return !n || n + e === f.name ? f : new File([f], n + e, { type: f.type, lastModified: f.lastModified }); };
// press the name to change it; files is the very list that will be sent
function nameChip(files, i, again) {
  const f = files[i], e = extOf(f.name), base = f.name.slice(0, f.name.length - e.length);
  const chip = h('button', { class: 'gx-fname', dir: 'ltr', title: tr2('دوس عشان تغيّر الاسم', 'Press to change the name'), onclick: ev => {
    ev.stopPropagation(); let over = false;
    const end = ok => { if (over) return; over = true; if (ok) files[i] = renamed(f, inp.value); again(); };
    const inp = h('input', { class: 'gx-input', dir: 'auto', spellcheck: 'false', value: base, 'aria-label': tr2('اسم الملف', 'File name'), onkeydown: k => { k.stopPropagation(); if (k.isComposing) return; if (k.key === 'Enter') { k.preventDefault(); end(true); } else if (k.key === 'Escape') { k.preventDefault(); end(false); } }, onblur: () => end(true), onclick: k => k.stopPropagation() });
    const box = h('span', { class: 'gx-fname edit', dir: 'ltr', onpointerdown: k => k.stopPropagation() }, inp, e ? h('code', null, e) : null); chip.replaceWith(box); inp.focus(); inp.select();
  }, onpointerdown: ev => ev.stopPropagation() }, icon('hpen'), h('bdi', null, f.name), h('small', null, h('bdi', null, fmtSize(f.size))));
  return chip;
}

// ---- a place on the window with nothing under it. Everything he can see in the chat is measured; the free place nearest to the middle wins
function chatRegion() {
  const W = innerWidth, H = innerHeight, root = document.documentElement, top = root.classList.contains('gx-pop') ? 38 : 50; let l = 0;
  if (!root.classList.contains('gx-pop') && !root.classList.contains('gx-mini')) { const s = root.classList.contains('gx-groups') ? ui.groups : $('#side'); if (s) l = Math.max(0, Math.min(W * .6, s.getBoundingClientRect().right)); }
  return { l: l + 8, t: top, r: W - 8, b: H - 8 };
}
function thingsIn(R, skip) {
  const out = [], area = (R.r - R.l) * (R.b - R.t);
  { const p = recOn || barPill(); if (p && p.isConnected) { const q = p.getBoundingClientRect(); if (q.width) for (let i = 0; i < 4; i++) out.push([q.left, q.top, q.right, q.bottom]); } } // the bar he writes in counts most, also behind the grey of an open panel
  for (const e of document.querySelectorAll('[data-gx], button, [role="button"], img, canvas, video, input, textarea, [contenteditable="true"], .gx-panel, #gx-plus, #gx-em, #gx-edfan .gx-edf, #main header, #main span, #main p, [data-testid^="drawer"] span, [data-testid^="drawer"] p')) {
    if (skip && (skip === e || skip.contains(e))) continue; if (/^(SPAN|P)$/.test(e.tagName) && (e.children.length || !e.textContent.trim())) continue;
    const q = e.getBoundingClientRect(), l = Math.max(q.left, R.l), t = Math.max(q.top, R.t), r = Math.min(q.right, R.r), b = Math.min(q.bottom, R.b); if (r - l < 3 || b - t < 3 || (r - l) * (b - t) > area * .55) continue;
    const hit = document.elementFromPoint((l + r) / 2, (t + b) / 2); if (hit && !(e === hit || e.contains(hit) || hit.contains(e)) && !(skip && skip.contains(hit))) continue; // under something else
    out.push([l, t, r, b]);
  }
  return out;
}
function clearSpot(w, hh, skip, low) { // low: the free place nearest to the bottom
  const R = chatRegion(), T = thingsIn(R, skip), cx = (R.l + R.r) / 2, cy = (R.t + R.b) / 2, pad = 10; let best = null;
  const xs = Math.max(0, R.r - R.l - w), ys = Math.max(0, R.b - R.t - hh);
  for (let i = 0; i <= 16; i++) for (let j = 0; j <= 24; j++) {
    const l = R.l + xs * i / 16, t = R.t + ys * j / 24; let over = 0;
    for (const [a, b, c, d] of T) { const x = Math.min(l + w + pad, c) - Math.max(l - pad, a), y = Math.min(t + hh + pad, d) - Math.max(t - pad, b); if (x > 0 && y > 0) over += x * y; }
    const far = low ? (R.b - t - hh) * 2 + Math.abs(l + w / 2 - cx) * .5 : Math.hypot(l + w / 2 - cx, t + hh / 2 - cy), cost = over * 4 + far; if (!best || cost < best.cost) best = { l, t, over: Math.round(over), cost };
  }
  return best;
}
// ---- the notices: a small panel that pops where nothing is
let toastWatch = 0;
function toastPlace(first) {
  const host = $('#gx-toasts'); if (!host || !host.children.length) return; const w = host.offsetWidth, hh = host.offsetHeight, s = clearSpot(w, hh, host, true); if (!s) return;
  if (!first && host.gxAt) { const now = clearCost(host.gxAt.l, host.gxAt.t, w, hh, host); if (now <= s.over + 60) return; } // it is fine where it is
  host.style.transition = first ? 'none' : ''; host.style.left = Math.round(s.l) + 'px'; host.style.top = Math.round(s.t) + 'px'; host.gxAt = s;
}
function clearCost(l, t, w, hh, skip) { const R = chatRegion(); if (l < R.l - 2 || t < R.t - 2 || l + w > R.r + 2 || t + hh > R.b + 2) return 1e9; let o = 0; for (const [a, b, c, d] of thingsIn(R, skip)) { const x = Math.min(l + w, c) - Math.max(l, a), y = Math.min(t + hh, d) - Math.max(t, b); if (x > 0 && y > 0) o += x * y; } return o; }

// ---- the box and the newest chats
let hold = null; // { files, live: a file is over the window right now, mini: only the box is left }
let holdGiving = false;
const holdOn = () => !!hold;
function holdPeople() {
  const m = kinds(true); if (!m.size) return listNow();
  const l = [...m].filter(([n, k]) => !k.old && (!k.id || !k.id.server || /^(g\.us|c\.us|lid)$/.test(k.id.server))).sort((a, b) => b[1].t - a[1].t), out = [], done = new Set();
  for (const [n, k] of l) { if (done.has(n)) continue; done.add(n); if (twinNames.has(n)) { out.push(...listNow().filter(x => x.name === n)); continue; } const x = known2.get(n); out.push({ name: n, src: (x && x.src) || '', group: k.group }); if (out.length >= 60) break; }
  return out;
}
function buildHold() {
  ui.hlist = h('div', { class: 'gx-hlist' }); ui.hbox = h('div', { class: 'gx-hbox', onpointerdown: holdGrab }); ui.hhere = h('div', { class: 'gx-hhere' });
  ui.hold = h('div', { id: 'gx-hold', dir: DIR(), onclick: e => { if (e.target === ui.hold && hold && !hold.live) hold.files.length && chatOpen() ? holdMini() : holdClose(); } },
    h('div', { class: 'gx-hrec' }, h('header', null, h('b', null, tr2('آخر الشاتات', 'Newest chats')), h('small', null, tr2('سيب الملف على اسم', 'Drop on a name'))), ui.hlist), h('div', { class: 'gx-hside' }, ui.hbox, ui.hhere));
  ui.dz = h('div', { id: 'gx-dz', dir: DIR() }); ui.hghost = h('div', { id: 'gx-hghost' });
  listen(window, 'keydown', e => { if (e.key !== 'Escape' || !hold || locked || ui.drop.classList.contains('on')) return; e.preventDefault(); e.stopImmediatePropagation(); if (holdDrag) holdLet(false); else holdClose(); }, true);
  listen(window, 'resize', () => { if (hold) holdPlace(); });
  return [ui.hold, ui.dz, ui.hghost];
}
function holdRows() {
  setKids(ui.hlist, holdPeople().map(p => { const at = groupOfPerson(p.name), b = h('button', { class: 'gx-hr', onclick: () => { if (hold && hold.files.length) holdGive(p, hold.files); } }, faceEl(p.name, p.src, 44), h('span', null, h('b', null, h('bdi', null, p.name)), at ? h('small', null, h('bdi', null, at.name)) : p.group ? h('small', null, tr2('جروب', 'Group')) : null)); b.gxP = p; return b; }));
}
const holdUrls = []; const holdFree = () => { for (const u of holdUrls.splice(0)) URL.revokeObjectURL(u); };
function holdDraw() {
  const F = hold.files; holdFree();
  const thumb = f => { if (/^image\//.test(f.type) && isMedia(f)) { const u = URL.createObjectURL(f); holdUrls.push(u); return h('img', { src: u, draggable: 'false' }); } return h('i', null, (extOf(f.name).slice(1) || '?').slice(0, 4).toUpperCase()); };
  setKids(ui.hbox, F.length ? [h('div', { class: 'gx-hstack' }, F.slice(0, 3).map(thumb), F.length > 1 ? h('em', null, String(F.length)) : null),
    h('div', { class: 'gx-hnames' }, F.slice(0, hold.mini ? 1 : 3).map((f, i) => nameChip(F, i, holdDraw))),
    h('small', null, hold.mini ? tr2('اسحبه على أي حد', 'Drag it onto anyone') : tr2('امسكه واسحبه على أي حد: من هنا أو من الشغل والصحاب', 'Drag it onto anyone, here or in your sections')),
    h('button', { class: 'gx-hx', 'aria-label': tr2('شيل الملف', 'Remove'), onpointerdown: e => e.stopPropagation(), onclick: holdClose }, icon('x')),
    hold.mini && chatOpen() ? h('button', { class: 'gx-act primary small', onpointerdown: e => e.stopPropagation(), onclick: () => { const f = hold.files; holdEnd(); offerHeld(f); } }, tr2('للشات ده', 'To this chat')) : null]
    : [h('div', { class: 'gx-hico' }, icon('hbox')), h('b', null, tr2('سيبه هنا شوية', 'Leave it here')), h('small', null, tr2('ولف براحتك لحد ما تلاقي الشخص', 'and look for the person'))]);
  const here = chatOpen() && !hold.mini, one = (k, ic, l) => h('div', { class: 'gx-tile gx-htile', 'data-kind': k, role: 'button', tabindex: '0', onclick: () => { if (!hold || !hold.files.length) return; const f = hold.files; holdEnd(); sendFiles(f, k); } }, icon(ic), h('b', null, l));
  setKids(ui.hhere, here ? [h('small', null, tr2('للشات المفتوح: ', 'To the open chat: '), h('bdi', null, chatTitle())), h('div', null, one('document', 'doc', tr2('كملف', 'As a file')), one('media', 'image', tr2('كصورة أو فيديو', 'As a photo or video')))] : []);
  ui.hold.classList.toggle('mini', !!hold.mini); ui.hbox.classList.toggle('full', !!F.length);
}
function holdPlace() {
  const s = ui.hold.style; if (hold.mini) { s.left = '0'; s.top = '0'; s.right = s.bottom = 'auto'; const c = clearSpot(ui.hold.offsetWidth, ui.hold.offsetHeight, ui.hold); s.left = c.l + 'px'; s.top = c.t + 'px'; return; }
  const R = chatRegion(); s.left = R.l - 8 + 'px'; s.top = 'var(--gx-top)'; s.right = s.bottom = '0'; ui.hold.classList.toggle('thin', R.r - R.l < 600);
}
// a file is over the window: only a small box, wherever he lets go. The rest comes when he does
function dropBox(n) {
  const R = chatRegion(); setKids(ui.dz, h('div', { class: 'gx-hico' }, icon('hbox')), h('b', null, tr2('سيبه في أي حتة', 'Drop it anywhere')), n > 1 ? h('small', null, tr2(`${n} ملفات`, `${n} files`)) : null);
  Object.assign(ui.dz.style, { left: (R.l + R.r) / 2 + 'px', top: (R.t + R.b) / 2 + 'px' }); ui.dz.classList.add('on'); play(ui.dz, [{ opacity: 0, scale: '.5' }, { opacity: 1, offset: .35 }, { opacity: 1, scale: '1' }], { duration: 420, easing: SPRING });
}
function holdShow(files, live, n) {
  const was = ui.hold.classList.contains('on'), mini = !!(hold && (hold.live ? hold.wasMini : hold.mini)); hold = { files: [...(hold ? hold.files : []), ...(files || [])], live: !!live, mini: false, wasMini: mini };
  if (live) { ui.hold.classList.remove('on', 'mini'); return dropBox(n); } ui.dz.classList.remove('on');
  holdRows(); holdDraw(); ui.hold.classList.add('on'); holdPlace();
  if (!was) { play($('.gx-hrec', ui.hold), [{ opacity: 0, transform: 'translateY(26px) scale(.9)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 420, easing: SPRING }); play($('.gx-hside', ui.hold), [{ opacity: 0, transform: 'translateX(-34px) scale(.9)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 460, easing: SPRING, delay: 50 }); riseIn($$('.gx-hr', ui.hlist)); }
}
function holdKeep(files) { holdShow(files, false); popIn($('.gx-hstack', ui.hbox)); }
function holdMini() { if (!hold || !hold.files.length) return; hold.mini = true; holdDraw(); holdPlace(); popIn(ui.hbox); }
function holdEnd() { hold = null; holdFree(); aimStop(); ui.hold.classList.remove('on', 'mini'); ui.dz.classList.remove('on'); }
function holdClose() { if (holdDrag) holdLet(false); holdEnd(); }
// document or photo is his choice, unless he has already chosen one for everything he drops
function offerHeld(files) { if (S.dropMode === 'document' || S.dropMode === 'media') return sendFiles(files, S.dropMode); offerFiles(files); if (chooser) chooser.back = true; }
async function holdGive(p, files) {
  if (holdGiving || !files.length) return; holdGiving = true; holdEnd(); let ok = false;
  try { ok = await goPerson(p); if (ok) ok = !!(await waitFor(chatOpen, 2500, 60)); } catch (e) { logErr('holdGive', e); ok = false; } finally { holdGiving = false; }
  if (!ok) return holdShow(files); offerHeld(files);
}

// ---- where the file is: a person under it lights up, a closed section opens, the ends of a list roll
let aim = null, aimTimer = 0;
function targetAt(x, y) {
  const e = document.elementFromPoint(x, y); if (!e) return null; const p = e.closest('.gx-hr, .gx-p, .gx-lv'); if (p && p.gxP) return { el: p, p: p.gxP };
  const c = e.closest('#side [data-testid="cell-frame-container"]'); if (c && cellName(c)) return { el: c, p: { name: cellName(c), src: cellPic(c) } };
  const o = e.closest('.gx-htile, .gx-hbox'); return o ? { el: o, tile: o.dataset.kind, box: !o.dataset.kind } : null;
}
function aimAt(x, y) { if (!aim) { aim = { head: null, at: 0 }; aimTimer = setInterval(aimTick, 50); } aim.x = x; aim.y = y; aim.t = performance.now(); }
function aimStop() { clearInterval(aimTimer); aim = null; $$('.gx-hot').forEach(x => x.classList.remove('gx-hot')); }
function aimTick() {
  if (!aim) return; if (hold && hold.live && performance.now() - aim.t > 900) return dragGone();
  const t = targetAt(aim.x, aim.y), e = document.elementFromPoint(aim.x, aim.y); $$('.gx-hot').forEach(x => { if (!t || x !== t.el) x.classList.remove('gx-hot'); }); if (t && !(holdDrag && t.box)) t.el.classList.add('gx-hot');
  const s = e && e.closest('.gx-g'), k = e && e.closest('.gx-kind'), key = s && e.closest('.gx-ghead') && s.dataset.id !== gOpen ? s.dataset.id : k ? k.dataset.key : ''; if (aim.stay && Math.hypot(aim.x - aim.stay[0], aim.y - aim.stay[1]) < 22) { aim.head = null; return; } aim.stay = null; // what he opened moved the others under the pointer: nothing more until he moves
  if (key !== aim.head) { aim.head = key; aim.at = performance.now(); } else if (key && performance.now() - aim.at > 380) { aim.head = null; aim.stay = [aim.x, aim.y]; if (key.startsWith('t:')) setKind(key.slice(2)); else openGroup(key); }
  if (key && !key.startsWith('t:')) return; // waiting on a section: the column does not roll away
  for (let q = e; q && q !== document.body; q = q.parentElement) if (q.scrollHeight > q.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(q).overflowY)) { const r = q.getBoundingClientRect(), up = aim.y - r.top, dn = r.bottom - aim.y, z = Math.min(64, r.height / 4); if (up < z) q.scrollTop -= 4 + (z - up) / 4; else if (dn < z) q.scrollTop += 4 + (z - dn) / 4; break; }
}
function dragGone() { if (!hold || !hold.live) return; if (!hold.files.length) return holdEnd(); aimStop(); const m = hold.wasMini; holdShow(null, false); if (m) holdMini(); } // what was kept before comes back as it was

// ---- the held file is taken from the box with the mouse; the wheel goes on working meanwhile
let holdDrag = null;
function holdGrab(e) {
  if (e.button || !hold || !hold.files.length || e.target.closest('button, input')) return; e.preventDefault(); const x0 = e.clientX, y0 = e.clientY;
  const move = m => {
    if (!holdDrag) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return; holdDrag = { off }; setKids(ui.hghost, $('.gx-hstack', ui.hbox).cloneNode(true)); ui.hghost.classList.add('on'); ui.hbox.classList.add('out'); document.documentElement.classList.add('gx-holding'); play(ui.hghost.firstChild, [{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 260, easing: SPRING }); }
    ui.hghost.style.translate = `${m.clientX - 34}px ${m.clientY - 34}px`; aimAt(m.clientX, m.clientY);
  }, up = m => { if (!holdDrag) return off(); const t = targetAt(m.clientX, m.clientY); holdLet(t); }, off = () => { unlisten(window, 'pointermove', move, true); unlisten(window, 'pointerup', up, true); unlisten(window, 'pointercancel', lost, true); }, lost = () => { if (holdDrag) holdLet(false); else off(); };
  listen(window, 'pointermove', move, true); listen(window, 'pointerup', up, true); listen(window, 'pointercancel', lost, true);
}
function holdLet(t) {
  const d = holdDrag; holdDrag = null; if (d) d.off(); aimStop(); document.documentElement.classList.remove('gx-holding'); ui.hbox.classList.remove('out'); const g = ui.hghost, b = ui.hbox.getBoundingClientRect(), files = hold ? hold.files : [];
  if (t && t.p && files.length) { g.classList.remove('on'); holdGive(t.p, files); return; }
  if (t && t.tile && files.length) { g.classList.remove('on'); holdEnd(); sendFiles(files, t.tile); return; }
  const r = g.getBoundingClientRect(), a = play(g, [{ transform: 'none' }, { transform: `translate(${b.left + b.width / 2 - r.left - 34}px, ${b.top + 40 - r.top}px)` }], { duration: 220 }); if (a) a.finished.then(() => g.classList.remove('on'), () => g.classList.remove('on')); else g.classList.remove('on'); // back into the box
}

// ---- the drag itself, from Explorer or a browser
const hasFiles = e => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
function setupDrop() {
  const mine = e => S.dropMode !== 'default' && hasFiles(e) && !locked, stop = e => { e.preventDefault(); e.stopPropagation(); };
  let popT = 0; const popGone = () => { clearInterval(popT); popT = 0; if (tray && !tray.files.length) trayClose(); }; let popAt = 0;
  listen(window, 'dragenter', e => { if (!mine(e)) return; stop(e); if (popOn) { popAt = performance.now(); if (!popT) { trayOpen(null); popT = setInterval(() => { if (performance.now() - popAt > 900) popGone(); }, 200); } return; } if (!hold || !hold.live) { hideChooser(); holdShow(null, true, e.dataTransfer.items.length); } aimAt(e.clientX, e.clientY); }, true);
  listen(window, 'dragleave', e => { if (!mine(e)) return; e.stopPropagation(); if (!e.relatedTarget && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= innerWidth || e.clientY >= innerHeight)) popOn ? popGone() : dragGone(); }, true);
  listen(window, 'dragover', e => {
    if (!mine(e)) return; stop(e); e.dataTransfer.dropEffect = 'copy';
    if (popOn) { popAt = performance.now(); const p = e.target.closest && e.target.closest('.gx-tpick'); for (const b of $$('.gx-tpick', ui.tray)) b.classList.toggle('hot', b === p); return; }
    if (!hold || !hold.live) holdShow(null, true, e.dataTransfer.items.length); aimAt(e.clientX, e.clientY);
  }, true);
  listen(window, 'drop', e => {
    if (!mine(e)) return; stop(e); const files = Array.from(e.dataTransfer.files);
    if (popOn) { clearInterval(popT); popT = 0; const pick = e.target.closest && e.target.closest('.gx-tpick'); if (files.length) trayOpen(files, pick ? pick.dataset.kind : S.dropMode === 'ask' ? '' : S.dropMode); else popGone(); return; }
    const t = targetAt(e.clientX, e.clientY), all = [...(hold ? hold.files : []), ...files]; aimStop(); if (!files.length) return dragGone();
    if (t && t.p) { holdEnd(); holdGive(t.p, all); } else if (t && t.tile) { holdEnd(); sendFiles(all, t.tile); }
    else if (!(t && t.box) && chatOpen() && (S.dropMode === 'document' || S.dropMode === 'media') && e.target.closest && !e.target.closest('#gx-groups, .gx-hrec')) { holdEnd(); sendFiles(all, S.dropMode); }
    else holdKeep(files);
  }, true);
}
