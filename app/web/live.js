// What people are doing now: who wrote, who is writing or recording, who saw his message. It shows on the person, and on the head of a section that is closed.
const live = new Map(); // name -> { doing: 'type' | 'rec' | '', seen: when, heard, msg: { text, t } }
const liveOf = n => { let x = live.get(n); if (!x) live.set(n, x = { doing: '', seen: 0, heard: false, msg: null }); return x; };
const LIVE_SEEN = 20000, liveStart = performance.now(); let liveAcks = 0, liveBound = false, liveRead = new Map();
const liveHush = n => { const k = kinds().get(n); return isQuiet(n) || !!(k && k.mute); };
const waName = c => String(c && (c.formattedTitle || c.name) || '').trim();
function liveMsg(name, text) { if (!name || liveHush(name) || (chatTitle() === name && chatOpen())) return; liveOf(name).msg = { text: String(text || '').slice(0, 90), t: performance.now() }; queueGroups(); }
function liveSeen(c, ack) { // 3: read, 4: listened to
  const n = waName(c); if (!n || performance.now() - liveStart < 25000 || liveHush(n) || (chatTitle() === n && chatOpen() && document.hasFocus())) return; const x = liveOf(n); if (x.seen && performance.now() - x.seen < 1500 && x.heard === (ack > 3)) return; x.seen = performance.now(); x.heard = ack > 3; queueGroups();
}
const lastOf = c => { const m = c && c.msgs; if (!m) return null; if (typeof m.last === 'function') return m.last() || null; const a = typeof m.getModelsArray === 'function' ? m.getModelsArray() : m._models; return a && a[a.length - 1] || null; };
function doingOf(p) {
  const one = s => { const t = String(s && s.type || ''); return /record/i.test(t) ? 'rec' : /typ|compos/i.test(t) ? 'type' : ''; }; let d = one(p.chatstate); if (d) return d;
  const l = p.chatstates && (typeof p.chatstates.getModelsArray === 'function' ? p.chatstates.getModelsArray() : p.chatstates._models); if (l) for (const s of l) if ((d = one(s))) return d; return '';
}
const presenceAll = () => { const C = wa('WAWebCollections'), P = (C && C.Presence) || (wa('WAWebPresenceCollection') || {}).PresenceCollection; return P && typeof P.getModelsArray === 'function' ? P.getModelsArray() : null; };
function liveLook() {
  if (document.hidden || locked) return; const C = wa('WAWebCollections'); if (!C || !C.Chat) return; let hit = false; const now = performance.now();
  if (!liveBound && C.Msg && typeof C.Msg.on === 'function') { liveBound = true; try { C.Msg.on('change:ack', m => { liveAcks++; if (m && m.id && m.id.fromMe && (m.ack === 3 || m.ack === 4)) { const c = C.Chat.get(m.id.remote); if (c) liveSeen(c, m.ack); } }); } catch (e) { logErr('ack', e); } }
  const on = new Map(); try { for (const p of presenceAll() || []) { const d = doingOf(p); if (!d) continue; const c = C.Chat.get(p.id); if (c && waName(c)) on.set(waName(c), d); } } catch (e) { logErr('presence', e); }
  for (const [n, d] of on) if (!liveHush(n) && !(liveOf(n).shy > now) && liveOf(n).doing !== d) { liveOf(n).doing = d; hit = true; }
  try { for (const c of C.Chat.getModelsArray()) { const m = lastOf(c); if (!m || !m.id || !m.id.fromMe) continue; const ck = String(c.id && c.id._serialized || c.id), id = String(m.id._serialized || m.id.id), was = liveRead.get(ck); if (was && was[0] === id && was[1] < 3 && m.ack >= 3) liveSeen(c, m.ack); if (!was || was[0] !== id || was[1] !== m.ack) liveRead.set(ck, [id, m.ack]); } } catch (e) { logErr('read', e); }
  const here = chatOpen() ? chatTitle() : '', all = kinds();
  for (const [n, x] of live) {
    if (x.doing && !on.has(n)) { if (!x.off) x.off = now; if (x.msg || now - x.off > 2600) { x.doing = ''; x.off = 0; hit = true; } } else x.off = 0; /* people stop for a second and go on */ if (x.seen && now - x.seen > LIVE_SEEN) { x.seen = 0; hit = true; }
    if (x.msg && (n === here || (now - x.msg.t > 4000 && all.has(n) && !all.get(n).n))) { x.msg = null; hit = true; } if (!x.doing && !x.seen && !x.msg && !(x.shy > now)) live.delete(n);
  }
  if (hit) queueGroups(); if (hit || live.size || edgeOn.size) liveEdge(); /* also when a window that hid them has closed */
}
const liveKind = x => x.doing || (x.msg ? 'msg' : x.seen ? 'seen' : ''), LIVE_ICON = { type: '', rec: 'hmic', msg: 'rest', seen: 'heye' };
const liveWords = (x, n, k = liveKind(x)) => { const g = kindOf(n) === 'groups'; return k === 'type' ? (g ? tr2('حد بيكتب', 'Someone is writing') : tr2('بيكتبلك', 'is writing')) : k === 'rec' ? (g ? tr2('حد بيسجل ريكورد', 'Someone is recording') : tr2('بيسجلك ريكورد', 'is recording')) : k === 'seen' ? (x.heard ? tr2('سمع الريكورد بتاعك', 'heard your voice message') : tr2('شاف رسالتك', 'saw your message')) : S.hideNotifText || S.hidePreviews || !x.msg.text ? tr2('بعتلك رسالة', 'New message') : x.msg.text; };
const liveDots = () => h('span', { class: 'gx-ldots' }, h('i'), h('i'), h('i'));
const liveBars = () => h('span', { class: 'gx-lbars' }, h('i'), h('i'), h('i'), h('i'), h('i')), liveTicks = () => { const s = icon('heye'); s.setAttribute('viewBox', '0 0 24 24'); s.replaceChildren(...['M2 12.500l4.500 4.500L15 7', 'M12 16.500l.8.5L22 7'].map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return p; })); return s; };
const liveSign = (k, x) => k === 'type' ? liveDots() : k === 'rec' ? [icon('hmic'), liveBars()] : k === 'seen' ? (x && x.heard ? icon('hmic') : liveTicks()) : icon(LIVE_ICON[k]);
const liveSig = () => JSON.stringify([...live].map(([n, x]) => [n, liveKind(x), x.heard, x.msg && x.msg.text]));
// a new message, under the head of a closed section: at most three, the newest first
function liveRows(list) {
  const l = list.map(p => [p, live.get(p.name)]).filter(([p, x]) => x && x.msg).sort((a, b) => b[1].msg.t - a[1].msg.t).slice(0, 3); if (!l.length) return null;
  return h('div', { class: 'gx-live' }, l.map(([p, x]) => { const k = 'msg', r = h('div', { class: 'gx-lv ' + k, role: 'button', tabindex: '0', 'data-key': 'l:' + p.name, title: p.name, onclick: () => { x.msg = null; goPerson(p); }, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goPerson(p); } } }, faceEl(p.name, p.src, 34), h('span', null, h('b', null, h('bdi', null, p.name)), h('small', null, liveSign(k), h('bdi', null, liveWords(x, p.name, k)))), h('button', { class: 'gx-lx', 'aria-label': tr2('اخفيها', 'Hide'), onclick: e => { e.stopPropagation(); x.msg = null; drawGroups(true); } }, icon('x'))); r.gxP = p; return r; }));
}
// the ones under the other button (groups while he looks at people, or the other way)
function liveAway(m) { const shown = new Set(m.flatMap(g => g.list.map(p => p.name))); return liveRows([...live.keys()].filter(n => !shown.has(n)).map(n => ({ name: n, src: '', n: 0, ...(known2.get(n) || {}) }))); }
let liveTold = new Set(); // a new row slides in once, not at every drawing
function liveIn() { const now = new Set(); for (const r of $$('.gx-lv', ui.groups)) { const k = r.dataset.key + r.className; now.add(k); if (!liveTold.has(k)) { play(r, [{ opacity: 0, transform: 'translateX(-40px) scale(.9)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 460, easing: SPRING }); const g = r.closest('.gx-g'); if (g) play(g, [{ boxShadow: '0 0 0 3px var(--gx-accent)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1500 }); } } liveTold = now; }
// writing, recording, saw it: a small tongue out of the right edge of the window, with his picture. It goes when he is done.
// It makes itself tiny while a message is under it, stops in front of an open panel, and holds still while the mouse is on it.
const edgeOn = new Map(); let edgeAll = false, edgeRaf = 0, edgeScroll = 0; // name -> its button, in the order they came
const edgeKind = x => x.doing || (x.seen ? 'seen' : '');
const seenBox = e => { const r = e && e.getBoundingClientRect(); return r && r.width > 2 && r.height > 2 ? r : null; };
function edgeMay() { // where it may show at all
  const c = document.documentElement.classList; if (S.liveEdge === false || locked || popOn || c.contains('gx-pop') || c.contains('gx-mini') || c.contains('gx-view') || innerWidth < 560) return false;
  for (const e of $$('[role="dialog"], [data-animate-modal-popup], [data-testid="drawer-middle"]')) { if (e.closest('#gx-root')) continue; const r = seenBox(e); if (r && r.width * r.height > innerWidth * innerHeight * .16) return false; } // a window of WhatsApp's own is open
  return true;
}
function edgeWall() { // the line the tongues come out of: the window's edge, or the panel that is open there
  let x = innerWidth; for (const e of [ui.drawer, ui.exp, ...$$('.gx-float.on', ui.root)]) if (e && e.classList.contains('on')) { const r = e.offsetWidth; if (r) x = Math.min(x, innerWidth - r - (parseFloat(getComputedStyle(e).right) || 0) - 4); }
  const d = seenBox($('[data-testid="drawer-right"]')); if (d && d.width > 80) x = Math.min(x, d.left); return x;
}
const edgeTop = () => { const r = seenBox($('#main header')); return Math.round((r ? r.bottom : 92) + 12); };
const edgeRoom = () => { const t = edgeTop(); return edgeAll ? Math.max(3, Math.floor((innerHeight - t - 150) / 58)) : Math.max(2, Math.min(4, Math.floor((innerHeight / 2 - 80 - t) / 58))); }; // the middle of the edge belongs to the wheel of edits
function liveEdge() {
  if (!ui.edge) return; const may = edgeMay(), all = may ? [...live].filter(([, x]) => edgeKind(x)) : []; if (may && edgeOn.size && ui.edge.matches(':has(.gx-eg:hover)')) { for (const [n, b] of edgeOn) if (live.has(n) && edgeKind(live.get(n))) edgeFill(n, b); return; } // nothing moves under his mouse
  let room = edgeRoom(); if (all.length <= room) edgeAll = false; const had = [...edgeOn.keys()], at = n => { const i = had.indexOf(n); return i < 0 ? 1e6 : i; };
  const pick = all.sort((a, b) => (b[1].doing ? 1 : 0) - (a[1].doing ? 1 : 0) || at(a[0]) - at(b[0]) || b[1].seen - a[1].seen).slice(0, room).map(a => a[0]), want = new Set(pick);
  for (const [n, b] of edgeOn) if (!want.has(n)) { edgeOn.delete(n); b.classList.add('bye'); const a = play(b, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(110%)' }], { duration: 240, easing: 'ease-in' }); setTimeout(() => b.remove(), a ? 230 : 0); }
  for (const n of pick) { let b = edgeOn.get(n); if (b) { edgeFill(n, b); continue; }
    b = h('button', { class: 'gx-eg new', onclick: () => { const y = live.get(n); if (y) y.seen = 0; const k = known2.get(n) || {}; b.blur(); edgeOn.delete(n); b.remove(); goPerson({ name: n, n: 0, ...k, src: k.src || '' }); liveEdge(); }, oncontextmenu: e => { e.preventDefault(); const y = live.get(n); if (y) { y.seen = 0; y.doing = ''; y.shy = performance.now() + 60000; } edgeOn.delete(n); b.remove(); liveEdge(); } });
    edgeOn.set(n, b); edgeFill(n, b); ui.edge.append(b); play(b, [{ opacity: 0, transform: 'translateX(100%)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 480, easing: SPRING }); }
  const more = all.length - pick.length; if (!ui.edgeMore) ui.edgeMore = h('button', { class: 'gx-egmore', onclick: () => { edgeAll = !edgeAll; liveEdge(); } }); if (more > 0 || edgeAll) { const w = more > 0 ? '+' + more : '−'; if (ui.edgeMore.textContent !== w) ui.edgeMore.textContent = w; const l = more > 0 ? tr2('وريني الباقي', 'Show the rest') : tr2('لمّهم', 'Show fewer'); ui.edgeMore.title = l; ui.edgeMore.setAttribute('aria-label', l); if (!ui.edgeMore.isConnected) ui.edge.append(ui.edgeMore); } else ui.edgeMore.remove();
  edgePlace(true);
}
function edgeFill(n, b) {
  const x = live.get(n), k = edgeKind(x), src = (known2.get(n) || {}).src || '', sig = k + (x.heard ? 'h' : '') + src; if (b.gxSig === sig) return; b.gxSig = sig; for (const c of ['type', 'rec', 'seen']) b.classList.toggle(c, c === k);
  const w = n + ': ' + liveWords(x, n, k); b.title = w; b.setAttribute('aria-label', w); setKids(b, faceEl(n, src, 40), h('em', { class: 'gx-es ' + k }, liveSign(k, x)));
}
function edgePlace(calm) { // calm: not while he scrolls, so a tongue may open again
  edgeRaf = 0; if (!edgeOn.size) return; const wall = edgeWall(), top = edgeTop(), right = Math.max(0, innerWidth - wall); ui.edge.classList.toggle('in', right > 0); let y = top; const M = [];
  for (const m of $$('#main [data-gx]')) { const r = m.getBoundingClientRect(); if (r.bottom > top - 4 && r.top < innerHeight && r.width) M.push([r.top, r.bottom, r.right + (m.dataset.gx === 'me' ? 44 : 4)]); }
  for (const b of edgeOn.values()) { const first = b.classList.contains('new'), full = b.classList.contains('tiny') ? b.gxW || 104 : b.gxW = b.offsetWidth, hit = M.some(([t, e, r]) => t < y + 52 && e > y - 2 && r > wall - full); if (hit) b.classList.add('tiny'); else if (calm) b.classList.remove('tiny'); b.style.right = right + 'px'; b.style.top = y + 'px'; if (first) { b.offsetWidth; b.classList.remove('new'); } y += 58; }
  if (ui.edgeMore && ui.edgeMore.isConnected) { ui.edgeMore.style.right = right + 'px'; ui.edgeMore.style.top = y + 'px'; }
}
listen(document, 'scroll', () => { if (!edgeOn.size || edgeRaf || performance.now() - edgeScroll < 90) return; edgeScroll = performance.now(); edgeRaf = requestAnimationFrame(() => edgePlace(false)); }, { capture: true, passive: true });
listen(window, 'resize', () => { if (edgeOn.size) liveEdge(); }); listen(document, 'visibilitychange', () => { if (!document.hidden) liveLook(); });
setInterval(liveLook, 900);
