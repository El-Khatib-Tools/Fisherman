// Sending from the small chat of a bubble. A file over it brings a tray down: Photo or Document, then a few changes,
// then a tick to send or a cross to leave it. WhatsApp's own preview does the sending, unseen behind the tray.
Object.assign(ICONS, { rotl: ['M4 5v5h5', 'M4.600 10a8 8 0 1 1-.4 5'], rotr: ['M20 5v5h-5', 'M19.400 10a8 8 0 1 0 .4 5'], crop: ['M7 2v15h15', 'M2 7h15v15'], brush: ['M4 20c3 0 4-1 4-3a2.500 2.500 0 0 1 5 0c0 3-3 4-9 3z', 'M12 14l8-10'] });
let tray = null, trayKey = 0; // { files: [{ f, url, bmp, rot, ratio, ox, oy, name }], i, kind, step, chat, text, job }
const TRAY_CUTS = [[0, 'الأصلي', 'Original'], [1, '1:1'], [4 / 5, '4:5'], [9 / 16, '9:16'], [16 / 9, '16:9']];
const trayPic = x => /^image\/(jpeg|png|webp|bmp|avif)$/.test(x.f.type), trayExt = n => (n.match(/\.[^.\s]{1,8}$/) || [''])[0];
const trayCaption = () => $('[data-testid="drawer-middle"] [data-testid="media-caption-input-container"]');
// WhatsApp's preview is a side page, and side pages are hidden in the small chat: it has to be let through, or sending hangs
const trayPrev = () => document.documentElement.classList.toggle('gx-prev', popOn && !!trayCaption());
setInterval(trayPrev, 250);

function buildTray() {
  ui.tray = h('div', { id: 'gx-tray', dir: DIR() });
  listen(window, 'keydown', e => {
    if (!tray || locked) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); trayClose(); }
    else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && tray.step === 2 && !(e.target.closest && e.target.closest('#gx-tray button'))) { e.preventDefault(); e.stopImmediatePropagation(); traySend(); }
  }, true);
  return [ui.tray];
}
// files: null while they are still being dragged
function trayOpen(files, kind) {
  if (tray && tray.job) return; const was = tray, ready = !!(files && files.length); if (was && !ready) return;
  if (was) trayFree();
  tray = { key: ++trayKey, files: (files || []).map(f => ({ f, url: isMedia(f) ? URL.createObjectURL(f) : '', rot: 0, ratio: 0, ox: .5, oy: .5, name: f.name.slice(0, f.name.length - trayExt(f.name).length), ext: trayExt(f.name) })), i: 0, step: 1, chat: chatTitle(), text: (was && was.text) || composeText(), kind: '', job: null };
  tray.media = ready && files.every(isMedia); if (ready && !tray.media) kind = 'document';
  if (ready && kind) { tray.kind = kind; tray.step = 2; }
  $$('.gx-toast').forEach(x => x.remove()); trayDraw(); ui.tray.classList.add('on');
  if (!was || !ui.tray.gxUp) play(ui.tray, [{ opacity: 0, transform: 'translateY(-150px) scaleY(.7)' }, { opacity: 1, offset: .35 }, { opacity: 1, transform: 'none' }], { duration: 520, easing: SPRING }); ui.tray.gxUp = true;
}
function trayFree() { if (tray) for (const x of tray.files) { if (x.url) URL.revokeObjectURL(x.url); if (x.bmp && x.bmp.close) x.bmp.close(); } }
function trayClose() {
  if (!tray) return; if (tray.job) { tray.job.stop = true; return; } // it is on its way: stop before the send button is pressed
  trayFree(); tray = null; ui.tray.gxUp = false; ui.tray.classList.remove('on'); const b = composeBox(); if (b && popOn) b.focus();
}
function trayKind(k) { if (k === 'media' && !tray.media) return; const grow = tray.step === 1; tray.kind = k; tray.step = 2; trayDraw(); if (grow) riseIn([...ui.tray.children]); }

function trayDraw() {
  const t = tray, one = t.files[t.i];
  const pick = (k, ic, a, b, sa, sb) => h('button', { class: 'gx-tpick' + (k === 'media' && t.files.length && !t.media ? ' dim' : ''), 'data-kind': k, onclick: () => t.files.length && trayKind(k) }, icon(ic), h('b', null, tr2(a, b)), h('small', null, tr2(sa, sb)));
  if (t.step === 1) return setKids(ui.tray, h('div', { class: 'gx-tpicks' }, pick('media', 'image', 'صورة', 'Photo', 'بتظهر في الشات', 'Shown in the chat'), pick('document', 'doc', 'دوكيمنت', 'Document', 'بالجودة الأصلية', 'Original quality')),
    t.files.length ? h('button', { class: 'gx-tround no', 'aria-label': tr2('ماتبعتش', 'Do not send'), onclick: trayClose }, icon('x')) : h('small', { class: 'gx-thint' }, tr2('سيب الملف هنا', 'Drop it here')));
  const photo = t.kind === 'media', seg = (k, l) => h('button', { class: t.kind === k ? 'on' : '', disabled: k === 'media' && !t.media ? 'true' : null, onclick: () => trayKind(k) }, l);
  const tool = (ic, l, f, on) => h('button', { class: 'gx-ttool' + (on ? ' on' : ''), title: l, 'aria-label': l, onclick: f }, icon(ic));
  const view = h('div', { class: 'gx-tview' });
  if (photo && trayPic(one)) { const c = h('canvas'); view.append(c); trayShow(one, c); trayPan(one, c); }
  else if (photo) view.append(one.f.type.startsWith('video/') ? h('video', { src: one.url, muted: 'true', controls: 'true', preload: 'metadata' }) : h('img', { src: one.url }));
  else view.append(h('div', { class: 'gx-tdoc' }, h('i', { class: 'gx-lext', 'data-e': svType(one.ext.slice(1).toLowerCase()) }, (one.ext.slice(1) || '?').slice(0, 4).toUpperCase()), h('span', null, h('span', { class: 'gx-tname' }, h('input', { class: 'gx-input', dir: 'auto', spellcheck: 'false', value: one.name, 'aria-label': tr2('اسم الملف', 'File name'), oninput: e => { one.name = e.target.value; } }), one.ext ? h('code', null, one.ext) : null), h('small', { dir: 'ltr' }, fmtSize(one.f.size)))));
  setKids(ui.tray,
    h('div', { class: 'gx-seg' }, seg('media', tr2('صورة', 'Photo')), seg('document', tr2('دوكيمنت', 'Document'))), view,
    t.files.length > 1 ? h('div', { class: 'gx-tstrip' }, t.files.map((x, i) => h('button', { class: i === t.i ? 'on' : '', title: x.f.name, onclick: () => { t.i = i; trayDraw(); } }, x.url && x.f.type.startsWith('image/') ? h('img', { src: x.url }) : h('span', null, (x.ext.slice(1) || '?').slice(0, 4).toUpperCase()), h('i', { 'aria-label': tr2('شيله', 'Remove'), onclick: e => { e.stopPropagation(); trayDrop(i); } }, icon('x'))))) : null,
    photo ? h('div', { class: 'gx-ttools' }, trayPic(one) ? [tool('rotr', tr2('لفّ يمين', 'Turn right'), () => { one.rot = (one.rot + 1) % 4; trayDraw(); }), tool('rotl', tr2('لفّ شمال', 'Turn left'), () => { one.rot = (one.rot + 3) % 4; trayDraw(); }),
      h('span', { class: 'gx-tcuts', dir: 'ltr' }, TRAY_CUTS.map(([r, a, b]) => h('button', { class: one.ratio === r ? 'on' : '', onclick: () => { one.ratio = r; one.ox = one.oy = .5; trayDraw(); } }, b ? tr2(a, b) : a)))] : null, tool('brush', tr2('أدوات واتساب: رسم وكتابة وجودة عالية', 'WhatsApp’s tools: draw, text, HD'), () => trayTheirs())) : null,
    h('input', { class: 'gx-input gx-tcap', dir: 'auto', value: t.text, placeholder: tr2('اكتب تعليق (اختياري)', 'Caption (optional)'), oninput: e => { t.text = e.target.value; } }),
    h('div', { class: 'gx-tend' }, h('button', { class: 'gx-tround no', title: tr2('ماتبعتش', 'Do not send'), 'aria-label': tr2('ماتبعتش', 'Do not send'), onclick: trayClose }, icon('x')), h('button', { class: 'gx-tround yes', title: tr2('ابعت', 'Send'), 'aria-label': tr2('ابعت', 'Send'), onclick: () => traySend() }, icon('check'))));
}
function trayDrop(i) { const t = tray, x = t.files[i]; if (x.url) URL.revokeObjectURL(x.url); t.files.splice(i, 1); t.i = Math.min(t.i, t.files.length - 1); t.media = t.files.every(y => isMedia(y.f)); trayDraw(); }

// ---- the picture: turned, cut, and moved under the cut by dragging it
const trayBmp = async x => x.bmp || (x.bmp = await createImageBitmap(x.f));
function trayPaint(x, c, most) { // most: the longest sides it may have, or nothing for the full size
  const b = x.bmp, side = x.rot % 2, W = side ? b.height : b.width, H = side ? b.width : b.height, r = x.ratio || W / H, w = Math.min(W, H * r), hh = w / r, k = most ? Math.min(most[0] / w, most[1] / hh, 1) : 1;
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.scale(c.width / w, c.height / hh); g.translate(-(W - w) * x.ox, -(H - hh) * x.oy); g.translate(W / 2, H / 2); g.rotate(x.rot * Math.PI / 2); g.drawImage(b, -b.width / 2, -b.height / 2);
  return { w: W - w, h: H - hh, k };
}
async function trayShow(x, c) { const me = tray; try { await trayBmp(x); if (tray === me && c.isConnected) c.gxRoom = trayPaint(x, c, [720, 440]); } catch (e) { logErr('tray picture', e); } }
function trayPan(x, c) {
  listen(c, 'pointerdown', e => { const r = c.gxRoom; if (!r || (r.w < 1 && r.h < 1)) return; c.setPointerCapture(e.pointerId); const from = [e.clientX, e.clientY, x.ox, x.oy], z = c.width / c.getBoundingClientRect().width / r.k, lim = v => Math.max(0, Math.min(1, v));
    c.onpointermove = m => { if (r.w >= 1) x.ox = lim(from[2] - (m.clientX - from[0]) * z / r.w); if (r.h >= 1) x.oy = lim(from[3] - (m.clientY - from[1]) * z / r.h); trayPaint(x, c, [720, 440]); }; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; }; });
}
async function trayFile(x, kind) { // what is really sent: the file itself, unless he changed something
  if (kind === 'document') { const n = x.name.trim().replace(/[\\/:*?"<>|]/g, '') || x.f.name; return n + x.ext === x.f.name ? x.f : new File([x.f], n + (n.endsWith(x.ext) ? '' : x.ext), { type: x.f.type }); }
  if (!trayPic(x) || (!x.rot && !x.ratio)) return x.f;
  await trayBmp(x); const c = document.createElement('canvas'), png = x.f.type === 'image/png'; trayPaint(x, c); const b = await new Promise(r => c.toBlob(r, png ? 'image/png' : 'image/jpeg', .95)); if (!b) throw new Error('picture'); return new File([b], (x.name || 'photo') + (png ? '.png' : '.jpg'), { type: b.type });
}

// ---- sending
async function traySend(dry) {
  const t = tray; if (!t || t.job || t.step !== 2 || !t.files.length) return false; const root = document.documentElement, right = () => popOn && chatTitle() === t.chat && !t.job.stop;
  t.job = { stop: false }; ui.tray.classList.add('busy'); let ok = false;
  try {
    if (!right()) toast(tr2('الشات اتغيّر، فمابعتش.', 'The chat changed, so nothing was sent.'), { error: true });
    else { const files = []; for (const x of t.files) files.push(await trayFile(x, t.kind)); root.classList.add('gx-sendrun'); ok = await sendFiles(files, t.kind, right, { caption: t.text.trim(), dry }); }
  } catch (e) { logErr('tray', e); }
  finally { ui.tray.classList.remove('busy'); }
  const stopped = t.job.stop; t.job = null; if (dry) return ok;
  if (!ok && trayCaption() && stopped) await trayOff(); root.classList.remove('gx-sendrun'); // not sent and still open: WhatsApp's own preview shows, with its own button
  if (tray !== t) return ok;
  if (ok) { trayClose(); toast(tr2('اتبعت.', 'Sent.'), { icon: 'check', ms: 2500 }); }
  else if (stopped) { trayClose(); toast(tr2('اتلغى، مفيش حاجة اتبعتت.', 'Cancelled, nothing was sent.')); }
  else if (trayCaption()) { trayClose(); toast(tr2('ماتبعتش لوحده. دوس على زرار الإرسال بنفسك.', 'It did not go by itself. Press the send button yourself.'), { error: true, ms: 7000 }); }
  return ok;
}
async function trayTheirs() { // his files in WhatsApp's own editor, inside the small chat
  const t = tray; if (!t || t.job) return; t.job = { stop: false }; ui.tray.classList.add('busy'); let ok = false; try { const files = []; for (const x of t.files) files.push(await trayFile(x, 'media')); ok = await sendFiles(files, 'media', null, { caption: t.text.trim(), stay: true }); } catch (e) { logErr('tray editor', e); } ui.tray.classList.remove('busy'); t.job = null; if (ok && tray === t) { trayFree(); tray = null; ui.tray.gxUp = false; ui.tray.classList.remove('on'); }
}
// WhatsApp asks before it throws a caption or an edit away: that question is answered too, but only inside its own box
const trayAsk = () => $$('[role="dialog"], [role="alertdialog"], [data-testid="confirm-popup"], [data-animate-modal-popup]').filter(d => d.offsetWidth && !d.closest('#gx-root')).flatMap(d => $$('button, [role="button"]', d)).filter(b => b.offsetWidth);
async function trayOff(note) { // closes WhatsApp's preview without sending
  const yes = () => trayAsk().find(b => /discard|تجاهل|حذف/i.test(b.textContent + ' ' + (b.getAttribute('aria-label') || '')));
  for (let i = 0; i < 5 && (trayCaption() || yes()); i++) {
    const d = yes(); if (d) { realClick(d); await sleep(500); continue; }
    const x = $$('[data-testid="drawer-middle"] button, [data-testid="drawer-middle"] [role="button"]').find(b => b.offsetWidth && /^(x|ic-close|close)$/i.test(svgTitle(b))); if (x) realClick(x); await waitFor(() => yes() || !trayCaption(), 900, 60);
    if (note && !yes() && trayCaption()) note.push([!!x, $$('[role="dialog"]').length, ...$$('button, [role="button"]').filter(b => b.offsetWidth && !b.closest('#main, #side, #gx-root, .gx-sidecol, [data-testid="drawer-middle"]')).slice(0, 6).map(b => { const o = []; for (let e = b; e && e !== document.body && o.length < 7; e = e.parentElement) o.push(e.getAttribute('role') || e.getAttribute('data-testid') || [...e.attributes].map(a => a.name).filter(n => n.startsWith('data-')).join('+') || e.tagName); return b.textContent.slice(0, 24) + '<' + o.join('<'); })]);
  }
  return !trayCaption();
}
async function trayCaptionPut(text) { // true when WhatsApp's box really holds it
  // a box that is still hidden takes no focus, so it is asked again until it does
  const box = await waitFor(() => { trayPrev(); const b = trayCaption(); if (b) b.focus(); return b && document.activeElement === b ? b : null; }, 5000, 80); if (!box) return false; const bare = x => x.replace(/\s+/g, '');
  if (bare(box.innerText) && await wipeBox(box) < 0) return false; if (text) document.execCommand('insertText', false, text); await sleep(200);
  return bare(box.innerText) === bare(text);
}
