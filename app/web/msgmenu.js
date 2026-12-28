// The menu of a message: WhatsApp's own buttons, laid out as one row of icons right above the message, with the reactions above them.
// The messages above move up a little to make room (or, near the top, the message and those after it move down). The icons have no names and never move under the mouse.

let mm = null, mmFor = null; // mm = the open one; mmFor = the message just pressed
const mmItems = () => $$('[role="menu"] [role="menuitem"]').filter(x => x.offsetWidth && !x.closest('#gx-root'));
const mmBox = e => { while (e && e !== document.body && !e.hasAttribute('data-gxmm') && getComputedStyle(e).position !== 'absolute') e = e.parentElement; return e && e !== document.body ? e : null; };
function mmWatch(e) { // 'old' holds a menu that is still closing: it is not the new one
  const m = e.target.closest && e.target.closest('#main [data-gx]'); if (!m || document.documentElement.classList.contains('gx-matrun') || $('#main').clientWidth < 300) return;
  if (e.type === 'click' && !e.target.closest('button, [role="button"], [aria-haspopup]')) return;
  mmFor = { m, t: performance.now(), old: new Set($$('[data-menu-content]').map(mmBox)) }; const o = new MutationObserver(() => { if (mmFor.m === m) mmOpen(); else o.disconnect(); }); o.observe(document.body, { childList: true, subtree: true }); setTimeout(() => o.disconnect(), 1200);
}
for (const t of ['contextmenu', 'click']) listen(window, t, mmWatch, true);
function mmOpen() {
  if (mm) { if (mm.box.isConnected && mm.m === mmFor.m) return true; mmClose(true); }
  if (!mmFor || !mmFor.m.isConnected || performance.now() - mmFor.t > 1300) return false;
  let items = mmItems().filter(x => !mmFor.old.has(mmBox(x))); if (items.length < 3 || !items.some(x => /ic-reply|ic-delete|ic-grade|ic-forward|ic-fast-forward/.test(svgTitle(x)))) return false;
  const box = mmBox(items[0].closest('[role="menu"]')); if (!box || box.closest('#main')) return false;
  items = mmSort(edInMenu(svInMenu(items))); const M = $('#main').getBoundingClientRect(), m = mmFor.m, r = m.getBoundingClientRect(); mm = { m, box, tray: null, moved: [], t0: performance.now() };
  items.forEach((b, i) => b.style.setProperty('--gxi', i));
  box.setAttribute('data-gxmm', 'menu');
  const H = 44, tight = M.width < 620, cell = tight ? Math.min(38, Math.floor((M.width - 40) / items.length)) : 38, need = H * 2 + 6 + 16; // the icons right above the message, the reactions above the icons
  const roof = ($('#main header') || $('#main')).getBoundingClientRect().bottom + 8, low = $('#main footer') ? $('#main footer').getBoundingClientRect().top : M.bottom; let top = r.top - need + 8;
  const down = roof + need - 8 - r.top; if (top >= roof) mmMove(m, -need); else { top = Math.min(roof, low - need); if (down <= 190) mmMove(m, down); } // a tall message that begins far above stays, with the row over it
  document.documentElement.classList.toggle('gxmm-tight', tight); const st = document.documentElement.style, W = document.documentElement.clientWidth;
  // both rows stand over the middle of the message, by their real width, and never leave the chat
  mm.put = (el, k) => { const w = el.offsetWidth; if (!w || mm.seen[k] === w) return; mm.seen[k] = w; st.setProperty(k, W - Math.min(M.right - 12, Math.max(M.left + 12 + w, r.left + r.width / 2 + w / 2)) + 'px'); }; mm.seen = {};
  st.setProperty('--gxmm-cell', cell + 'px'); st.setProperty('--gxmm-tray-t', top + 'px'); st.setProperty('--gxmm-t', top + H + 6 + 'px'); mm.put(box, '--gxmm-r');
  mmTray(); mm.tick = setInterval(() => { if (!mm) return; if (!mm.box.isConnected || !mm.box.offsetWidth || !mm.m.isConnected) { window.mmWhy = [mm.box.isConnected, mm.box.offsetWidth, mm.m.isConnected, mmItems().length, Math.round(performance.now() - mm.t0)].join(); mmClose(); } else mmTray(); }, 50); return true;
}
// from the right: download, react, reply, forward; then the rest; delete alone at the far left. Report is left out, and so is the second download.
const MM_ORDER = [[/ic-delete/, 0], [/forward/, 60], [/ic-reply(?!.*(priv|all))/, 70], [/ic-mood|ic-add-reaction/, 80]];
function mmSort(items) {
  const one = items.some(x => x.hasAttribute('data-gxsave') || svTheirs(x)), down = x => !x.hasAttribute('data-gxsave') && /ic-download|^download$/i.test(svgTitle(x)), line = $('[role="separator"], hr', items[0].parentElement);
  const keep = items.filter(x => { const no = /thumb-?down/i.test(svgTitle(x)) || (one && down(x)); x.toggleAttribute('data-gxno', no); return !no; });
  keep.forEach((x, i) => { const t = svgTitle(x), o = MM_ORDER.find(([re]) => re.test(t)); x.style.order = x.hasAttribute('data-gxedit') ? 85 : x.hasAttribute('data-gxsave') || svTheirs(x) || down(x) ? 90 : o ? o[1] : 10 + i; }); if (line) line.style.order = 1;
  return keep.sort((a, b) => a.style.order - b.style.order);
}
function mmTray() { // the reactions come a moment after the menu, or before it
  mm.put(mm.box, '--gxmm-r'); if (mm.tray && mm.tray.isConnected) return mm.put(mm.tray, '--gxmm-tray-r'); const t = $$('[data-menu-content]').find(x => !x.closest('#gx-root, #main') && !mm.box.contains(x) && !mmFor.old.has(mmBox(x)) && !$('[role="menuitem"]', x) && $$('img', x).length >= 4); if (!t) return;
  const b = mmBox(t); if (b && b !== mm.box) { mm.tray = b; b.setAttribute('data-gxmm', 'tray'); mm.put(b, '--gxmm-tray-r'); }
}
function mmMove(m, by) {
  const stop = $('#main [data-testid="conversation-panel-messages"]'); if (!stop) return; const near = x => { const q = x.getBoundingClientRect(); return q.height && q.bottom > -160 && q.top < innerHeight + 160; };
  document.documentElement.style.setProperty('--gxmm-by', by + 'px');
  for (let e = m; e && e !== stop; e = e.parentElement) { const p = e.parentElement; if (!p || $$('[data-gx]', p).length < 2) continue; let k = by < 0 ? e.previousElementSibling : e; while (k) { if (near(k) && !mm.moved.some(x => k.contains(x))) mm.moved.push(k); k = by < 0 ? k.previousElementSibling : k.nextElementSibling; } if (by > 0) break; }
  for (const k of mm.moved) k.setAttribute('data-gxmoved', 'in'); requestAnimationFrame(() => { if (mm) for (const k of mm.moved) k.setAttribute('data-gxmoved', 'on'); });
}
function mmClose(now) {
  if (!mm) return; const o = mm; mm = null; clearInterval(o.tick);
  for (const x of [o.box, o.tray]) if (x) x.removeAttribute('data-gxmm');
  if (now) return o.moved.forEach(k => k.removeAttribute('data-gxmoved'));
  for (const k of o.moved) k.setAttribute('data-gxmoved', 'in'); setTimeout(() => { for (const k of o.moved) if (!mm || !mm.moved.includes(k)) k.removeAttribute('data-gxmoved'); }, 280);
}
const mmLeave = (n = 0) => { const it = mmItems()[0]; if (!it || n > 4) return; setTimeout(() => { if (it.isConnected && it.offsetWidth) mmLeave(n + 1); }, 140); it.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true })); };
listen(window, 'wheel', e => { if (mm && !e.target.closest('[data-gxmm]')) mmLeave(); }, { passive: true, capture: true });
