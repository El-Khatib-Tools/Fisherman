// Talks to the shell. Everything in app\web is joined into one closure by the shell.
// ---- our own mistakes stay ours: every place where our code is started by a timer, an event or a watcher catches its own error
// and writes it in our list (logErr), so it never becomes an error of the page. WhatsApp's own errors are not touched.
const guards = new WeakMap();
const oops = e => { try { logErr('caught', e); } catch {} };
const guard = f => {
  if (typeof f !== 'function') return f; let g = guards.get(f); if (g) return g;
  g = function (...a) { try { const r = f.apply(this, a); if (r && typeof r.then === 'function') r.then(null, oops); return r; } catch (e) { oops(e); } };
  guards.set(f, g); return g;
};
const listen = (t, type, f, o) => t.addEventListener(type, guard(f), o), unlisten = (t, type, f, o) => t.removeEventListener(type, guard(f), o);
// WhatsApp puts its own timers in place of the browser's after we have begun, and those can not stop one of ours: so we keep the browser's own, all four together
const T0 = { st: window.setTimeout.bind(window), si: window.setInterval.bind(window), ct: window.clearTimeout.bind(window), ci: window.clearInterval.bind(window) }, clearTimeout = T0.ct, clearInterval = T0.ci;
const setTimeout = (f, ...a) => T0.st(guard(f), ...a), setInterval = (f, ...a) => T0.si(guard(f), ...a), requestAnimationFrame = f => window.requestAnimationFrame(guard(f));
const MutationObserver = class extends window.MutationObserver { constructor(f) { super(guard(f)); } }, ResizeObserver = class extends window.ResizeObserver { constructor(f) { super(guard(f)); } };

const host = window.chrome.webview;
const hostPost = host.postMessage.bind(host);
const calls = new Map(); let callId = 0; const evs = {};
const ipcRenderer = {
  invoke(ch, ...a) { return new Promise(r => { const id = ++callId; calls.set(id, r); hostPost({ id, ch, a, k: SHELL_KEY }); }); },
  on(ch, f) { (evs[ch] = evs[ch] || []).push(guard(f)); },
  emit(ch, _n, ...a) { (evs[ch] || []).forEach(f => f({}, ...a)); }
};
listen(host, 'message', e => {
  const d = e.data; if (!d) return;
  if (d.re) { const r = calls.get(d.re); calls.delete(d.re); if (r) r(d.v); return; }
  if (d.ev) (evs[d.ev] || []).forEach(f => { try { f({ objects: e.additionalObjects }, ...(d.a || [])); } catch (x) { console.error('[Light]', d.ev, x); } });
});
const sheets = {};
function putCSS(key, text) {
  if (!sheets[key]) { sheets[key] = new CSSStyleSheet(); }
  sheets[key].replaceSync(text || '');
  if (!document.adoptedStyleSheets.includes(sheets[key])) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheets[key]];
}
// WhatsApp may set its own list of sheets: put ours back
function keepCSS() { const miss = Object.values(sheets).filter(s => !document.adoptedStyleSheets.includes(s)); if (miss.length) document.adoptedStyleSheets = [...document.adoptedStyleSheets, ...miss]; }

// ---- page bridge: hands files to WhatsApp's own file pickers and catches its notifications
(() => {
  const gx = { armed: null };
  const proto = HTMLInputElement.prototype;
  const origClick = proto.click, origPicker = proto.showPicker;
  function hand(input) {
    if (input.type !== 'file' || !gx.armed || Date.now() > gx.armed.until) return false;
    const files = gx.armed.files; gx.armed = null;
    const dt = new DataTransfer(); files.forEach(f => dt.items.add(f));
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    window.postMessage({ __gxr: 'consumed' }, location.origin);
    return true;
  }
  proto.click = function () { if (hand(this)) return; return origClick.apply(this, arguments); };
  if (origPicker) proto.showPicker = function () { if (hand(this)) return; return origPicker.apply(this, arguments); };
  // an input that is really clicked while files are waiting (a <label>, or a click event) gets them too
  listen(window, 'click', e => { if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'file' && hand(e.target)) { e.preventDefault(); } }, true);
  window.__lightArm = files => { gx.armed = files ? { files, until: Date.now() + 8000 } : null; };
  const N = window.Notification;
  if (N) {
    const GN = function (title, opts) {
      const t = new EventTarget(); t.close = () => {}; t.title = title;
      try { ipcRenderer.emit('x:notif', null, { title: String(title || ''), body: String(opts && opts.body || ''), icon: String(opts && opts.icon || '') }); } catch {}
      return t;
    };
    GN.requestPermission = cb => { if (cb) cb('granted'); return Promise.resolve('granted'); };
    Object.defineProperty(GN, 'permission', { get: () => 'granted' });
    window.Notification = GN;
  }
  if (window.ServiceWorkerRegistration) ServiceWorkerRegistration.prototype.showNotification = function (title, opts) { new window.Notification(title, opts); return Promise.resolve(); };
})();
const armFiles = window.__lightArm; delete window.__lightArm;
