// While WhatsApp starts: our own screen from the first picture on, with the fisherman waiting. When the page stands still he pulls out a golden fish, and a wave of colours opens from it.
// Everything is in its own shadow root and in the top layer, so WhatsApp's own styles, windows and list can not show through or change it.
const LOAD_DOTS = ['#D97757', '#F2A65A', '#F6D365', '#7FC8A9', '#6d92e6', '#B08BE0', '#EE8FB0', '#ffffff'];
const loadT = window.__gxLoad = { at: Math.round(performance.now()) }; let loadHost = null, loadBusy = false, loadHush = null;
const LOAD_CSS = `
:host { all: initial; position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; background: transparent; direction: ltr; }
:host::backdrop { display: none; } * { box-sizing: border-box; }
.cover { position: absolute; inset: 0; will-change: transform; } .bg { position: absolute; inset: 0; background: radial-gradient(circle at 50% 46%, color-mix(in srgb, var(--a) 20%, var(--b)), var(--b) 62%); } .bar { position: absolute; inset: 0 0 auto; height: 44px; -webkit-app-region: drag; app-region: drag; }
.wave { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 6; }
`;
function loadShow() {
  if (loadHost || !document.documentElement) return; const E = (c, st, t = 'div') => { const x = document.createElement(t); x.className = c; if (st) for (const [k, v] of Object.entries(st)) k[0] === '-' ? x.style.setProperty(k, v) : x.style[k] = v; return x; };
  let c = null; try { c = JSON.parse(localStorage.getItem('gx-load')); } catch {} const P = PRESETS.fisher; if (!c || !c.b) c = { a: P.lightAccent, b: P.dark, f: '#eef7f6', ar: /^ar/i.test(navigator.language) };
  const host = loadHost = document.createElement('div'); host.id = 'gx-load'; host.setAttribute('popover', 'manual'); for (const k of ['a', 'b', 'f']) host.style.setProperty('--' + k, c[k]); host.style.setProperty('--k', fishK() + 'px');
  const r = host.attachShadow({ mode: 'open' }), sh = new CSSStyleSheet(); sh.replaceSync(LOAD_CSS + FISH_CSS + FISH_FLOAT); r.adoptedStyleSheets = [sh];
  const cover = E('cover'); cover.append(E('bg'), ...fishScene(E, c.ar), E('bar')); r.append(cover); document.documentElement.append(host); try { host.showPopover(); } catch { host.style.zIndex = '2147483647'; } loadHush = fishTalk(r, c.ar); loadT.shown = Math.round(performance.now());
  const up = () => { if (!loadT.up) { loadT.up = Math.round(performance.now()); ipcRenderer.invoke('x:load-up', c.a, c.b, c.f || '#eef7f6'); } }; requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(up, 60))); setTimeout(up, 700); // drawn: the program lets the page in over its own picture
}
listen(window, 'resize', () => { if (loadHost && !loadBusy) loadHost.style.setProperty('--k', fishK() + 'px'); });
function loadGone() { if (loadHush) loadHush(); loadHush = null; if (loadHost) loadHost.remove(); loadHost = null; loadBusy = false; loadT.done = Math.round(performance.now()); }
async function loadWipe() {
  if (!loadHost || loadBusy) return; loadT.ready = Math.round(performance.now()); if (document.hidden || popOn) return loadGone(); loadBusy = true; if (loadHush) loadHush();
  const host = loadHost, r = host.shadowRoot, q = c => r.querySelector(c), T = Math.PI * 2, late = setTimeout(() => { if (loadHost === host) loadGone(); }, 9000), from = await fishCatch(r, sleep); if (loadHost !== host) return clearTimeout(late);
  const H = innerHeight, W = innerWidth, cv = document.createElement('canvas'), g = cv.getContext('2d'), cx = from.x, cy = from.y, far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.16; cv.className = 'wave'; cv.width = W; cv.height = H;
  const step = 95, one = 820, L = [...LOAD_DOTS.slice(0, 7), ''], start = i => i === L.length - 1 ? one : i * step, end = start(L.length - 1) + one, drops = Array.from({ length: 34 }, (_, i) => ({ t: T * (i + Math.random() * .8) / 34, s: 5 + Math.random() * 15, k: 1.05 + Math.random() * .16, c: LOAD_DOTS[i % 7] }));
  const size = (ms, i) => far * Math.pow(Math.min(1, Math.max(0, (ms - start(i)) / one)), 1.9);
  const draw = ms => {
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    L.forEach((c, i) => { const R = size(ms, i); if (R <= 0) return; const m = Math.min(R * .13, 30); g.globalCompositeOperation = c ? 'source-over' : 'destination-out'; g.fillStyle = c || '#000'; g.beginPath();
      for (let k = 0; k <= 180; k++) { const t = T * k / 180, x = R + m * (Math.sin(t * 9 + ms / 130 + i) + .55 * Math.sin(t * 5 - ms / 170 + i * 2)); g.lineTo(cx + x * Math.cos(t), cy + x * Math.sin(t)); } g.fill();
      if (!i) for (const d of drops) { g.fillStyle = d.c; g.beginPath(); g.arc(cx + R * d.k * Math.cos(d.t), cy + R * d.k * Math.sin(d.t), Math.min(d.s, R * .1), 0, T); g.fill(); } });
  };
  q('.cover').append(cv); q('.gold').style.zIndex = 7; q('.gold').animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: one, fill: 'forwards' }); let ms = 0, last = 0, clean = false; loadT.frames = 0; // a slow picture makes it wait, it does not jump
  const tick = now => { if (loadHost !== host) return; if (last) ms += Math.min(now - last, 40); last = now; loadT.frames++; draw(ms);
    if (!clean && ms >= one) { clean = true; $$('.bg, .sea, .pier, .say', r).forEach(x => x.remove()); } // the first colour covers everything: what is under it can go, and the page shows through the hole
    if (ms > end - 450) host.style.pointerEvents = 'none'; if (ms < end) requestAnimationFrame(tick); else { clearTimeout(late); loadGone(); } };
  requestAnimationFrame(tick);
}
// ready: our sections are drawn and nothing has moved in them for a moment. Without a login the code to scan must show, and it never keeps him waiting for ever
function loadLook(t0) {
  const mine = loadHost;
  let sig = '', since = 0, asks = 0; const t = setInterval(() => {
    if (!loadHost || loadHost !== mine) return clearInterval(t); const now = performance.now(), up = !!document.getElementById('gx-root'), n = cells().length, k = [n, $$('.gx-g').length, $$('.gx-g .gx-face, .gx-g .gx-p').length, document.documentElement.classList.contains('gx-light')].join(); if (k !== sig) { sig = k; since = now; }
    const side = $('#pane-side'), app = $('#app'), code = up && !side && $$('canvas').some(x => x.offsetWidth > 120), full = up && n > 0 && (!groupsOn() || $('.gx-g')), still = now - since;
    // nothing to press here: he always opens by himself, on the chats, on the code to scan, or on whatever else WhatsApp has stopped at (an empty account, a question, an error)
    const stop = up && !code && !full && still > 4000 && now - t0 > 6000 && !$$('progress, [role="progressbar"]').some(x => x.offsetWidth) && (side || (app && $$('button, [role="button"]', app).some(x => x.offsetWidth))); if (!stop) asks = 0; else asks = asks || now; const other = stop && now - asks > 3000; // the code comes a moment after its page
    if (!(up && locked) && !((full || code) && still > 550 && now - t0 > 1300) && !other && now - t0 < 90000) return;
    clearInterval(t); try { const st = document.documentElement.style, a = st.getPropertyValue('--gx-accent').trim(), b = st.getPropertyValue('--gx-tint-rgb').trim(); if (a && b) localStorage.setItem('gx-load', JSON.stringify({ a, b: `rgb(${b})`, f: document.documentElement.classList.contains('gx-light') ? '#173540' : '#eef7f6', ar: LANG !== 'en' })); } catch {} loadT.why = locked ? 'lock' : full ? 'list' : code ? 'code' : other ? 'screen' : 'time'; ipcRenderer.invoke('x:load-end', loadT.why, Math.round(performance.now())); loadWipe();
  }, 100);
}
const loadBegin = () => { loadShow(); loadLook(performance.now()); };
if (document.documentElement) loadBegin(); else { const mo = new MutationObserver(() => { if (document.documentElement) { mo.disconnect(); loadBegin(); } }); mo.observe(document, { childList: true }); }
