// The typing bar's own parts: the plus and its row of icons, the small emoji panel, the icon beside a message, and telling the circles outside what was read in here.
Object.assign(ICONS, {
  files: ['M8 3h7l4 4v10a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 17V4.500A1.500 1.500 0 0 1 8 3z', 'M14.500 3v4.500H19', 'M3.500 7.500v12A1.500 1.500 0 0 0 5 21h10'],
  film: ['M4 4.500h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z', 'M10 9l5 3-5 3z'],
  camera: ['M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z', 'M12 10a3.300 3.300 0 1 0 0 6.600a3.300 3.300 0 0 0 0-6.600z'],
  person: ['M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8z', 'M4.500 20.500c.600-4 3.600-6 7.500-6s6.900 2 7.500 6'],
  poll: ['M4 6h10', 'M4 12h16', 'M4 18h7'],
  event: ['M5 5h14a1.500 1.500 0 0 1 1.500 1.500v12A1.500 1.500 0 0 1 19 20H5a1.500 1.500 0 0 1-1.500-1.500v-12A1.500 1.500 0 0 1 5 5z', 'M3.500 10h17', 'M8 3v4', 'M16 3v4'],
  sticker: ['M5 3.500h14A1.500 1.500 0 0 1 20.500 5v9L14 20.500H5A1.500 1.500 0 0 1 3.500 19V5A1.500 1.500 0 0 1 5 3.500z', 'M20.500 14H15.500A1.500 1.500 0 0 0 14 15.500v5', 'M12 7.500v6', 'M9 10.500h6'],
  store: ['M4 10v9.500h16V10', 'M3 8.500L5 4h14l2 4.500a3 3 0 0 1-6 0a3 3 0 0 1-6 0a3 3 0 0 1-6 0z', 'M10 19.500v-5h4v5'],
  more3: ['M5.500 12h.01', 'M12 12h.01', 'M18.500 12h.01'], smile: ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M8 14.200s1.500 2.300 4 2.300 4-2.300 4-2.300', 'M9 9.500h.01', 'M15 9.500h.01']
});
const trusted = f => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) listen(window, t, f, true); };
const take = e => { e.preventDefault(); e.stopImmediatePropagation(); return e.type === 'click'; };

// ---- the plus. WhatsApp's own menu opens unseen behind it, only when one of its own things is chosen
const PLUS = [
  ['files', 'files', 'ملف أو صورة أو فيديو', 'File, photo or video', () => openPick()],
  ['exports', 'film', 'التصديرات', 'Exports', () => toggleExports(true, chatTitle())],
  ['camera', 'camera', 'الكاميرا', 'Camera', /photo-camera/], ['contact', 'person', 'جهة اتصال', 'Contact', /ic-person/], ['poll', 'poll', 'تصويت', 'Poll', /poll/], ['event', 'event', 'حدث', 'Event', /calendar/],
  ['sticker', 'sticker', 'ستيكر جديد', 'New sticker', () => openPick('sticker')], ['store', 'store', 'الكتالوج', 'Catalogue', /ic-store/], ['quick', 'zap', 'ردود سريعة', 'Quick replies', /ic-bolt/]
];
const theirItems = () => $$('[role="menuitem"]').filter(x => !x.closest('#gx-root'));
const plusOn = () => ui.plus && ui.plus.classList.contains('on');
function plusClose() { if (!plusOn()) return; document.documentElement.classList.remove('gx-plus-on'); ui.plus.classList.remove('on'); }
function plusOpen() {
  const b = attachButton(); if (!b || locked) return; emClose(); const r = b.getBoundingClientRect(), M = $('#main').getBoundingClientRect(), pill = (barPill() || b).getBoundingClientRect(), n = PLUS.length, st = ui.plus.style;
  const beside = pill.left - M.left - 22, cell = 44, w = n * cell + 14, side = beside >= w, room = M.width - 20, c = side ? cell : Math.min(cell, Math.floor((room - 14) / n)), full = n * c + 14;
  st.setProperty('--c', c + 'px'); st.width = full + 'px'; const right = side ? pill.left - 10 : Math.min(M.right - 10, Math.max(M.left + 10 + full, r.left + full - 4)); // from the plus to the left where there is room, above the bar where there is not
  st.right = document.documentElement.clientWidth - right + 'px'; st.top = (side ? r.top + r.height / 2 - 27 : pill.top - 62) + 'px';
  document.documentElement.classList.add('gx-plus-on'); ui.plus.classList.add('on');
  play(ui.plus, [{ clipPath: 'inset(-20px 0 -20px 100% round 27px)' }, { clipPath: 'inset(-20px 0 -20px 0 round 27px)' }], { duration: 340 });
  [...ui.plus.children].forEach((x, i) => play(x, [{ opacity: 0, transform: 'translateX(46px) rotate(70deg) scale(.4)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 460, easing: SPRING, delay: i * 34 }));
}
async function theirRun(f) { // f runs while WhatsApp's own menu is open but not seen
  const root = document.documentElement, b = attachButton(); if (!b) return false; root.classList.add('gx-plusrun');
  try { realClick(b); if (!(await waitFor(() => theirItems().length > 1, 2500))) return false; return await f(); } finally { setTimeout(() => root.classList.remove('gx-plusrun'), 350); }
}
async function plusTheirs(re, name) {
  const ok = await theirRun(() => { const it = theirItems().find(x => re.test(svgTitle(x))); if (!it) { mmLeave(); return false; } realClick(it); return true; });
  if (!ok) toast(tr2(`«${name}» مش موجود في الشات ده.`, `“${name}” is not in this chat.`), { error: true });
}
async function plusSticker(files) {
  if (!files.length || !/^image\//.test(files[0].type)) return toast(tr2('الستيكر لازم يكون صورة.', 'A sticker must be a picture.'), { error: true });
  const ok = await theirRun(() => { const it = theirItems().find(x => /sticker/.test(svgTitle(x))); if (!it) { mmLeave(); return false; } armFiles(files.slice(0, 1)); realClick(it); return true; }); if (!ok) toast(tr2('ماعرفتش أفتح عمل الستيكر.', 'Could not open the sticker maker.'), { error: true });
}
trusted(e => { // his press on WhatsApp's button; our own calls are not trusted events and pass
  if (!e.isTrusted || !e.target.closest) return; const b = e.target.closest('#main footer button, #main footer [role="button"]');
  if (b && b === attachButton()) { if (take(e)) plusOn() ? plusClose() : plusOpen(); return; }
  if (b && isEmojiBtn(b)) { if (take(e)) emOn() ? emClose() : emOpen({ at: b }); return; }
  if (e.type === 'pointerdown') { if (plusOn() && !ui.plus.contains(e.target)) plusClose(); if (emOn() && !ui.em.contains(e.target)) emClose(); }
});

// ---- the bar: only as wide as what is in it (plus.css). The box of a reply above it keeps the same width
const barPill = () => { const i = composeBox(); return i && i.parentElement && i.parentElement.parentElement; };
let barSeen = null, barSize = null;
// words selected in the bar: one row of bold, italic, lists... (WhatsApp's own), above the bar and never over the words. Ours stays only where WhatsApp has none
const fmtTop = (p, tall) => { const q = $('#main footer [data-testid="popup_panel"]'), top = q && q.offsetHeight ? Math.min(q.getBoundingClientRect().top, p.top) : p.top; return Math.max(46, top - tall - 8); };
function fmtPlace() {
  const b = $('#wa-popovers-bucket'), pill = barPill(); if (!b || !pill) return; const m = $$('[role="menu"]', b).find(x => $$('button', x).some(y => /format-bold/.test(svgTitle(y)))), w = m && m.parentElement; if (!w) return;
  const p = pill.getBoundingClientRect(), base = (w.offsetParent || document.body).getBoundingClientRect(), wide = w.offsetWidth, tall = w.offsetHeight, M = $('#main').getBoundingClientRect(), left = Math.max(M.left + 8, Math.min(M.right - wide - 8, p.left + p.width / 2 - wide / 2));
  w.style.setProperty('--fx', left - base.left + 'px'); w.style.setProperty('--fy', fmtTop(p, tall) - base.top + 'px'); w.setAttribute('data-gxfmt', '1');
}
let fmtBucket = null; const fmtEye = new MutationObserver(fmtPlace);
function fmtWatch() { const b = $('#wa-popovers-bucket'); if (b && b !== fmtBucket) { fmtBucket = b; fmtEye.disconnect(); fmtEye.observe(b, { childList: true, subtree: true }); } }
listen(document, 'selectionchange', () => { if (fmtBucket && fmtBucket.childElementCount) requestAnimationFrame(fmtPlace); });
// the downloads, one press away beside the plus
function downBtn() {
  const a = attachButton(); if (!a) return; const row = barPill(); if (!row) return; let at = a; while (at.parentElement && at.parentElement !== row) at = at.parentElement; if (at.parentElement !== row) return;
  if (!ui.dbtn) { ui.dbtn = h('button', { class: 'gx-dbtn', type: 'button', 'aria-label': tr2('التنزيلات', 'Downloads'), title: tr2('آخر حاجات نزّلتها: اختار وابعت هنا', 'Newest downloads: choose and send here'), onmousedown: e => e.preventDefault(), onclick: e => { e.preventDefault(); e.stopPropagation(); if (ui.exp.classList.contains('on') && expSrc === 'down') toggleExports(false); else toggleExports(true, chatTitle(), 'down'); } }, icon('hdown')); }
  const o = getComputedStyle(at).order; if (ui.dbtn.style.order !== o) ui.dbtn.style.order = o; if (at.nextElementSibling !== ui.dbtn) at.after(ui.dbtn);
  const A = a.getBoundingClientRect(), D = ui.dbtn.getBoundingClientRect(), off = Math.round(A.top + A.height / 2 - D.top - D.height / 2); if (A.height && Math.abs(off) > 1) ui.dbtn.style.translate = `0 ${(parseFloat((ui.dbtn.style.translate || '0 0').split(' ')[1]) || 0) + off}px`; // level with the plus
}
// WhatsApp's own forward arrow beside a message with a file or a link: how much room it takes is measured, and our icons keep out of it
const fwdOf = m => { const row = m.closest('[data-id]') || m; return $$('button, [role="button"]', row).find(x => x.offsetWidth && !x.classList.contains('gx-mb') && !x.closest('[role="menu"], [data-menu-content]') && /forward/i.test(svgTitle(x) + ' ' + (x.getAttribute('aria-label') || '') + ' ' + ((x.querySelector('[data-icon]') || x).getAttribute('data-icon') || ''))) || null; };
function fwdMark(only) {
  if (document.hidden) return;
  for (const m of only ? [only] : $$('#main [data-gx]')) { const f = fwdOf(m); if (!f) continue; m.classList.add('gx-fwd'); /* it stays marked: the arrow may come only with the pointer, and nothing should jump twice */ const a = f.getBoundingClientRect(), b = m.getBoundingClientRect(), out = Math.round(a.left >= b.left + b.width / 2 ? a.right - b.right : b.left - a.left); if (out > 0 && out < 90 && m.gxFw !== out) { m.gxFw = out; m.style.setProperty('--fw', out + 'px'); } }
}
function barWatch() { fmtWatch(); downBtn(); fwdMark(); const p = barPill(); if (p === barSeen) return; barSeen = p; if (barSize) barSize.disconnect(); if (!p) return; const f = p.closest('footer'); barSize = new ResizeObserver(() => { if (f) f.style.setProperty('--gx-barw', p.offsetWidth + 'px'); if (plusOn()) plusClose(); fmtPlace(); }); barSize.observe(p); }

// ---- the emoji panel: what he pinned, then what he uses most
const isEmojiBtn = b => /^(emoji|إيموجي|ايموجي|رموز)/i.test(b.getAttribute('aria-label') || '') || /ic-mood|smiley/.test(svgTitle(b));
const EM_ALL = '😀😃😄😁😆😅😂🤣🥲😊😇🙂🙃😉😌😍🥰😘😋😛😜🤪😎🤩🥳😏😒😔😕🙁😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😥😓🤗🤔🫣🤭🤫🫡😶😐😑😬🙄😯😮😲🥱😴🤤😵🤐🥴🤢🤮🤧😷🤒🤕😈💩👻💀👽🤖😺🙈🙉🙊💋❤️🧡💛💚💙💜🖤🤍🤎💔❣️💕💞💓💗💖💘💝💯💥💫💦🔥✨⭐🌟⚡🌹🌷🌸🌺🌻🌙☀️🌈☁️👍👎👌✌️🤞🤟🤘🤙👈👉👆👇☝️✋🖐️👋🤝🙏💪👏🙌🫶👐🤲✍️🤳🧠👀👑🎉🎊🎁🎂🎈🏆🥇🎯🎬🎥📸🎨🎵🎧🎤🖥️💻📱⌚📌📎📁📄✏️📝📅⏰⏳🔔🔕🔒🔑💡🔍🔗💰💵💳🧾📈📉🚀✈️🚗🏠🏢🕌🕋🌍☕🍵🍕🍔🍟🍰🍫🍎🍉⚽🏀🎮✅☑️✔️❌❗❓⚠️🚫🔴🟢🟡🔵⬆️⬇️➡️⬅️🔄➕➖🇦🇪🇪🇬';
const emSplit = s => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map(x => x.segment), isEm = s => typeof s === 'string' && s.length < 30 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s);
const EM_FIRST = ['😂', '❤️', '👍', '🙏', '🌹', '😍', '🔥', '👏', '🥰', '😊', '😅', '😭', '💪', '✅', '👌', '🎉', '🤍', '😁'];
let em = null; // { at: the button, m: the message to react to, add: choosing what to pin }
const emOn = () => !!em, emPins = () => (Array.isArray(S.emojiPins) ? S.emojiPins : []).filter(isEm), emKeep = patch => { S = { ...S, ...patch }; set(patch); };
function emTheirs() { // the ones WhatsApp already knows he uses
  try { const C = wa('WAWebRecentEmojiCollection').RecentEmojiCollection; return C.getModelsArray().map(m => ({ e: [m.emoji, m.id, m.text].find(isEm), w: +(m.weight || m.count || 0) })).filter(x => x.e).sort((a, b) => b.w - a.w).map(x => x.e); } catch { return []; }
}
function emMost() { const c = S.emojiCount || {}, mine = Object.keys(c).filter(isEm).sort((a, b) => c[b] - c[a]), pins = emPins(); return [...new Set([...mine.filter(e => c[e] > 2), ...emTheirs(), ...mine, ...EM_FIRST])].filter(e => !pins.includes(e)).slice(0, 24); }
function emOpen(o) { plusClose(); em = o; emDraw(); ui.em.classList.add('on'); emPlace(); play(ui.em, [{ opacity: 0, transform: 'translateY(16px) scale(.86)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 380, easing: SPRING }); $$('.gx-em', ui.em).slice(0, 36).forEach((x, i) => popIn(x, i * .4)); }
function emClose() { if (!em) return; em = null; ui.em.classList.remove('on'); }
function emPlace() {
  const r = em.box || (em.box = (p => ({ left: p.left, top: p.top, bottom: p.bottom, width: p.width }))(em.at.getBoundingClientRect())), w = ui.em.offsetWidth || 332, hh = ui.em.offsetHeight, W = document.documentElement.clientWidth, H = innerHeight, roof = 48;
  const up = r.top - hh - 10 >= roof; Object.assign(ui.em.style, { left: Math.max(8, Math.min(W - w - 8, r.left + r.width / 2 - w / 2)) + 'px', top: (up ? r.top - hh - 10 : Math.max(roof, Math.min(H - hh - 8, r.bottom + 10))) + 'px' });
}
function emPin(e) { const p = emPins(), on = p.includes(e); emKeep({ emojiPins: on ? p.filter(x => x !== e) : [...p, e].slice(-40) }); emDraw(); emPlace(); }
async function emUse(e) {
  const c = { ...(S.emojiCount || {}) }; c[e] = (c[e] || 0) + 1; const k = Object.keys(c); if (k.length > 120) for (const x of k.sort((a, b) => c[a] - c[b]).slice(0, 30)) delete c[x]; emKeep({ emojiCount: c });
  if (!em.m) return void insertText(e); const id = em.m; emClose(); let r = ''; try { r = await emPress(id, e); } catch (x) { logErr('reaction', x); }
  if (r === 'open') toast(tr2('دوس على الإيموجي من لوحة واتساب.', 'Press the emoji in WhatsApp\'s own panel.'), { icon: 'smile' }); else if (!r) toast(tr2('ماعرفتش أحط الإيموجي على الرسالة.', 'Could not react.'), { error: true });
}
// The reaction goes on by WhatsApp's own buttons: its row, and when the emoji is not there, its own panel. Nothing is sent from inside.
// 'done' = pressed, 'open' = its panel is left open for him to choose, '' = its buttons did not come
const emBare = s => String(s || '').replace(/[\uFE0E\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, '');
const emCells = () => $$('[role="gridcell"][data-emoji-index]').filter(x => !x.closest('#gx-root, footer'));
let emBusy = false;
async function emPress(id, e) {
  const m = matOf(id); if (!m || emBusy) return ''; emBusy = true; const root = document.documentElement, want = emBare(e); root.classList.add('gx-emgo');
  try {
    m.scrollIntoView({ block: 'nearest' }); mmHover(m); const b = await waitFor(() => $('[data-testid="reaction-entry-point"]', m), 800, 25); if (!b) return ''; realClick(b);
    const plus = await waitFor(trayPlus, 1500, 25); if (!plus) return ''; const row = $$('img', reactRow(plus)).find(x => emBare(x.alt) === want);
    if (row) { realClick(row.closest('button, [role="button"]') || row); return 'done'; }
    realClick(plus); if (!await waitFor(() => emCells().length, 2500, 30)) return '';
    const cell = await emFind(want); if (!cell) return 'open'; realClick(cell);
    return await waitFor(() => !emCells().length, 900, 40) ? 'done' : 'open'; // still there = it asks for a skin colour
  } finally { emBusy = false; root.classList.remove('gx-emgo'); }
}
async function emFind(want) { // the panel draws only the rows in view, so it is walked down once
  const hit = () => emCells().find(x => emBare(x.getAttribute('aria-label')) === want); let c = hit(); if (c) return c;
  let box = emCells()[0]; while (box && !(box.scrollHeight > box.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement; if (!box) return null;
  const end = performance.now() + 6000; box.scrollTop = 0; await sleep(40);
  while (performance.now() < end) { if ((c = hit())) return c; const at = box.scrollTop; box.scrollTop = at + Math.max(80, box.clientHeight * .7); await sleep(35); if (box.scrollTop <= at + 1) { await sleep(60); return hit() || null; } }
  return null;
}
const emBtn = (e, pinned) => h('button', { class: 'gx-em' + (pinned ? ' pin' : ''), 'aria-label': e, onmousedown: x => x.preventDefault(), onclick: () => em.add ? emPin(e) : emUse(e), oncontextmenu: x => { x.preventDefault(); emPin(e); } }, e);
function emDraw() {
  const pins = emPins(), sec = (t, l, cls) => [h('h4', { dir: 'auto' }, t), h('div', { class: 'gx-emgrid ' + (cls || '') }, l)];
  const add = h('button', { class: 'gx-em gx-emadd', 'aria-label': tr2('ثبّت إيموجي', 'Pin an emoji'), onmousedown: x => x.preventDefault(), onclick: () => { em.add = !em.add; emDraw(); emPlace(); if (em.add) riseIn($$('.gx-emgrid.all', ui.em)); } }, icon(em.add ? 'check' : 'plus'));
  setKids(ui.em, ...sec(tr2('المثبّتة', 'Pinned'), [pins.map(e => emBtn(e, em.add)), add]), ...(em.add ? sec(tr2('دوس على أي واحد يتثبّت، ودوس تاني يتشال', 'Press one to pin it, press again to remove it'), emSplit(EM_ALL).map(e => { const b = emBtn(e); b.classList.toggle('on', pins.includes(e)); return b; }), 'all') : sec(tr2('بتستخدمهم أكتر', 'You use most'), emMost().map(e => emBtn(e)))),
    h('footer', { dir: DIR() }, em.add ? h('button', { class: 'gx-act primary', onclick: () => add.click() }, icon('check'), tr2('تمام', 'Done')) : h('button', { class: 'gx-act', onmousedown: x => x.preventDefault(), onclick: emFull }, icon('smile'), em.m ? tr2('كل الإيموجيز', 'All emojis') : tr2('الكل + ستيكرات', 'All + stickers'))));
}
async function emFull() { // WhatsApp's own big one
  const o = em; emClose(); if (!o.m) { const b = $$('#main footer button, #main footer [role="button"]').find(isEmojiBtn); if (b) realClick(b); return; }
  const m = matOf(o.m); if (!m) return; m.scrollIntoView({ block: 'nearest' }); mmHover(m); const b = await waitFor(() => $('[data-testid="reaction-entry-point"]', m), 800); if (!b) return; realClick(b); const p = await waitFor(() => trayPlus(), 1500); if (p) realClick(p);
}
// the small row of reactions keeps its plus; what the plus opens is ours
const reactRow = b => { const c = b && b.closest('[data-menu-content], [role="menu"], [role="dialog"]'); return c && !c.closest('#gx-root') && $$('img', c).length >= 4 && $$('img', c).length <= 12 && !$('[role="menuitem"]', c) ? c : null; };
const trayPlus = () => $$('[data-menu-content] button, [role="dialog"] button').find(b => b.offsetWidth && !$('img', b) && reactRow(b));
trusted(e => {
  if (!e.isTrusted || !e.target.closest) return; const b = e.target.closest('button, [role="button"]'), row = b && !b.closest('#main footer, #gx-root') && !$('img', b) && reactRow(b); if (!row || !mmFor || !mmFor.m.isConnected) return;
  if (!take(e)) return; const r = b.getBoundingClientRect(), id = matId(mmFor.m), box = { left: r.left, top: r.top, bottom: r.bottom, width: r.width }; if (mm) mmLeave(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true })); emOpen({ box, m: id });
});

// ---- the icon beside a message: one button that goes to the message under the mouse. It opens the row of icons above it
let mbAt = null, mbSkip = false;
const mmHover = m => { const r = m.getBoundingClientRect(); for (const t of ['pointerover', 'mouseover', 'mousemove']) (m.firstElementChild || m).dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: r.left + 20, clientY: r.top + 10, view: window })); };
function mbOpen(m) {
  const s = $$('.selectable-text, [data-testid="selectable-text"]', m).find(x => !x.closest('a, [data-testid*="quoted"]')), to = s || $('[data-testid="msg-meta"]', m) || m.firstElementChild || m, r = to.getBoundingClientRect();
  to.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + Math.min(12, r.width / 2), clientY: Math.max(70, r.top + 6), view: window, button: 2 }));
}
listen(window, 'mouseover', e => {
  const row = e.target.closest && e.target.closest('#main [data-id]'); if (!row || !ui.mb) return; const m = $('[data-gx]', row); if (!m || m === mbAt && ui.mb.parentElement === m) return; mbAt = m; fwdMark(m); requestAnimationFrame(() => fwdMark(m)); for (const ms of [40, 130, 320]) setTimeout(() => m.isConnected && fwdMark(m), ms); ui.mb.className = 'gx-mb ' + matSide(m); m.append(ui.mb);
}, { passive: true, capture: true });

// ---- the circles outside: a chat he has read in this window leaves the screen by itself
const bubbled = new Set();
async function seenHere() {
  if (!bubbled.size || popOn || locked || document.hidden || !chatOpen()) return; let a = null; try { a = wa('WAWebCollections').Chat.getActive(); } catch {}
  for (const n of new Set([chatTitle(), a ? String(a.formattedTitle || a.name || '').trim() : ''])) if (n && bubbled.has(n) && await ipcRenderer.invoke('x:seen', n)) bubbled.delete(n);
}
setInterval(seenHere, 1000); listen(window, 'focus', () => setTimeout(seenHere, 150));

function buildPlus() {
  ui.plus = h('div', { id: 'gx-plus', role: 'toolbar', dir: 'ltr' }, PLUS.map(([k, ic, ar, en, run]) => { const l = tr2(ar, en); return h('button', { 'data-k': k, 'aria-label': l, onclick: () => { plusClose(); run instanceof RegExp ? plusTheirs(run, l) : run(); } }, icon(ic)); }));
  ui.em = h('div', { id: 'gx-em', role: 'dialog', dir: DIR(), 'aria-label': tr2('إيموجي', 'Emojis') });
  ui.mb = h('button', { class: 'gx-mb', type: 'button', tabindex: '-1', 'aria-label': tr2('اختيارات الرسالة', 'Message options'), onpointerdown: e => { mbSkip = !!mm && mm.m === mbAt; e.stopPropagation(); }, onclick: e => { e.stopPropagation(); e.preventDefault(); if (mbSkip) { mbSkip = false; if (mm) mmLeave(); return; } if (mbAt) mbOpen(mbAt); } }, icon('more3'));
  listen(window, 'keydown', e => { if (e.key !== 'Escape' || !(plusOn() || emOn())) return; e.preventDefault(); e.stopImmediatePropagation(); plusClose(); emClose(); }, true);
  listen(window, 'resize', () => { plusClose(); emClose(); }); setInterval(barWatch, 700); return [ui.plus, ui.em];
}
