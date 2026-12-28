// Motion: short, only on things that just changed, and nothing keeps running when it ends.
const EASE = 'cubic-bezier(.22,.9,.24,1)';
const SPRING = 'linear(0, .009, .035 2.1%, .141 4.4%, .723 12.9%, .938 16.7%, 1.017 19.4%, 1.067 22.7%, 1.089 26.5%, 1.077 31.6%, 1.018 43.5%, .996 52%, .994 60%, 1)';
const moving = () => S.motion !== false && !document.hidden;
function play(el, frames, o) { if (!el || !moving()) return null; return el.animate(frames, { duration: 260, easing: EASE, fill: 'backwards', ...o }); }
const popIn = (el, i = 0, o) => play(el, [{ opacity: 0, transform: 'translateY(-10px) scale(.4)' }, { opacity: 1, offset: .25 }, { opacity: 1, transform: 'none' }], { duration: 520, easing: SPRING, delay: i * 32, ...o });
const riseIn = (els, step = 22) => { if (moving()) [...els].slice(0, 14).forEach((e, i) => play(e, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { delay: i * step, duration: 300 })); };

// ---- the people side
let gMoveEnd = 0;
const rel = (e, o) => { const a = e.getBoundingClientRect(), b = o.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width }; };
function snapGroups() {
  if (!moving() || !ui.groups.firstElementChild) return null;
  const on = ui.groups.querySelector('.gx-g.on'), body = on && on.querySelector('.gx-gbody');
  const s = { id: on && on.dataset.id, body, top: body ? body.scrollTop : 0, pick: !!(body && body.classList.contains('pick')), h: {}, faces: {}, tiles: new Map(), n: {} };
  for (const g of $$('.gx-g', ui.groups)) {
    const id = g.dataset.id; s.h[id] = g.offsetHeight;
    s.faces[id] = $$('.gx-gfaces .gx-face', g).map(f => ({ name: f.dataset.name, ...rel(f, g) }));
    const b = g.querySelector('.gx-ghead .gx-gn'); s.n[id] = b ? b.textContent : '';
  }
  if (body && !s.pick) for (const t of $$('.gx-p', body)) { const k = t.dataset.key, b = t.querySelector('.gx-gn'); s.tiles.set(k, s.tiles.has(k) ? null : { ...rel(t, body), n: b ? b.textContent : '' }); }
  return s;
}
function moveGroups(s) {
  const on = ui.groups.querySelector('.gx-g.on'); if (!s || !on || !s.id) return;
  const body = on.querySelector('.gx-gbody'), pick = body.classList.contains('pick');
  for (const g of $$('.gx-g', ui.groups)) { const b = g.querySelector('.gx-ghead .gx-gn'); if (b && b.textContent !== s.n[g.dataset.id] && g.dataset.id in s.n) popIn(b); }
  if (on.dataset.id !== s.id) return openMove(s, on, body);
  if (pick !== s.pick) return pick ? riseIn($$('.gx-gptop, .gx-gpr', body), 16) : $$('.gx-p', body).slice(0, 12).forEach((t, i) => popIn(t, i));
  if (pick) return;
  let i = 0; const here = new Set(), jobs = []; // read every place first, then move
  for (const t of $$('.gx-p', body)) {
    const k = t.dataset.key, was = s.tiles.get(k); if (here.has(k) || was === null) continue; here.add(k);
    const b = t.querySelector('.gx-gn');
    if (!was) { if (s.tiles.size && i < 8) jobs.push([t, 'in', i++]); continue; }
    if (b && b.textContent !== was.n) jobs.push([b, 'in', 0]);
    const r = rel(t, body), dx = was.x - r.x, dy = was.y - r.y;
    if (Math.abs(dx) + Math.abs(dy) > 1 && r.y < body.clientHeight + 100) jobs.push([t, 'go', dx, dy]);
  }
  for (const [e, how, a, b] of jobs.slice(0, 40)) how === 'in' ? popIn(e, a) : play(e, [{ transform: `translate(${a}px,${b}px)` }, { transform: 'none' }], { duration: 420, easing: EASE });
}
function openMove(s, on, body) {
  const old = $$('.gx-g', ui.groups).find(g => g.dataset.id === s.id), T = 430;
  const h1 = on.offsetHeight, h0 = s.h[on.dataset.id] || 66, tiles = $$('.gx-p', body), faces = s.faces[on.dataset.id] || [];
  const flies = tiles.slice(0, 3).map(t => { const f = t.querySelector('.gx-face'), w = f && faces.find(x => x.name && x.name === f.dataset.name); if (!w) return null; const r = rel(f, on); return { dx: w.x + w.w / 2 - r.x - r.w / 2, dy: w.y + w.w / 2 - r.y - r.w / 2, k: w.w / r.w }; });
  gMoveEnd = performance.now() + T + 60;
  // the two panels trade their heights, so the ones between them slide along by themselves
  const h2 = old ? old.offsetHeight : 0, hOld = s.h[s.id];
  on.classList.add('gx-moving');
  const a = play(on, [{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: T, fill: 'both' });
  if (old) {
    old.classList.add('gx-moving');
    if (s.body) { s.body.className = 'gx-gghost'; s.body.setAttribute('inert', ''); old.append(s.body); s.body.scrollTop = s.top; play(s.body, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px) scale(.97)' }], { duration: 170, fill: 'both' }); }
    play(old, [{ height: hOld + 'px' }, { height: h2 + 'px' }], { duration: T, fill: 'both' });
    $$('.gx-gfaces .gx-face', old).forEach((f, i) => popIn(f, i, { delay: 170 + i * 45 }));
  }
  const done = () => { for (const g of [on, old]) if (g) { g.classList.remove('gx-moving'); g.getAnimations().forEach(x => x.cancel()); } if (s.body) s.body.remove(); };
  if (a) a.finished.then(done, () => {}); else done();
  tiles.slice(0, 18).forEach((t, i) => {
    const f = flies[i];
    if (!f) return popIn(t, i, { delay: 60 + i * 30 });
    play(t.querySelector('.gx-face'), [{ transform: `translate(${f.dx}px,${f.dy}px) scale(${f.k})` }, { transform: 'none' }], { duration: 560, easing: SPRING, delay: i * 25 });
    play(t.querySelector(':scope > span'), [{ opacity: 0 }, { opacity: 1 }], { delay: 190, duration: 200 });
  });
  play(on.querySelector('.gx-ghead > svg'), [{ transform: 'scale(.6) rotate(-14deg)' }, { transform: 'none' }], { duration: 520, easing: SPRING });
  play(body.querySelector('.gx-gempty'), [{ opacity: 0 }, { opacity: 1 }], { delay: 140 });
}
const chatIn = () => play($('#main [data-testid="conversation-panel-body"]') || $('#main'), [{ opacity: .1, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 280, fill: 'none' });
function toastOut(t) { if (!t.isConnected || t.dataset.out) return; t.dataset.out = '1'; const a = play(t, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px) scale(.96)' }], { duration: 170, fill: 'both' }); if (a) a.finished.then(() => t.remove(), () => t.remove()); else t.remove(); }

// ---- the panel on the right (profile, search in a chat, message info)
// WhatsApp opens it by squeezing the chat frame by frame, and shuts it in one frame with no movement at all. At the same moment it writes its own
// class names again, which wipes our marks off its big boxes: until the next look round (150 ms) its solid backgrounds showed, a flash over the whole window.
// Here the marks are put back before that frame is painted, and the panel and the chat slide together: only moved, never measured again on the way.
const SIDE_T = 300, sideKept = new WeakSet(); let sideD = null, sideW = 0, sideAnims = [], sideGhost = null, sideTop = null;
const sideEye = new MutationObserver(() => { tagLayout(); sideMove(); });
function sideKeep(el) { if (!sideKept.has(el)) { sideKept.add(el); sideEye.observe(el, { attributes: true, attributeFilter: ['class'] }); } }
function sideWatch() {
  const d = $('[data-testid="drawer-right"]'); if (!d || d === sideD) return;
  sideD = d; sideW = d.offsetWidth; sideKeep(d);
  listen(d, 'scroll', e => { if (d.offsetWidth) sideTop = [e.target, e.target.scrollTop]; }, true);
}
function sideStop() { for (const a of sideAnims) a.cancel(); sideAnims = []; if (sideGhost) { sideGhost.remove(); sideGhost = null; } }
function sideMove() {
  const d = sideD, w = d ? d.offsetWidth : 0, was = sideW; if (!d || w === was) return; sideW = w;
  const main = $('#main'), col = main && main.closest('.gx-maincol'); sideStop(); if ((w && was) || !col || popOn || !moving()) return;
  const o = { duration: SIDE_T, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' }, W = w || was; let k = d;
  if (!w) { // shut: the real one is already empty, so a copy of it leaves
    if (sideTop && d.contains(sideTop[0])) sideTop[0].setAttribute('data-gxsc', sideTop[1]);
    k = d.cloneNode(true); k.removeAttribute('data-testid'); k.className += ' gx-sidepanel gx-sideghost'; k.style.width = W + 'px'; k.inert = true; k.setAttribute('aria-hidden', 'true');
    d.parentElement.append(k); sideGhost = k; const sc = k.querySelector('[data-gxsc]'); if (sc) sc.scrollTop = +sc.dataset.gxsc; for (const e of $$('[data-gxsc]', d)) e.removeAttribute('data-gxsc');
  }
  const a = play(k, w ? [{ transform: `translateX(${W}px)` }, { transform: 'none' }] : [{ transform: 'none' }, { transform: `translateX(${W}px)` }], { ...o, fill: 'both' });
  sideAnims = [a, play(col, [{ transform: `translateX(${w ? W / 2 : -W / 2}px)` }, { transform: 'none' }], o)].filter(Boolean); // the line in the middle of the chat goes from its old place to its new one
  if (a) a.finished.then(sideStop, () => {}); else sideStop();
}

// ---- a picture opened from a chat: the sections on the left make room while it is open. Its own entrance tells us it is there, so nothing has to watch the page
let viewUp = null; const viewEye = new MutationObserver(() => viewSee());
function viewSee() { const on = !!viewUp && viewUp.isConnected; if (!on && viewUp) { viewUp = null; viewEye.disconnect(); } document.documentElement.classList.toggle('gx-view', on); }
listen(document, 'animationstart', e => { if (e.animationName !== 'gx-viewer' || viewUp === e.target) return; viewUp = e.target; viewEye.disconnect(); for (let p = viewUp.parentElement, i = 0; p && p.id !== 'app' && i < 6; p = p.parentElement, i++) viewEye.observe(p, { childList: true }); viewSee(); }, true);
setInterval(() => { if (viewUp) viewSee(); }, 700);
