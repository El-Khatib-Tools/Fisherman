// His shortcut (Ctrl+Q, changed in the settings) while writing Arabic: a small box on the left with the hamzas and the marks. Every one keeps its number, whatever the letter is.
const MK_LETTER = /[\u0621-\u064a\u0671-\u06d3]/, MK_MARK = /[\u064b-\u0652\u0670]/, MK_VOWEL = /[\u064b-\u0650\u0652]/g;
const MK_FORMS = { 'ا': ['أ', 'إ', 'آ', 'ء'], 'و': ['ؤ', '', '', 'ء'], 'ي': ['ئ', 'ى', '', 'ء'], 'ه': ['ة', '', '', 'ء'] };
for (const [a, l] of [['ا', 'أإآ'], ['و', 'ؤ'], ['ي', 'ئى'], ['ه', 'ة']]) for (const c of l) MK_FORMS[c] = MK_FORMS[a].map(x => x === c ? a : x); // the same number takes it off again
const MK_SIGNS = [['5', '\u064e', 'فتحة'], ['6', '\u064f', 'ضمة'], ['7', '\u0650', 'كسرة'], ['8', '\u0651', 'شدّة'], ['9', '\u0652', 'سكون'], ['0', '\u064b', 'فتحتين'], ['-', '\u064c', 'ضمتين'], ['=', '\u064d', 'كسرتين']];
const MK_NAMES = { 'أ': 'همزة فوق', 'إ': 'همزة تحت', 'آ': 'مدّة', 'ء': 'همزة لوحدها', 'ؤ': 'همزة ع الواو', 'ئ': 'همزة ع الياء', 'ى': 'من غير نقط', 'ة': 'تاء مربوطة', 'ا': 'من غير همزة', 'و': 'من غير همزة', 'ي': 'ياء بنقط', 'ه': 'هاء' };
let mk = null;
// the last letter before the writing mark, with the marks already on it; spaces after it do not matter
function mkBefore() {
  const a = document.activeElement; if (!a) return null; let text = '', at = 0, node = null;
  if (/^(INPUT|TEXTAREA)$/.test(a.tagName)) { if (!/^(text|search|)$/.test(a.type || '') && a.tagName === 'INPUT') return null; text = a.value; at = a.selectionStart; if (at !== a.selectionEnd) return null; }
  else if (a.isContentEditable) { const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return null; node = s.anchorNode; at = s.anchorOffset; if (node && node.nodeType !== 3) { node = node.childNodes[at - 1] || node; while (node && node.nodeType !== 3 && node.lastChild) node = node.lastChild; if (!node || node.nodeType !== 3) return null; at = node.data.length; } text = node.data; }
  else return null;
  const end = at; while (at > 0 && /[\s\u00a0]/.test(text[at - 1])) at--;
  let i = at; while (i > 0 && MK_MARK.test(text[i - 1])) i--; if (i < 1 || !MK_LETTER.test(text[i - 1])) return null;
  return { el: a, node, from: i - 1, to: at, gap: end - at, letter: text[i - 1], marks: text.slice(i, at) };
}
function mkItems(b) {
  const f = MK_FORMS[b.letter] || ['', '', '', 'ء'], out = f.map((c, i) => c ? { k: String(i + 1), show: c, name: MK_NAMES[c], put: c === 'ء' ? null : c + b.marks } : null).filter(Boolean);
  const l = b.letter; for (const [k, m, name] of MK_SIGNS) out.push({ k, show: l + m, name, sign: m }); return out;
}
function mkText(b, it) {
  if (it.sign) { if (b.marks.includes(it.sign)) return b.letter + b.marks.replace(it.sign, ''); const rest = it.sign === '\u0651' ? b.marks : b.marks.replace(MK_VOWEL, ''); return b.letter + (it.sign === '\u0651' ? '\u0651' + rest : rest + it.sign); } // a letter carries one vowel, and a shadda with it
  return it.put === null ? b.letter + b.marks + 'ء' : it.put;
}
async function mkPut(k) {
  const b = mkBefore(); if (!b) return mkClose(); const it = mkItems(b).find(x => x.k === k); if (!it) return; const text = mkText(b, it);
  if (b.node) { getSelection().setBaseAndExtent(b.node, b.from, b.node, b.to); await sleep(0); await new Promise(r => setTimeout(r, 12)); } else b.el.setSelectionRange(b.from, b.to);
  document.execCommand('insertText', false, text); const x = $(`[data-mk="${k}"]`, ui.mk); if (x) play(x, [{ transform: 'scale(.8)' }, { transform: 'none' }], { duration: 300, easing: SPRING });
  if (b.gap) { await sleep(24); if (b.node) { const s = getSelection(); for (let n = 0; n < b.gap; n++) s.modify('move', 'forward', 'character'); } else { const q = b.el.selectionStart + b.gap; b.el.setSelectionRange(q, q); } } // back to where he was writing
  if (it.sign === '\u0651' && mk) { await sleep(40); mkDraw(); } else setTimeout(mkClose, 160); // after a shadda usually comes a vowel
}
function mkDraw() {
  const b = mkBefore(); if (!b) return mkClose(); const l = mkItems(b), one = x => h('button', { 'data-mk': x.k, title: x.name, onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(), onclick: () => mkPut(x.k) }, h('i', null, x.k), h('b', { lang: 'ar' }, x.show), h('small', null, x.name));
  setKids(ui.mk, h('header', null, h('b', null, tr2('الهمزات والتشكيل', 'Hamza and marks')), h('small', null, tr2('دوس الرقم', 'Press the number'))), h('div', { class: 'gx-mkform' }, l.filter(x => !x.sign).map(one)), h('div', { class: 'gx-mksign' }, l.filter(x => x.sign).map(one)));
}
function mkOpen() {
  if (mk || locked || !mkBefore()) return; mk = {}; mkDraw(); if (!mk) return; ui.mk.classList.add('on');
  const R = chatRegion(), bar = (document.activeElement.closest('#main footer') && barPill() || document.activeElement).getBoundingClientRect(), w = ui.mk.offsetWidth, hh = ui.mk.offsetHeight; // on the left, above the line he writes in
  ui.mk.style.left = Math.max(R.l + 4, Math.min(bar.left - w - 14, R.r - w)) + 'px'; ui.mk.style.top = Math.max(R.t, Math.min((bar.left - w - 14 >= R.l ? bar.bottom : bar.top - 10) - hh, R.b - hh)) + 'px';
  play(ui.mk, [{ opacity: 0, transform: 'translateX(-46px) scale(.86)' }, { opacity: 1, offset: .35 }, { opacity: 1, transform: 'none' }], { duration: 420, easing: SPRING }); $$('button', ui.mk).forEach((x, i) => popIn(x, i * .7, { duration: 360 }));
}
function mkClose() { if (!mk) return; mk = null; ui.mk.classList.remove('on'); }
const MK_CODES = { Minus: '-', Equal: '=', NumpadSubtract: '-', NumpadAdd: '=' }, mkKey = e => { const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code); return m ? m[1] : MK_CODES[e.code] || ''; };
function buildMarks() {
  ui.mk = h('div', { id: 'gx-mk', class: 'gx-panel', dir: DIR(), role: 'dialog', 'aria-label': tr2('الهمزات والتشكيل', 'Hamza and marks') });
  listen(window, 'keydown', e => {
    if (/^(Control|Shift|Alt|Meta)$/.test(e.key) || locked) return;
    if (keyOf(e) === marksKey() && !$('.gx-keypick.on')) { if (!mk && !mkBefore() && !(document.activeElement && (document.activeElement.isContentEditable || /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)))) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (mk) return mkClose(); return mkBefore() ? mkOpen() : toast(tr2('اكتب حرف عربي الأول', 'Write an Arabic letter first')); }
    if (!mk) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return mkClose(); }
    const k = mkKey(e); if (k && !e.altKey && !e.shiftKey) { e.preventDefault(); e.stopImmediatePropagation(); return void mkPut(k); }
    mkClose(); // any other key: he goes on writing
  }, true);
  listen(window, 'pointerdown', e => { if (mk && !ui.mk.contains(e.target)) mkClose(); }, true); listen(window, 'blur', mkClose);
  return [ui.mk];
}
