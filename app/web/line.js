// The chat on one line: his messages on one side of a line in the middle, the other person on the other side.

const TIME = /^[\d٠-٩]{1,2}:[\d٠-٩]{2}([\s\u202f\u00a0]?([AP]\.?M\.?|[صم]))?$/i;
let lineMain = null, lineSize = null, lineWheel = -1e4;
// the side of a message comes from how WhatsApp aligns its row; it is written on the row before the row is painted
function lineScan() {
  const all = $$('#main [data-testid="msg-container"]:not([data-gx])').filter(m => m.parentElement), side = all.map(m => /end|right/.test(getComputedStyle(m.parentElement).alignItems) ? 'me' : 'you');
  if (!all.length) return;
  const box = $('#main [data-testid="conversation-panel-messages"]'), atEnd = box && box.scrollHeight - box.clientHeight - box.scrollTop < 4 && performance.now() - lineWheel > 1500;
  all.forEach((m, i) => { m.setAttribute('data-gx', side[i]); m.parentElement.setAttribute('data-gxw', side[i]); lineTime(m); });
  if (atEnd) box.scrollTop = box.scrollHeight;
}
function lineTime(m) {
  const t = $$('[data-testid="msg-meta"] span', m).find(x => !x.children.length && TIME.test(x.textContent.trim())); if (!t) return;
  t.setAttribute('data-gxtime', ''); const v = t.textContent.trim(); if (m.getAttribute('data-gxt') !== v) m.setAttribute('data-gxt', v);
}
// messages still on their way get their time a moment later, and WhatsApp may draw a message's foot again
const lineLate = () => { for (const m of $$('#main [data-gx]')) if (!m.hasAttribute('data-gxt') || !$('[data-gxtime]', m)) lineTime(m); };
// a narrow chat (a bubble, the small window) keeps the two sides without the line
function lineFit() {
  const m = $('#main');
  if (m && m !== lineMain) { lineMain = m; if (lineSize) lineSize.disconnect(); lineSize = new ResizeObserver(lineFit); lineSize.observe(m); listen(m, "wheel", () => { lineWheel = performance.now(); }, { passive: true, capture: true }); listen(m, 'pointerdown', () => { lineWheel = performance.now(); }, { passive: true, capture: true }); }
  document.documentElement.classList.toggle('gx-line', S.lineChat !== false && !popOn && !!m && m.clientWidth >= 780);
}

// ---- a chat always opens on its last message, and stays there while its pictures load, until he scrolls or presses inside it
let endTitle = '', endRun = 0;
const chatBox = () => $('#main [data-testid="conversation-panel-messages"]');
const fromEnd = () => { const q = chatBox(); return q ? Math.round(q.scrollHeight - q.clientHeight - q.scrollTop) : -1; };
function chatEnd(ms = 3000) {
  const run = ++endRun, t0 = performance.now(); let clicks = 0, still = 0, h = 0;
  const step = () => {
    if (run !== endRun || lineWheel > t0) return; const q = chatBox(), now = performance.now() - t0;
    if (q) {
      if (fromEnd() > 1) { q.scrollTop = q.scrollHeight; still = 0; }
      const b = $('#main [data-testid="scroll-to-bottom"], #main [data-testid="down-context"], #main [data-icon="ic-keyboard-arrow-down"], #main [data-icon="ic-chevron-down"]'), k = b && b.closest('button, [role="button"]'); // newer messages not loaded yet: WhatsApp's own button brings them
      if (k && clicks < 2 && now > 350 && !k.closest('header, [data-testid="msg-container"]') && k.getBoundingClientRect().top > q.getBoundingClientRect().top + q.clientHeight * .5) { clicks++; k.click(); }
      still = q.scrollHeight === h ? still + 1 : 0; h = q.scrollHeight;
    }
    if (now < ms || (still < 6 && now < 7000)) setTimeout(step, now < 600 ? 30 : 90);
  };
  step();
}
function endWatch() { if (!chatBox()) { if (!$('#main')) endTitle = ''; return; } const t = chatTitle(); if (t && t !== endTitle) { endTitle = t; chatEnd(); libButton(); } }
