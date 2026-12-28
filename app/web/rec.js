// Recording a voice message: WhatsApp takes the box he writes in out of the bar, and the bar lost its shape with it. It keeps its size and place, and a wave with foam runs behind it.
let recOn = null, recWide = 0, recSeen = null;
const recClock = p => { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) if (/^\s*\d+:\d\d\s*$/.test(n.data) && !n.parentElement.closest('.gx-foam')) return true; return false; };
const recWave = (cls, d) => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 1200 60'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'gx-fw ' + cls); p.setAttribute('d', d); s.append(p); return s; };
// one wave twice over: half its width further it looks the same, so it can run for ever
const recPath = (n, y, a) => { const step = 1200 / n / 2; let d = `M0 60V${y}`; for (let i = 0; i < n * 2; i++) d += `q${step / 2} ${i % 2 ? a : -a} ${step} 0`; return d + 'V60Z'; };
function recFoam() {
  const f = h('div', { class: 'gx-foam', 'aria-hidden': 'true' }), sea = h('div', { class: 'gx-sea' }); sea.append(recWave('a', recPath(4, 24, 20)), recWave('b', recPath(6, 28, 16)), recWave('c', recPath(4, 34, 14)));
  for (let i = 0; i < 16; i++) { const s = 4 + Math.random() * 9; sea.append(h('i', { style: { left: Math.random() * 98 + '%', width: s + 'px', height: s + 'px', animationDelay: -Math.random() * 3 + 's', animationDuration: 1.7 + Math.random() * 1.7 + 's' } })); }
  f.append(sea); return f;
}
function recStart(p) {
  recOn = p; p.setAttribute('data-gxrec', '1'); p.style.setProperty('--recw', Math.max(440, Math.min(1000, recWide)) + 'px'); const f = recFoam(); p.prepend(f);
  play(f, [{ clipPath: 'circle(0px at calc(100% - 28px) 50%)' }, { clipPath: 'circle(120% at calc(100% - 28px) 50%)' }], { duration: 620, easing: 'cubic-bezier(.2,.75,.25,1)' }); // it breaks out of the microphone
  play(f.firstChild, [{ transform: 'translateY(26px) scaleY(.6)' }, { transform: 'translateY(-15px) scaleY(1.5)', offset: .4 }, { transform: 'translateY(5px) scaleY(.88)', offset: .7 }, { transform: 'none' }], { duration: 1150, easing: 'ease-out' });
  play(p, [{ scale: '1' }, { scale: '1.035 1.09', offset: .3 }, { scale: '.992 .97', offset: .6 }, { scale: '1' }], { duration: 560, easing: 'ease-out' });
}
function recEnd() { const p = recOn; recOn = null; $$('.gx-foam').forEach(x => x.remove()); if (!p) return; p.removeAttribute('data-gxrec'); p.style.removeProperty('--recw'); if (p.isConnected) play(p, [{ scale: '.97 .93' }, { scale: '1.012 1.03', offset: .5 }, { scale: '1' }], { duration: 340, easing: 'ease-out' }); }
function recLook() {
  const now = barPill(); if (now) { if (recOn) recEnd(); if (now !== recSeen) { recSeen = now; recEye.disconnect(); recEye.observe(now, { childList: true, subtree: true }); } return; }
  if (recOn && recOn.isConnected && recClock(recOn)) return; if (recOn) recEnd();
  if (recSeen && recSeen.isConnected && recClock(recSeen)) recStart(recSeen);
}
// runs before the picture is drawn, so the bar is never seen wide. The size is kept from the last moment he could write
const recEye = new MutationObserver(() => { if (barPill() ? recOn : true) recLook(); });
listen(window, 'pointerdown', e => { const p = barPill(); if (p && p.contains(e.target)) recWide = p.offsetWidth; }, true); listen(window, 'keydown', () => { if (!recOn && barSeen && barSeen.isConnected && barPill()) recWide = 0; }, true);
setInterval(recLook, 500);

// ---- the panel at the side names the chat that is open, also when he goes to another one
setInterval(() => { if (!expTo || expItem || sending || !ui.exp || !ui.exp.classList.contains('on') || !chatOpen()) return; const n = chatTitle(); if (n && n !== expTo) { expTo = n; expTitle(); popIn(X.title, 0, { duration: 260 }); } }, 120);

// ---- the shortcut of the hamza box: the key by its place on the keyboard, so it works in Arabic and in English
const keyName = v => v.split('+').map(x => x.replace(/^Key|^Digit/, '')).join(' ');
const keyOf = e => /^(Control|Shift|Alt|Meta)/.test(e.code) || !e.code ? '' : [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.code].filter(Boolean).join('+');
const marksKey = () => S.marksKey || 'Ctrl+KeyQ';
// the shortcuts the program and Windows already use
const KEY_TAKEN = /^Ctrl\+(Key[ABCIKLRVXYZ]|Comma|Minus|Equal|Digit\d)$|^Ctrl\+Shift\+Key[DFKMNPQSTVX]$|^Alt\+(Digit\d|F4|Tab|Space)$/;
function keyPick() {
  const b = h('button', { class: 'gx-act gx-keypick', dir: 'ltr', title: tr2('دوس وبعدين اضغط الاختصار الجديد', 'Press, then type the new shortcut') }), show = () => { b.classList.remove('on'); setKids(b, keyName(marksKey()).split(' ').map(x => h('kbd', null, x))); };
  const take = e => {
    e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') return stop(); const k = keyOf(e); if (!k) return;
    if (!/^(Ctrl|Alt)\+|^F\d+$/.test(k)) return toast(tr2('لازم معاه Ctrl أو Alt', 'It needs Ctrl or Alt'), { error: true }); if (KEY_TAKEN.test(k)) return toast(tr2('الاختصار ده مستخدم في حاجة تانية', 'That shortcut is already used'), { error: true });
    S.marksKey = k; set({ marksKey: k }); stop();
  }, stop = () => { unlisten(window, 'keydown', take, true); unlisten(window, 'pointerdown', out, true); show(); }, out = e => { if (!b.contains(e.target)) stop(); };
  listen(b, 'click', () => { if (b.classList.contains('on')) return stop(); b.classList.add('on'); b.textContent = tr2('اضغط الاختصار…', 'Press the keys…'); listen(window, 'keydown', take, true); listen(window, 'pointerdown', out, true); }); show(); return b;
}
