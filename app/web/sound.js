// The sound of a new message: which one, how loud, or none. WhatsApp still decides WHEN to ring; we only decide WHAT is heard.
const TONES = [['whatsapp', 'واتساب', 'WhatsApp'], ['drop', 'نقطة', 'Drop'], ['pop', 'بوب', 'Pop'], ['wood', 'خشب', 'Wood'], ['glass', 'زجاج', 'Glass'], ['bell', 'جرس', 'Bell'], ['soft', 'هادي', 'Soft'], ['idea', 'فكرة', 'Idea'], ['message', 'رسالة', 'Message'], ['like', 'لايك', 'Like']];
const toneCache = new Map(); let toneRun = 0, toneCtx = null, toneOld = null, toneSaid = [], rang = 0;
const toneVol = () => Math.max(0, Math.min(100, Number(S.toneVol ?? 100))) / 100, toneOff = () => S.toneOn === false || !toneVol();
ipcRenderer.on('x:notif', (_e, d) => { if (d.title) { toneSaid.push([performance.now(), d.title]); if (toneSaid.length > 20) toneSaid.shift(); } });

// WhatsApp keeps one sound object; asked to play once while we hold the play button, it shows us which
function theirTone(play) {
  const P = HTMLMediaElement.prototype, real = P.play; let el = null;
  P.play = function () { el = this; return Promise.resolve(); };
  try { play(); } catch {} finally { P.play = real; }
  return el;
}
async function tonePlay(name, vol) { // vol 0..1; true = it really played
  const run = ++toneRun; if (toneCtx) { toneCtx.close().catch(() => {}); toneCtx = null; }
  if (name === 'whatsapp') { if (!toneOld) return false; const el = theirTone(toneOld); if (!el) return false; el.volume = vol; el.currentTime = 0; await el.play(); return true; }
  let b = toneCache.get(name); if (!b) { const d = await ipcRenderer.invoke('x:tone', name); if (!d) return false; const s = atob(d); b = Uint8Array.from(s, c => c.charCodeAt(0)); toneCache.set(name, b); }
  if (run !== toneRun) return false;
  const c = toneCtx = new AudioContext(), g = c.createGain(), n = c.createBufferSource(); g.gain.value = vol * vol; // the ear hears loudness that way
  n.buffer = await c.decodeAudioData(b.buffer.slice(0)); n.connect(g).connect(c.destination); if (c.state !== 'running') await Promise.race([c.resume(), sleep(400)]);
  const end = () => { if (toneCtx === c) toneCtx = null; c.close().catch(() => {}); }; n.onended = end; n.start(); if (n.buffer.duration > 8) n.stop(c.currentTime + 8); // a whole song is cut after 8 seconds
  return c.state === 'running';
}
async function ring() {
  if (toneOff()) return; const t0 = performance.now(); await sleep(120); // who wrote is said at about the same moment
  const who = toneSaid.filter(x => x[0] > t0 - 900).map(x => x[1]); if (who.length && who.every(isQuiet)) return; // chats he silenced make no sound either
  if (performance.now() - rang < 400) return; rang = performance.now();
  try { if (!(await tonePlay(S.tone || 'whatsapp', toneVol())) && S.tone && S.tone !== 'whatsapp') await tonePlay('whatsapp', toneVol()); } catch (e) { logErr('ring', e); }
}
function hookTone() {
  if (toneOld) return true; const m = wa('WAWebNotificationTone'); if (!m || typeof m.playNotification !== 'function') return false;
  const old = m.playNotification; try { m.playNotification = ring; } catch {} if (m.playNotification !== ring) return false; toneOld = () => old.call(m); return true;
}
{ let n = 0; const t = setInterval(() => { if (hookTone() || (waUp() && ++n > 240)) clearInterval(t); }, 500); }

// ---- the box under the bell on top
function buildSound() { ui.belbox = h('div', { id: 'gx-belbox', class: 'gx-panel', dir: DIR(), role: 'dialog', 'aria-label': tr2('صوت الإشعار', 'Notification sound'), onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape') closeSound(); } }); listen(window, 'pointerdown', e => { if (!ui.belbox.contains(e.target) && !ui.tBell.contains(e.target)) closeSound(); }, true); return [ui.belbox]; }
function closeSound() { if (!ui.belbox || !ui.belbox.classList.contains('on')) return; ui.belbox.classList.remove('on'); ui.tBell.setAttribute('data-tip', tr('Notification sound')); }
function bellIcon() { if (!ui.tBell) return; const off = toneOff(); if (ui.tBell.dataset.off === String(off)) return; ui.tBell.dataset.off = String(off); setKids(ui.tBell, icon(off ? 'belloff' : 'bell')); }
const LIVES = [[5, '5 د', '5m'], [15, '15 د', '15m'], [30, '30 د', '30m'], [60, 'ساعة', '1h'], [0, 'لأ', 'No']];
function drawSound() {
  const put = p => { S = { ...S, ...p }; set(p); drawSound(); bellIcon(); }, now = S.tone || 'whatsapp', vol = Math.round(toneVol() * 100), on = S.toneOn !== false;
  const num = h('b', { class: 'gx-belnum' }, vol + '%');
  const range = h('input', { type: 'range', class: 'gx-range', min: 0, max: 100, step: 1, value: vol, 'aria-label': tr2('علوّ الصوت', 'Volume'), style: { '--p': vol + '%' },
    oninput: e => { const v = +e.target.value; e.target.style.setProperty('--p', v + '%'); num.textContent = v + '%'; S = { ...S, toneVol: v }; bellIcon(); }, onchange: e => { set({ toneVol: +e.target.value }); tonePlay(S.tone || 'whatsapp', toneVol()).catch(() => {}); } });
  const all = S.toneName ? [...TONES, ['own', S.toneName, S.toneName]] : TONES;
  setKids(ui.belbox, h('div', { class: 'gx-belrow' }, h('b', null, tr2('صوت الإشعار', 'Notification sound')), h('button', { class: 'gx-sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), 'aria-label': tr2('صوت الإشعار', 'Notification sound'), onclick: () => put({ toneOn: !on }) })),
    h('div', { class: 'gx-belin' + (on ? '' : ' off') }, h('div', { class: 'gx-belrow' }, h('small', null, tr2('العلوّ', 'Volume')), h('div', { class: 'gx-belvol' }, range), num),
      h('div', { class: 'gx-tones' }, all.map(([k, ar, en]) => h('button', { 'data-v': k, 'aria-pressed': String(k === now), title: tr2('دوس تسمعه وتختاره', 'Press to hear and choose'), onclick: () => { put({ tone: k }); tonePlay(k, toneVol() || .6).catch(() => {}); } }, icon(k === now ? 'check' : 'play'), h('span', null, h('bdi', null, tr2(ar, en)))))),
      h('button', { class: 'gx-act', onclick: async () => { const r = await ipcRenderer.invoke('x:tone-pick'); if (!r) return; if (r.error) return toast(tr2('الملف ده كبير أو مش صوت.', 'Too big, or not a sound.'), { error: true }); toneCache.delete('own'); put({ tone: 'own', toneName: r.name }); tonePlay('own', toneVol() || .6).then(ok => ok || toast(tr2('الصوت ده ماشتغلش، جرّب ملف تاني.', 'Could not play this file.'), { error: true }), () => toast(tr2('الصوت ده ماشتغلش، جرّب ملف تاني.', 'Could not play this file.'), { error: true })); } }, icon('folder'), tr2('اختار صوت من عندك', 'Choose your own file'))),
    h('div', { class: 'gx-bellife' }, h('small', null, tr2('الدواير تختفي لوحدها بعد', 'Circles leave by themselves after')), h('div', { class: 'gx-seg' }, LIVES.map(([v, ar, en]) => h('button', { class: Number(S.bubbleLife ?? 15) === v ? 'on' : '', onclick: () => put({ bubbleLife: v }) }, tr2(ar, en))))));
}
function toggleSound() {
  if (locked) return; if (ui.belbox.classList.contains('on')) return closeSound(); closeSection(); closeMenu(); drawSound(); ui.belbox.classList.add('on'); ui.tBell.removeAttribute('data-tip');
  const r = ui.tBell.getBoundingClientRect(), w = ui.belbox.offsetWidth; ui.belbox.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px'; ui.belbox.style.top = r.bottom + 10 + 'px';
  play(ui.belbox, [{ opacity: 0, transform: 'translateY(-10px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: SPRING });
}
