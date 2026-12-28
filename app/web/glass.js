// Look and tools. Adapted from Glasschat v1.2 (MIT, see licenses\Glasschat-LICENSE.txt).

window.__gxErrors = [];
const logErr = (where, e) => { try {
  window.__gxErrors.push(where + ': ' + (e && e.message || e));
  document.documentElement.dataset.gxErrors = JSON.stringify(window.__gxErrors.slice(-20));
  ipcRenderer.invoke('gx:err', where + ': ' + (e && e.stack || e)); } catch {} };

let S = {};
let VERSION = '';
let wallpaperURL = '';
let isDark = true;
let lastDarkSent = null;
let locked = false;
let dndOn = false;

// ------------------------------------------------------------------ themes & fonts
const PRESETS = {
  fisher:   { name: 'The fisherman', accent: '#f2b84b', lightAccent: '#1f8fa0', dark: '#0e222c', light: '#f3faf9', sw: 'linear-gradient(135deg,#0e222c,#1f8fa0 58%,#f2b84b)' },
  aurora:   { name: 'Aurora',   accent: '#2ee6b0', lightAccent: '#0f9e78', dark: '#0d1424', light: '#eef6f4', sw: 'linear-gradient(135deg,#0d1424,#1b3a4b 55%,#2ee6b0)' },
  midnight: { name: 'Midnight', accent: '#8b96ff', lightAccent: '#4f5bd5', dark: '#0a0d1f', light: '#eef0ff', sw: 'linear-gradient(135deg,#05071a,#1c2160 60%,#8b96ff)' },
  rose:     { name: 'Rosé',     accent: '#ff6fa5', lightAccent: '#d63f7a', dark: '#1d0f19', light: '#fff1f6', sw: 'linear-gradient(135deg,#1d0f19,#5a2142 55%,#ff9fc4)' },
  ocean:    { name: 'Ocean',    accent: '#36b9ff', lightAccent: '#0a84c9', dark: '#071a28', light: '#ecf7ff', sw: 'linear-gradient(135deg,#041422,#0d4a6e 55%,#5fd0ff)' },
  ember:    { name: 'Ember',    accent: '#ff8a3d', lightAccent: '#d9621a', dark: '#1c120a', light: '#fff4ea', sw: 'linear-gradient(135deg,#1c120a,#6b2f12 55%,#ffb46b)' },
  forest:   { name: 'Forest',   accent: '#7ed957', lightAccent: '#3f9a1f', dark: '#0d1a10', light: '#f0f9ec', sw: 'linear-gradient(135deg,#08130a,#1f4a23 55%,#a6eb7c)' },
  violet:   { name: 'Violet',   accent: '#b78cff', lightAccent: '#7c4ddb', dark: '#140d22', light: '#f5f0ff', sw: 'linear-gradient(135deg,#0f0a1c,#3b2370 55%,#c9a6ff)' },
  mono:     { name: 'Graphite', accent: '#dfe5ea', lightAccent: '#2b3440', dark: '#121416', light: '#f3f4f5', sw: 'linear-gradient(135deg,#0c0d0f,#3a3f45 55%,#d6dde3)' },
  classic:  { name: 'Classic',  accent: '#25d366', lightAccent: '#08a05a', dark: '#0b141a', light: '#f0f2f5', sw: 'linear-gradient(135deg,#0b141a,#103529 55%,#25d366)' }
};
const FB = '"Segoe UI", system-ui, sans-serif';
const FONTS = {
  dubai:    { label: 'Dubai', note: 'Soft Arabic (default)', stack: `Dubai, ${FB}` },
  cairo:    { label: 'Cairo', note: 'Bold, wide', stack: `Cairo, ${FB}` },
  tajawal:  { label: 'Tajawal', note: 'Light, tidy Arabic', stack: `"Tajawal Medium", Tajawal, ${FB}` },
  rubik:    { label: 'Rubik', note: 'Friendly, rounded', stack: `Rubik, ${FB}` },
  segoe:    { label: 'Segoe UI', note: 'Native Windows 11', stack: `"Segoe UI Variable Text", ${FB}` },
  inter:    { label: 'Inter', note: 'Crisp and neutral', stack: `Inter, Cairo, ${FB}` },
  whatsapp: { label: 'WhatsApp', note: 'Original font', stack: '' }
};
// fonts for reading the chat, all with Arabic letters. Only the ones this PC has are offered. k = how much bigger to draw a font whose letters are small
const CHAT_FONTS = {
  dubai: ['Dubai', 1], graphik: ['Graphik Arabic', 1], cairo: ['Cairo', 1], tajawal: ['Tajawal Medium', 1.05], bukra: ['29LT Bukra Regular', .95], rubik: ['Rubik', 1], lyon: ['Lyon Arabic Display', 1.12], segoe: ['Segoe UI', 1], tahoma: ['Tahoma', 1],
  naskh: ['DecoType Naskh', 1.3], simplified: ['Simplified Arabic', 1.15], traditional: ['Traditional Arabic', 1.35], sakkal: ['Sakkal Majalla', 1.35], typeset: ['Arabic Typesetting', 1.5], urdu: ['Urdu Typesetting', 1.2], andalus: ['Andalus', 1.2], aldhabi: ['Aldhabi', 1.6], diwani: ['Diwani Letter', 1.35]
};
const BUBBLE_COLORS = ['#ffc24b', '#e58a66', '#c2483a', '#e06a9b', '#7d5bd0', '#3d6fd8', '#2a8fb0', '#1f7a5c', '#8fbf5a', '#4a4f58', '#f3ece2'];
const hexRgb = h => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(h || '') || [0, '00', '00', '00']; return [1, 2, 3].map(i => parseInt(m[i], 16)); };
const lum = h => { const [r, g, b] = hexRgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };

// ------------------------------------------------------------------ DOM helpers (no innerHTML: WhatsApp enforces Trusted Types)
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [n, x] of Object.entries(v)) n.startsWith('--') ? el.style.setProperty(n, x) : el.style[n] = x;
    else if (k.startsWith('on')) listen(el, k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : /^(data-tip|aria-label|placeholder)$/.test(k) ? tr(String(v)) : v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(tr(String(k))));
  return el;
}
// replaceChildren that flattens arrays and skips null/false (prevents stray "null" text)
function setKids(el, ...kids) {
  el.replaceChildren(...kids.flat(9).filter(k => k != null && k !== false));
}
const ICONS = {
  square: ['M6 6h12v12H6z'],
  link: ['M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5', 'M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5'],
  open: ['M15 3h6v6', 'M21 3l-8 8', 'M9 21H3v-6', 'M3 21l8-8'],
  bubble: ['M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z', 'M8.5 12h.01', 'M12 12h.01', 'M15.5 12h.01'],
  back: ['M9 5l7 7-7 7'],
  play: ['M7 4l13 8-13 8z'],
  search: ['M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z', 'M21 21l-4.3-4.3'],
  sliders: ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'],
  doc: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M9 13h6', 'M9 17h6'],
  image: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8.5 10a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3z', 'M21 15l-5-5L5 21'],
  eyeoff: ['M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94', 'M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19', 'M1 1l22 22', 'M14.12 14.12a3 3 0 1 1-4.24-4.24'],
  focus: ['M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M9 3v18'],
  pin: ['M12 17v5', 'M9 10.76V4h6v6.76a2 2 0 0 0 1.11 1.79l1.78.9A2 2 0 0 1 19 15.24V17H5v-1.76a2 2 0 0 1 1.11-1.79l1.78-.9A2 2 0 0 0 9 10.76z'],
  zap: ['M13 2L3 14h9l-1 8 10-12h-9l1-8z'],
  palette: ['M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z', 'M7.5 10.5h.01', 'M12 7.5h.01', 'M16.5 10.5h.01'],
  x: ['M18 6L6 18', 'M6 6l12 12'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6'],
  folder: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  upload: ['M12 15V3', 'M7 8l5-5 5 5', 'M5 21h14'],
  clip: ['M9 2h6v4H9z', 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'],
  mini: ['M3 5h18v14H3z', 'M13 12h6v5h-6z'],
  refresh: ['M21 12a9 9 0 1 1-2.64-6.36', 'M21 3v6h-6'],
  check: ['M20 6L9 17l-5-5'],
  code: ['M16 18l6-6-6-6', 'M8 6l-6 6 6 6'],
  wide: ['M3 12h18', 'M7 8l-4 4 4 4', 'M17 8l4 4-4 4'],
  belloff: ['M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5', 'M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7', 'M10.3 21a1.94 1.94 0 0 0 3.4 0', 'M2 2l20 20'],
  bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
  exit: ['M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8', 'M10 12h10', 'M17 8.5l3.500 3.500-3.500 3.500'],
  lock: ['M7 11V7a5 5 0 0 1 10 0v4', 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z'],
  scissors: ['M6 9a3 3 0 1 0 0-6a3 3 0 0 0 0 6z', 'M6 21a3 3 0 1 0 0-6a3 3 0 0 0 0 6z', 'M20 4L8.12 15.88', 'M14.47 14.48L20 20', 'M8.12 8.12L12 12'],
  note: ['M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8z', 'M15 3v5a1 1 0 0 0 1 1h5', 'M7 13h6', 'M7 17h10'],
  clock: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z', 'M12 7v5l3 2'],
  paperclip: ['M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48'],
  send: ['M22 2L11 13', 'M22 2l-7 20-4-9-9-4z'],
  type: ['M4 7V4h16v3', 'M9 20h6', 'M12 4v16']
};
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'gx-i'); svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name] || []) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); svg.append(p); }
  return svg;
}
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, timeout = 2500, step = 50) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(step); }
  return null;
}
const fmtSize = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';

// ------------------------------------------------------------------ settings
const set = patch => ipcRenderer.invoke('gx:set', patch);
const win = action => ipcRenderer.invoke('gx:win', action);

function detectDark() {
  const b = document.body;
  if (!b || !S.welcomed) return window.matchMedia('(prefers-color-scheme: dark)').matches;
  return b.classList.contains('dark') || document.documentElement.classList.contains('dark');
}

function applyTheme() {
  const root = document.documentElement;
  const p = PRESETS[S.theme] || PRESETS.fisher;
  isDark = detectDark();
  const accent = S.accent || (isDark ? p.accent : (p.lightAccent || p.accent));
  const tint = isDark ? p.dark : p.light;
  const st = root.style;
  st.setProperty('--gx-tint-rgb', hexRgb(tint).join(', '));
  st.setProperty('--gx-alpha', S.glass && CAN_GLASS ? String(S.panelOpacity) : '1');
  st.setProperty('--gx-blur', S.blur + 'px');
  st.setProperty('--gx-accent', accent);
  st.setProperty('--gx-accent-rgb', hexRgb(accent).join(', '));
  st.setProperty('--gx-on-accent', lum(accent) > .35 ? '#08130f' : '#ffffff');
  st.setProperty('--gx-radius', S.radius + 'px');
  st.setProperty('--gx-wall-dim', String(S.wallpaperDim));
  st.setProperty('--gx-doodle', String(S.doodle));
  const f = FONTS[S.font] || FONTS.dubai;
  if (f.stack) st.setProperty('--gx-font', f.stack); else st.removeProperty('--gx-font');
  st.setProperty('--gx-ui-font', f.stack || FONTS.dubai.stack);
  st.setProperty('--gx-msg-size', (S.msgSize || 14.5) + 'px');
  if (wallpaperURL && !popOn) st.setProperty('--gx-wall', `url("${wallpaperURL}")`); else st.removeProperty('--gx-wall');
  if (S.bubbleIn) st.setProperty('--gx-bubble-in', S.bubbleIn); else st.removeProperty('--gx-bubble-in');
  if (S.bubbleOut) st.setProperty('--gx-bubble-out', S.bubbleOut); else st.removeProperty('--gx-bubble-out');
  const cls = {
    'gx-glass': S.glass && CAN_GLASS, 'gx-light': !isDark, 'gx-wall': !!wallpaperURL && !popOn, 'gx-solid': !S.glass || !CAN_GLASS, 'gx-nodoodle': S.doodle < .06,
    'gx-privacy': S.privacyBlur, 'gx-still': S.motion === false, 'gx-focus': S.focusMode && !popOn, 'gx-wide': S.wideChat, 'gx-compact': S.compact,
    'gx-noavatar': S.hideAvatars, 'gx-nopreview': S.hidePreviews, 'gx-squircle': S.squircle, 'gx-anim': S.animations,
    'gx-font': !!f.stack, 'gx-msgsize': !!S.msgSize, 'gx-locked': locked,
    'gx-nometaai': S.hideMetaAI, 'gx-nostatus': S.hideUpdates, 'gx-nochannels': S.hideUpdates,
    'gx-nocommunities': S.hideCommunities, 'gx-nopromos': S.hidePromos
  };
  for (const [c, on] of Object.entries(cls)) root.classList.toggle(c, !!on);
  root.classList.toggle('gx-linec', S.lineChat !== false); for (const [who, col, font] of [['me', S.bubbleOut, S.chatFontMe], ['you', S.bubbleIn, S.chatFontYou]]) {
    if (col) st.setProperty('--gx-l' + who, col); else st.removeProperty('--gx-l' + who);
    root.classList.toggle('gx-ink-' + who, !!col && isDark && lum(col) > .2); root.classList.toggle('gx-pale-' + who, !!col && !isDark && lum(col) <= .2);
    const c = CHAT_FONTS[font]; root.classList.toggle('gx-cf-' + who, !!c); if (c) { st.setProperty('--gx-cf-' + who, `"${c[0]}", ${FB}`); st.setProperty('--gx-ck-' + who, String(c[1])); }
  }
  lineFit(); lineScan();
  if (isDark !== lastDarkSent) { lastDarkSent = isDark; ipcRenderer.invoke('gx:dark', isDark); }
  pushBridgeState();
  refreshBar();
  queueGroups();
}
function pushBridgeState() {
}
async function loadWallpaper() { wallpaperURL = S.wallpaper ? await ipcRenderer.invoke('gx:get-wallpaper') : ''; }

// ------------------------------------------------------------------ toasts
function toast(msg, opts = {}) {
  const host = $('#gx-toasts'); if (!host) return; const says = tr(msg); for (const x of [...host.children]) if (x.gxSays === says) x.remove();
  const t = h('div', { class: 'gx-toast gx-panel' + (opts.error ? ' err' : ''), role: 'status' },
    icon(opts.error ? 'x' : (opts.icon || 'check')), h('span', null, tr(msg)),
    opts.action ? h('button', { class: 'gx-act small', onclick: () => { opts.action.run(); t.remove(); } }, opts.action.label) : null);
  t.gxSays = says; host.append(t);
  while (host.children.length > 2) host.firstChild.remove();
  toastPlace(true); clearInterval(toastWatch); toastWatch = setInterval(() => host.children.length ? toastPlace() : clearInterval(toastWatch), 320); // what opens a moment later pushes it to another free place
  setTimeout(() => toastOut(t), opts.ms || 4000);
}

// ------------------------------------------------------------------ WhatsApp helpers (2026 layout)
const svgTitle = el => (el.querySelector('svg title') || {}).textContent || '';
function chatOpen() { return !!$('#main footer'); }
function chatTitle() {
  const t = $('#main [data-testid="conversation-info-header-chat-title"]') || $('#main header [data-testid="conversation-info-header"] span[dir="auto"]');
  return t ? t.textContent.trim() : '';
}
function attachButton() {
  const direct = $('#main footer button[aria-label="Attach"], #main footer button[aria-label="إرفاق"]');
  if (direct) return direct;
  const byIcon = $$('#main footer button, #main footer [role="button"]').find(b => /attach|plus|clip/i.test(svgTitle(b) + ' ' + (b.getAttribute('data-icon') || '')));
  if (byIcon) return byIcon;
  const old = $('#main footer [data-icon="plus-rounded"], #main footer [data-icon="attach-menu-plus"], #main footer [data-icon="clip"], #main footer [title="Attach"]');
  return old ? (old.closest('button,[role="button"]') || old) : null;
}
function menuItem(kind) {
  const items = $$('[role="menuitem"], [role="application"] li [role="button"]');
  const t = el => (svgTitle(el) + ' ' + (el.getAttribute('aria-label') || '') + ' ' + el.textContent).toLowerCase();
  if (kind === 'document') return items.find(el => /description|ic-document|\bdocument\b|مستند|ملف/.test(t(el)));
  return items.find(el => /ic-filter|photos|gallery|image|صور/.test(t(el)) && !/camera|sticker|كاميرا|ملصق/.test(t(el)));
}
function composeBox() {
  return $('#main [data-testid="conversation-compose-box-input"]') || $('#main footer [contenteditable="true"][role="textbox"]') || $('#main footer [contenteditable="true"]');
}
function sendButton() {
  return $('#main footer button[aria-label="Send"], #main footer button[aria-label="إرسال"]') || $$('#main footer button, #main footer [role="button"]').find(b => /send/i.test(svgTitle(b)));
}
function realClick(el) {
  const r = el.getBoundingClientRect();
  const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
  el.dispatchEvent(new PointerEvent('pointerdown', { ...o, pointerType: 'mouse', isPrimary: true })); el.dispatchEvent(new MouseEvent('mousedown', o));
  el.dispatchEvent(new PointerEvent('pointerup', { ...o, pointerType: 'mouse', isPrimary: true })); el.dispatchEvent(new MouseEvent('mouseup', o));
  el.dispatchEvent(new MouseEvent('click', o));
}
function escapeKey() {
  const t = document.activeElement || document.body;
  t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true }));
}

// ------------------------------------------------------------------ layout tagging
// Finds WhatsApp's big containers once and marks them with gx-* classes, so the
// CSS never needs :has() or broad descendant selectors (those made every DOM
// change in WhatsApp re-check the whole page, which caused the lag).
let lastCompose = null; const LAYOUT = new Set(['gx-clear', 'gx-sidecol', 'gx-maincol']);
const addCls = (el, c) => { if (el && !el.classList.contains(c)) el.classList.add(c); if (el && LAYOUT.has(c)) sideKeep(el); };
function clearUp(el, stop) { for (; el && el !== stop && el.id !== 'app' && el !== document.body; el = el.parentElement) addCls(el, 'gx-clear'); }
function tagLayout() {
  try {
    const app = document.getElementById('app'); if (!app) return;
    const side = document.getElementById('side');
    const main = document.getElementById('main');
    const sidecol = side && side.parentElement;
    if (sidecol && sidecol !== app) { addCls(sidecol, 'gx-sidecol'); clearUp(sidecol.parentElement, app); }
    const maincol = main && main.parentElement;
    if (maincol && maincol !== app) {
      addCls(maincol, 'gx-maincol'); clearUp(maincol, app);
      const parent = maincol.parentElement;
      // Only real right-hand panels (contact info, search…). WhatsApp also keeps
      // full-window drawer/modal layers here (click-through, empty most of the
      // time); painting those with the panel colour dimmed the whole app (v1.2.0 bug).
      const appW = app.clientWidth;
      if (parent) for (const sib of parent.children) {
        if (sib === maincol || sib.classList.contains('gx-sidecol') || sib.tagName === 'HEADER' || (side && sib.contains(side))) continue;
        const w = sib.getBoundingClientRect().width;
        const isPanel = sib.childElementCount > 0 && w > 0 && w < appW * 0.6 && getComputedStyle(sib).pointerEvents !== 'none';
        sib.classList.toggle('gx-sidepanel', isPanel);
      }
    }
    // left navigation rail: a header that is not part of the chat list or the chat
    for (const hd of app.querySelectorAll('header')) {
      // a panel's own header holds its close button, so it must never count as the left strip
      if (hd.closest('#side, #main, .gx-sidecol, .gx-sidepanel, [data-testid^="drawer-"], [data-testid$="-drawer"]')) { hd.classList.remove('gx-rail'); continue; }
      addCls(hd, 'gx-rail');
      for (const b of hd.querySelectorAll('button, [role="button"], a')) {
        const l = (b.getAttribute('aria-label') || b.getAttribute('title') || '').toLowerCase();
        const item = b.closest('[data-navbar-item]') || b;
        item.classList.toggle('gx-nav-status', /status|updates/.test(l));
        item.classList.toggle('gx-nav-channels', /channel/.test(l));
        item.classList.toggle('gx-nav-communities', /communit/.test(l));
      }
    }
    if (side) for (const b of side.querySelectorAll('[data-testid*="banner"]')) {
      if (/download|get the app|for windows|for mac/i.test(b.textContent || '')) addCls(b, 'gx-promo');
    }
    // message box: style exactly one wrapper (innermost box holding the input and the buttons)
    const input = composeBox();
    if (input && input !== lastCompose) {
      lastCompose = input;
      const footer = input.closest('footer');
      for (const el of footer ? footer.querySelectorAll('.gx-compose') : []) el.classList.remove('gx-compose');
      let box = input.parentElement;
      for (let el = input.parentElement; el && el !== footer; el = el.parentElement) {
        if (el.querySelector('button, [role="button"]')) { box = el; break; }
      }
      addCls(box, 'gx-compose');
    }
  } catch (e) { logErr('tag', e); }
}
let tagQueued = false;
function tagNow() { tagLayout(); sideWatch(); }
function queueTag() { if (tagQueued) return; tagQueued = true; requestAnimationFrame(() => { tagQueued = false; tagNow(); }); }

// ------------------------------------------------------------------ sending files
let consumedWaiter = null;
listen(window, 'message', e => {
  if (e.source !== window || !e.data || !e.data.__gxr) return;
  if (e.data.__gxr === 'consumed' && consumedWaiter) { consumedWaiter(e.data); consumedWaiter = null; }
  if (e.data.__gxr === 'focus') win('show');
});
const isMedia = f => /^(image|video)\//.test(f.type) && !/svg|photoshop|heic/.test(f.type);
let busy = false;

// opt: caption (text for the preview), dry (stop at the send button), stay (leave the preview open for him)
async function sendFiles(files, kind = 'document', check, opt = {}) {
  files = Array.from(files || []).filter(Boolean);
  if (!files.length) return false;
  if (!chatOpen()) { if (!check) holdPending(files); return false; }
  if (busy) { toast('Still attaching the previous files…', { error: true }); return false; }
  if (kind === 'media' && !files.every(isMedia)) {
    kind = 'document';
    toast('Some files are not photos or videos, so everything is sent as documents.', { icon: 'doc', ms: 5000 });
  }
  busy = true; const draft = check ? composeText() : ''; // words typed but not sent yet: WhatsApp moves them under the file by itself
  try {
    const consumed = new Promise(r => { consumedWaiter = r; setTimeout(() => r(null), 5000); });
    armFiles(files); document.documentElement.classList.add('gx-plusrun');
    const btn = attachButton();
    if (!btn) throw new Error('WhatsApp\'s attach button was not found');
    realClick(btn);
    const item = await waitFor(() => menuItem(kind), 3000);
    if (!item) { escapeKey(); throw new Error('the attach menu did not open'); }
    realClick(item);
    const ok = await consumed; document.documentElement.classList.remove('gx-plusrun');
    if (!ok) throw new Error('WhatsApp did not accept the files');
    clearPending();
    const label = kind === 'document' ? 'as document' + (files.length > 1 ? 's' : '') + ' · original quality' : 'as photo/video';
    if (!check && !opt.stay) toast(tr2(files.length > 1 ? `${files.length} ملفات جاهزين، اكتب كلام معاهم أو ابعت` : 'الملف جاهز، اكتب كلام معاه أو ابعت', `${files.length} file${files.length > 1 ? 's' : ''} attached ${label}. Add a caption or send.`), { icon: kind === 'document' ? 'doc' : 'image' });
    if ((opt.caption || draft) && (check || opt.caption !== undefined) && !(await trayCaptionPut(opt.caption || '')) && check) return false; // exactly the words he saw, nothing more
    if (opt.dry) return !!(await waitFor(previewSend, 8000, 100)) && check();
    if (check) {
      const to = chatTitle(), sent = await autoSend(check);
      if (sent && draft) { await sleep(600); const now = composeText(); if (chatTitle() === to && opt.caption === undefined && !now) insertText(draft); else if (chatTitle() === to && opt.caption && now === draft) await composeClear(); } // a video sent from the exports leaves his unsent words where they were
      return sent;
    }
    if (S.autoSend && !opt.stay) await autoSend();
    return true;
  } catch (e) {
    armFiles(null);
    logErr('sendFiles', e);
    toast('Could not attach: ' + e.message + '. Try again, or use the paperclip button.', { error: true, ms: 7000 });
    return false;
  } finally { busy = false; document.documentElement.classList.remove('gx-plusrun'); }
}
const SENDS = /^(send|إرسال|ارسال)$/i;
const previewSend = () => $$('[aria-label], [role="button"], button').filter(el => !el.closest('#main footer, #gx-root') && (SENDS.test(el.getAttribute('aria-label') || '') || /send/i.test(svgTitle(el)) || el.querySelector('[data-icon*="send"]'))).pop();
// check(): last look before pressing send (the open chat must still be the right one)
async function autoSend(check) {
  const btn = await waitFor(previewSend, 15000, 120);
  if (!btn) return false;
  await sleep(350);
  if (check && !check()) return false;
  realClick(btn.closest('button,[role="button"]') || btn);
  return !!(await waitFor(() => !previewSend(), 20000, 150));
}

// pending files (when no chat is open)
let pending = [];
function holdPending(files) {
  holdKeep(files); // the box keeps them until he chooses someone
}
function clearPending() { pending = []; ui.pending.classList.remove('on'); }

// chooser overlay (drop, paste, Send to, snips)
let chooser = null; // { files } when choosing outside a drag
function showChooser(files, mode) {
  ui.drop.style.left = chatRegion().l - 8 + 'px'; // the sections stay clear beside it
  setKids(ui.files, ...(files || []).slice(0, 12).map((f, i) => nameChip(files, i, () => { if (chooser) showChooser(files, mode); })),
    ...(files && files.length > 12 ? [h('span', { class: 'gx-chip' }, `+${files.length - 12} more`)] : []));
  for (const t of [ui.tileDoc, ui.tileMedia]) { const old = t.querySelector('.gx-tag'); if (old) old.remove(); }
  const def = mode || S.dropMode;
  if (def === 'document') ui.tileDoc.prepend(h('span', { class: 'gx-tag' }, 'Default'));
  if (def === 'media') ui.tileMedia.prepend(h('span', { class: 'gx-tag' }, 'Default'));
  const allMedia = files && files.length && files.every(isMedia);
  ui.tileMedia.classList.toggle('dim', !!(files && files.length && !allMedia));
  ui.dropHint.textContent = files ? tr2('اختار نوع الإرسال، ودوس على الاسم لو عايز تغيّره', 'Choose how to send it. Press the name to change it') : (S.dropMode === 'ask' ? 'Drop on a choice · drop anywhere else to cancel' : 'Drop anywhere for the default, or on a choice');
  ui.drop.classList.add('on');
}
function hideChooser() { const back = chooser && chooser.back ? chooser.files : null; ui.drop.classList.remove('on'); chooser = null; if (back && !locked) holdKeep(back); ui.tileDoc.classList.remove('hot'); ui.tileMedia.classList.remove('hot'); }
function offerFiles(files, mode) {
  files = Array.from(files || []);
  if (!files.length) return;
  if (mode === 'sticker') return plusSticker(files);
  if (popOn) return trayOpen(files, mode === 'document' || mode === 'media' ? mode : '');
  if (mode === 'document' || mode === 'media') return sendFiles(files, mode);
  chooser = { files };
  showChooser(files, mode);
}

async function pasteAsDocument() {
  try {
    const items = await navigator.clipboard.read();
    const files = [];
    for (const it of items) {
      const type = it.types.find(t => t.startsWith('image/')) || it.types.find(t => !/^text\//.test(t));
      if (!type) continue;
      const blob = await it.getType(type);
      const ext = (type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace(/\+.*/, '');
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      files.push(new File([blob], `Pasted ${stamp}${files.length ? '-' + (files.length + 1) : ''}.${ext}`, { type }));
    }
    if (!files.length) { toast('The clipboard has no image to paste.', { error: true }); return; }
    if (popOn) trayOpen(files, 'document'); else await sendFiles(files, 'document');
  } catch (e) { logErr('paste', e); toast('Could not read the clipboard: ' + e.message, { error: true }); }
}

const composeText = () => ((composeBox() || {}).innerText || '').trim();
// WhatsApp's editor learns about a selection a moment after it is made: select, wait, then delete
async function wipeBox(b) {
  for (let i = 0; b && i < 4; i++) {
    if (!b.innerText.trim()) return i; b.focus(); const r = document.createRange(), s = getSelection(); r.selectNodeContents(b); s.removeAllRanges(); s.addRange(r); await sleep(120);
    if (i % 2) b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', code: 'Backspace', keyCode: 8, which: 8, bubbles: true, cancelable: true })); else document.execCommand('delete'); await sleep(180);
  }
  return b && !b.innerText.trim() ? 4 : -1;
}
const composeClear = () => wipeBox(composeBox());
function insertText(text) {
  const box = composeBox();
  if (!box) { toast('Open a chat first.', { error: true }); return false; }
  box.focus();
  const sel = window.getSelection();
  if (!box.contains(sel.anchorNode)) { const r = document.createRange(); r.selectNodeContents(box); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
  document.execCommand('insertText', false, text);
  return true;
}
function wrapSelection(mark) {
  const box = composeBox(); const sel = window.getSelection();
  if (!box || !box.contains(sel.anchorNode)) return false;
  const text = sel.toString();
  if (!text) { document.execCommand('insertText', false, mark + mark); return true; }
  const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
  document.execCommand('insertText', false, lead + mark + text.trim() + mark + trail);
  return true;
}

function chatRows() {
  return $$('#pane-side [role="row"]').map(r => ({ r, top: r.getBoundingClientRect().top })).sort((a, b) => a.top - b.top).map(x => x.r);
}
function jumpToChat(n) {
  const row = chatRows()[n - 1]; if (!row) return;
  realClick(row.querySelector('[data-testid="cell-frame-container"]') || row);
}
// "New chat", settings and the like cover the list: go back to it
async function closeDrawers() {
  for (let i = 0; i < 3 && !cells().length; i++) {
    const b = $$('button, [role="button"]').find(x => x.offsetWidth && !x.closest('#main, #gx-root') && /(^|[\s-])(back|رجوع|عودة)(\s|$|-)/i.test(svgTitle(x) + ' ' + (x.getAttribute('aria-label') || '') + ' ' + ((x.querySelector('[data-icon]') || x).getAttribute('data-icon') || '')));
    if (b) realClick(b); else escapeKey();
    await waitFor(() => cells().length, 900, 100);
  }
}
// New chat, Settings, Archived... stay open over the chat when a chat is opened from outside them: close them first
const leftDrawer = () => $$('[data-testid="drawer-left"], [data-testid="drawer-middle"]').find(d => { const c = d.querySelector(':scope > div > span > div'); return c && c.getBoundingClientRect().width > 40; });
async function closeLeft() {
  for (let i = 0; i < 3; i++) {
    const d = leftDrawer(); if (!d) return true;
    const b = $$('button, [role="button"]', d).find(x => x.offsetWidth && /(^|[\s-])(back|close|x|رجوع|عودة|إغلاق)(\s|$|-)/i.test(svgTitle(x) + ' ' + (x.getAttribute('aria-label') || '')));
    if (!b) return false;
    realClick(b); await waitFor(() => leftDrawer() !== d, 900, 60);
  }
  return !leftDrawer();
}
// a chat that WhatsApp has not drawn in its list: asked for by itself, without typing its name in the search. Only when one chat has this name; anything else goes the old way
async function openFar(name, old) {
  try {
    const same = wa('WAWebCollections').Chat.getModelsArray().filter(c => String(c.formattedTitle || c.name || '').trim() === name), cmd = wa('WAWebCmd').Cmd; if (same.length !== 1 || typeof cmd.openChatBottom !== 'function') return false;
    const was = chatTitle(), here = () => chatTitle() === name || (waChat() === same[0] && !!chatTitle() && chatTitle() !== was); // the header may write the name in another way: the open chat itself is what counts
    window.__gxFar = 'asked'; await Promise.race([cmd.openChatBottom({ chat: same[0] }), sleep(1500)]); const ok = await waitFor(() => old() || here(), 1500, 16); window.__gxFar = ok ? 'direct' : 'late'; return !!ok && !old() && here();
  } catch (e) { window.__gxFar = String(e && e.message).slice(0, 80); return false; }
}
// the name a chat has now, for a name it had before (he saved the contact, or the person changed it)
function nameToday(name) {
  try { if (!kinds().size || kindMap.has(name) || cells().some(c => cellName(c) === name)) return ''; const id = idSeen.get(name) || (S.chatIds || {})[name], C = wa('WAWebCollections').Chat, c = id && ((C.get && C.get(id)) || C.getModelsArray().find(x => chatKey(x.id) === id)), n = c ? waName(c) : ''; return n && kindMap.has(n) ? n : ''; } catch { return ''; }
}
let openSeq = 0; // a newer click stops the older one, so two quick clicks never end in the wrong chat
async function openChatByName(name) {
  const real = nameToday(name); if (real && real !== name) return openChatByName(real);
  const seq = ++openSeq, old = () => seq !== openSeq;
  if (leftDrawer()) { await closeLeft(); if (old()) return false; }
  if (chatTitle() === name) return true;
  if (!cells().length) await closeDrawers();
  const find = () => $$('[data-testid="cell-frame-container"]').find(c => { const t = c.querySelector('[data-testid="cell-frame-title"] span[title]'); return t && t.getAttribute('title') === name; });
  let cell = find();
  if (!cell && await openFar(name, old)) return true;
  if (old()) return false;
  if (!cell) {
    if (!(await typeSearch(name))) return false;
    cell = await waitFor(() => old() || find(), 4000, 150);
    if (old()) return false;
  }
  if (!cell) return false;
  let ok = false, far = false; // the page listens on a different part of the row from version to version
  for (const el of [cell, cell.closest('[role="button"]'), cell.querySelector('[role="button"], [role="gridcell"]'), cell.closest('[role="row"], [role="listitem"]'), cell.querySelector('span[title]')]) {
    if (ok || !el || !el.isConnected) continue;
    const was = waChat(), wasT = chatTitle(), row = () => cell.isConnected && !!(cell.closest('[aria-selected="true"]') || cell.querySelector('[aria-selected="true"]')); // the head may write the name in another way than the list does
    realClick(el); ok = await waitFor(() => old() || chatTitle() === name || (row() && waChat() !== was && chatTitle() && chatTitle() !== wasT && !twins(name)), 1800, 16);
    if (old()) return false; far = ok && chatTitle() !== name;
  }
  const search = searchBox();
  if (search && (search.value || search.textContent)) await typeSearch('');
  return !!ok && (far || chatTitle() === name);
}

// ------------------------------------------------------------------ overlay UI
let ui = {};
function buildUI() {
  if ($('#gx-root')) return;
  const tool = (name, tip, onclick, extra = '') => h('button', { class: 'gx-btn ' + extra, 'data-tip': tip, 'aria-label': tip, onclick }, icon(name));

  ui.unread = h('span', { class: 'gx-pill' });
  ui.chat = h('span', { class: 'gx-chat' });
  ui.tSend = h('button', { class: 'gx-btn gx-more', 'data-tip': 'Send files  (Ctrl+Shift+D)', onclick: () => openPick() }, icon('paperclip'), 'Send files');
  ui.tExports = h('button', { class: 'gx-btn accent', 'data-tip': 'Newest exported videos', onclick: () => toggleExports() }, icon('upload'), 'Exports');
  ui.tDowns = h('button', { class: 'gx-btn accent', 'data-tip': tr2('آخر حاجات نزّلتها', 'Newest downloads'), onclick: () => toggleExports(undefined, '', 'down') }, icon('hdown'), tr2('التنزيلات', 'Downloads'));
  ui.tEdits = h('button', { class: 'gx-btn gx-edbtn', onclick: () => toggleEdits() }, icon('edits'), h('span', null, tr2('التعديلات', 'Edits')), h('b', { class: 'gx-edn' }));
  ui.tNewSec = h('button', { class: 'gx-btn gx-newsec', 'data-tip': 'Add a section of your own', onclick: () => sectionBox(null) }, icon('plus'), 'New section');
  ui.tBell = tool('bell', 'Notification sound', () => toggleSound(), 'gx-belbtn');
  ui.tSnip = tool('scissors', 'Snip & send screenshot  (Ctrl+Shift+S)', () => ipcRenderer.invoke('gx:snip'), 'gx-opt gx-more');
  ui.tDrop = tool('doc', 'Drop mode', () => cycleDrop(), 'gx-opt gx-opt2');
  ui.tSnips = tool('zap', 'Quick replies  (Ctrl+Shift+Q)', () => togglePanel('snips'), 'gx-more');
  ui.tNotes = tool('note', 'Private chat notes  (Ctrl+Shift+N)', () => togglePanel('notes'), 'gx-opt gx-more');
  ui.tPrivacy = tool('eyeoff', 'Privacy blur  (Ctrl+Shift+P)', () => set({ privacyBlur: !S.privacyBlur }), 'gx-more');
  ui.tDnd = tool('belloff', 'Do not disturb', () => set({ dnd: !S.dnd }), 'gx-opt gx-more');
  ui.tLock = tool('lock', 'App lock  (Ctrl+L)', () => S.hasPin ? ipcRenderer.invoke('gx:lock-now') : openDrawer('privacy'), 'gx-opt gx-opt2 gx-more');
  ui.tFocus = tool('focus', 'Focus mode  (Ctrl+Shift+F)', () => set({ focusMode: !S.focusMode }), 'gx-opt gx-opt2');
  ui.tTheme = tool('palette', 'Next theme', () => nextTheme(), 'gx-opt gx-opt2');
  ui.tTop = tool('pin', 'Always on top  (Ctrl+Shift+T)', () => win('top'), 'gx-opt gx-opt2');
  ui.tBubble = tool('bubble', 'Turn this chat into a bubble', () => bubbleThis());
  ui.tSet = tool('sliders', 'Settings  (Ctrl+,)', () => toggleDrawer());
  ui.tList = tool('list', 'Full chat list', () => setLayout(S.layout === 'list' ? 'groups' : 'list'));
  const sep = () => h('i', { class: 'gx-sep gx-more' });

  const bar = h('div', { id: 'gx-bar' },
    h('div', { class: 'gx-brand' }, h('i', { class: 'gx-logo', style: { backgroundImage: `url("${FISH.icon}")` } }), h('span', { class: 'gx-name' }, 'Fisherman'), ui.unread, ui.chat),
    h('div', { class: 'gx-search', role: 'button', tabindex: '0', onclick: () => openPalette(), onkeydown: e => e.key === 'Enter' && openPalette() },
      icon('search'), h('span', null, 'Search actions, themes, quick replies…'), h('kbd', null, 'Ctrl K')),
    // v1.2: a calmer bar. Drop mode, focus, theme and always-on-top live in Ctrl+K and Settings.
    h('div', { class: 'gx-tools' }, ui.tBell, ui.tNewSec, ui.tEdits, ui.tExports, ui.tDowns, ui.tSend, ui.tSnip, sep(), ui.tSnips, ui.tNotes, sep(),
      ui.tPrivacy, ui.tDnd, ui.tLock, sep(), ui.tList, ui.tBubble, ui.tSet),
    h('div', { class: 'gx-winbtns' }, ...[['minus', 'Minimize', 'min'], ['square', 'Maximize', 'max'], ['x', 'Close window', 'close']].map(([i, t, a]) => h('button', { class: 'gx-btn gx-w-' + a, 'aria-label': t, onclick: () => win(a) }, icon(i)))));
  // Windows keeps the last cursor when the mouse leaves the draggable top bar,
  // which left a "hand" cursor over the whole page. Force a cursor refresh.
  listen(bar, 'pointerleave', () => {
    const st = document.documentElement.style;
    st.cursor = 'default';
    listen(window, 'pointermove', () => requestAnimationFrame(() => { st.cursor = ''; }), { once: true });
  });

  ui.scrim = h('div', { id: 'gx-scrim', onclick: () => toggleDrawer(false) });
  ui.tabs = h('nav', { id: 'gx-tabs' });
  ui.body = h('div', { id: 'gx-body' });
  ui.drawer = h('aside', { id: 'gx-drawer', class: 'gx-panel', 'aria-label': 'Settings' },
    h('header', null, h('h2', null, 'Customize'), h('button', { class: 'gx-btn', 'aria-label': 'Close', onclick: () => toggleDrawer(false) }, icon('x'))),
    ui.tabs, ui.body, ui.out = h('footer', { id: 'gx-out' }));

  ui.palInput = h('input', { placeholder: 'Type a command, theme or quick reply…', spellcheck: 'false', oninput: () => { palSel = 0; renderPalette(); }, onkeydown: paletteKeys });
  ui.palList = h('ul');
  ui.palette = h('div', { id: 'gx-palette', class: 'gx-panel' }, h('div', { class: 'gx-pin' }, icon('search'), ui.palInput, h('kbd', null, 'Esc')), ui.palList);

  const floatPanel = (id, ic, title, body, extra) => h('div', { id, class: 'gx-float gx-panel' },
    h('header', null, icon(ic), h('span', null, title), extra, h('button', { class: 'gx-btn', 'aria-label': 'Close', onclick: () => togglePanel(null) }, icon('x'))), body);
  ui.snipList = h('div', { class: 'gx-list' });
  ui.snips = floatPanel('gx-snips', 'zap', 'Quick replies', ui.snipList,
    h('button', { class: 'gx-btn', 'aria-label': 'Edit quick replies', onclick: () => { togglePanel(null); openDrawer('sending'); } }, icon('sliders')));
  ui.notesTitle = h('span', null, 'Notes');
  ui.notesText = h('textarea', { placeholder: 'Private notes for this chat. Only stored on this PC.', spellcheck: 'true' });
  ui.notes = h('div', { id: 'gx-notes', class: 'gx-float gx-panel' },
    h('header', null, icon('note'), ui.notesTitle, h('button', { class: 'gx-btn', 'aria-label': 'Close', onclick: () => togglePanel(null) }, icon('x'))),
    h('div', { class: 'gx-pad' }, ui.notesText, h('p', { class: 'gx-note' }, 'Saved automatically. Notes follow the chat name.')));
  let ntmr;
  listen(ui.notesText, 'input', () => { clearTimeout(ntmr); const key = ui.notesText.dataset.chat; const v = ui.notesText.value; ntmr = setTimeout(() => { const notes = { ...(S.notes || {}) }; if (v.trim()) notes[key] = v; else delete notes[key]; set({ notes }); }, 500); });

  const tile = (kind, ic, title, sub) => h('div', { class: 'gx-tile gx-panel', 'data-kind': kind, onclick: () => { if (chooser) { const f = chooser.files; chooser.back = false; hideChooser(); sendFiles(f, kind); } } },
    h('div', { class: 'gx-ico' }, icon(ic)), h('b', null, title), h('small', null, sub));
  ui.tileDoc = tile('document', 'doc', 'Send as Document', 'Original file, full quality. No compression.');
  ui.tileMedia = tile('media', 'image', 'Send as Photo / Video', 'WhatsApp compresses it and shows a preview.');
  ui.files = h('div', { class: 'gx-files' });
  ui.dropHint = h('div', { class: 'gx-hint' });
  ui.drop = h('div', { id: 'gx-drop', onclick: e => { if (e.target === ui.drop) hideChooser(); } }, h('div', { class: 'gx-tiles' }, ui.tileDoc, ui.tileMedia), ui.files, ui.dropHint);

  ui.pendingLabel = h('span');
  ui.pending = h('div', { id: 'gx-pending', class: 'gx-panel' }, icon('paperclip'), ui.pendingLabel,
    h('button', { class: 'gx-act small primary', onclick: () => sendFiles(pending, 'document') }, 'Send as document'),
    h('button', { class: 'gx-act small', onclick: () => sendFiles(pending, 'media') }, 'Photo/Video'),
    h('button', { class: 'gx-btn', 'aria-label': 'Discard', onclick: clearPending }, icon('x')));

  ui.lockInput = h('input', { type: 'password', inputmode: 'numeric', maxlength: '12', placeholder: '••••', autocomplete: 'off',
    onkeydown: e => { if (e.key === 'Enter') tryUnlock(); } });
  ui.lockErr = h('div', { class: 'err' });
  ui.lockBox = h('div', { class: 'gx-lockbox gx-panel' }, h('i', { class: 'gx-logo', style: { backgroundImage: `url("${FISH.icon}")` } }), h('h3', null, 'Fisherman is locked'), h('p', null, 'Enter your PIN to continue'),
    ui.lockInput, ui.lockErr, h('button', { class: 'gx-act primary', style: { width: '100%', justifyContent: 'center' }, onclick: tryUnlock }, icon('lock'), 'Unlock'));
  ui.lock = h('div', { id: 'gx-lock' }, ui.lockBox);

  const fb = (label, mark, tip) => h('button', { class: 'gx-btn', 'data-tip': tip, onmousedown: e => { e.preventDefault(); wrapSelection(mark); } }, label);
  ui.fmt = h('div', { id: 'gx-fmt', class: 'gx-panel' }, fb('B', '*', 'Bold  Ctrl+B'), fb('I', '_', 'Italic  Ctrl+I'), fb('S', '~', 'Strike  Ctrl+Shift+X'), fb('</>', '```', 'Monospace  Ctrl+Shift+K'), fb('❝', '> ', 'Quote'));
  ui.fmt.children[1].style.fontStyle = 'italic'; ui.fmt.children[2].style.textDecoration = 'line-through';
  ui.fmt.lastChild.onmousedown = e => { e.preventDefault(); const sel = window.getSelection(); const t = sel.toString(); document.execCommand('insertText', false, t.split('\n').map(l => '> ' + l).join('\n')); };

  ui.toasts = h('div', { id: 'gx-toasts' });
  ui.root = h('div', { id: 'gx-root' }, bar, ui.scrim, ui.drawer, ui.palette, ui.snips, ui.notes, ui.pending, ui.fmt, ui.drop, ...buildGroups(), ...buildLibrary(), ...buildSave(), ...buildExtra(), ...buildTray(), ...buildEdits(), ...buildPlus(), ...buildHold(), ...buildMarks(), ...buildLink(), ...buildWelcome(), ui.toasts, ui.lock);
  ui.root.classList.toggle('ar', LANG === 'ar');
  document.documentElement.append(ui.root);
  setupDrop();
  setupPaste();
  setupFormatBar();
}

function refreshBar() {
  if (!ui.root) return;
  bellIcon();
  const dropTip = { ask: 'Drag & drop: ask each time', document: 'Drag & drop: always Document', media: 'Drag & drop: always Photo/Video', default: 'Drag & drop: WhatsApp default' }[S.dropMode];
  ui.tDrop.setAttribute('data-tip', dropTip + ' (click to change)');
  ui.tDrop.classList.toggle('on', S.dropMode === 'document');
  ui.tPrivacy.classList.toggle('on', !!S.privacyBlur);
  ui.tFocus.classList.toggle('on', !!S.focusMode);
  ui.tTop.classList.toggle('on', !!S.alwaysOnTop);
  ui.tDnd.classList.toggle('on', !!dndOn);
  setKids(ui.tDnd, icon(dndOn ? 'belloff' : 'bell'));
  ui.tDnd.setAttribute('data-tip', dndOn ? (S.dnd ? 'Do not disturb is on' : 'Quiet hours active') : 'Do not disturb');
  ui.tLock.classList.toggle('on', !!S.hasPin);
  if (ui.drawer.classList.contains('on') && !(document.activeElement && /^(color|range)$/.test(document.activeElement.type) && ui.drawer.contains(document.activeElement))) renderTab(); // drawing the page again would close the colour box he is choosing in, or take the slider out of his hand
  if (ui.snips.classList.contains('on')) renderSnips();
}
function cycleDrop() {
  const order = ['ask', 'document', 'media', 'default'];
  const next = order[(order.indexOf(S.dropMode) + 1) % order.length];
  set({ dropMode: next });
  toast({ ask: 'Drag & drop: ask each time', document: 'Drag & drop: always send as Document', media: 'Drag & drop: always Photo/Video', default: 'Drag & drop: WhatsApp default' }[next], { icon: 'doc' });
}
function nextTheme() {
  const keys = Object.keys(PRESETS);
  const k = keys[(keys.indexOf(S.theme) + 1) % keys.length];
  set({ theme: k, accent: '' });
  toast('Theme: ' + PRESETS[k].name, { icon: 'palette', ms: 1800 });
}

// ------------------------------------------------------------------ drag & drop
function setupPaste() {
  listen(window, 'paste', e => {
    if (S.pasteMode === 'default' || locked) return;
    const box = composeBox();
    if (!box || !box.contains(e.target)) return;
    const files = Array.from((e.clipboardData && e.clipboardData.files) || []);
    if (!files.length) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const named = files.map((f, i) => f.name && f.name !== 'image.png' ? f : new File([f], `Pasted ${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)}${i ? '-' + (i + 1) : ''}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: f.type }));
    offerFiles(named, S.pasteMode);
  }, true);
}
function setupFormatBar() {
  listen(document, 'selectionchange', () => {
    const ae = document.activeElement;
    if (!S.formatting || !ae || !ae.isContentEditable || !ae.closest('footer')) { if (ui.fmt.classList.contains('on')) ui.fmt.classList.remove('on'); return; }
    const box = composeBox(); const sel = window.getSelection();
    if ($('#wa-popovers-bucket') || !box || !sel.rangeCount || sel.isCollapsed || !box.contains(sel.anchorNode)) { ui.fmt.classList.remove('on'); return; }
    const r = barPill().getBoundingClientRect(); ui.fmt.style.left = Math.max(8, r.left + r.width / 2 - 95) + 'px'; ui.fmt.style.top = fmtTop(r, 38) + 'px';
    ui.fmt.classList.add('on');
  });
}

// ------------------------------------------------------------------ floating panels
function togglePanel(name) {
  const map = { snips: ui.snips, notes: ui.notes };
  const current = Object.keys(map).find(k => map[k].classList.contains('on'));
  for (const el of Object.values(map)) el.classList.remove('on');
  if (!name || current === name) return;
  if (name === 'notes') {
    if (!chatOpen()) { toast('Open a chat first.', { error: true }); return; }
  }
  if (name === 'snips') renderSnips();
  if (name === 'notes') { const t = chatTitle(); ui.notesTitle.textContent = 'Notes · ' + t; ui.notesText.dataset.chat = t; ui.notesText.value = (S.notes || {})[t] || ''; setTimeout(() => ui.notesText.focus(), 50); }
  map[name].classList.add('on');
}
function renderSnips() {
  setKids(ui.snipList, ...(S.snippets || []).map((s, i) =>
    h('button', { class: 'gx-item', onclick: () => { if (insertText(s.text)) togglePanel(null); } },
      h('b', null, `${i < 9 ? 'Alt+' + (i + 1) + ' · ' : ''}${s.name}`), h('small', null, s.text))),
    (S.snippets || []).length ? null : h('p', { class: 'gx-note' }, 'No quick replies yet. Add some in Settings › Sending.'));
}

// ------------------------------------------------------------------ lock
function setLocked(on) {
  locked = on;
  document.documentElement.classList.toggle('gx-locked', on);
  ui.lock.classList.toggle('on', on);
  pushBridgeState();
  if (on) { togglePanel(null); toggleDrawer(false); closePalette(); hideChooser(); ui.lockInput.value = ''; ui.lockErr.textContent = ''; setTimeout(() => ui.lockInput.focus(), 60); }
}
async function tryUnlock() {
  const r = await ipcRenderer.invoke('gx:unlock', ui.lockInput.value);
  if (r.ok) return;
  ui.lockInput.value = '';
  ui.lockErr.textContent = tr(r.wait ? `Too many tries. Wait ${r.wait}s.` : 'Wrong PIN');
  ui.lockBox.classList.remove('shake'); void ui.lockBox.offsetWidth; ui.lockBox.classList.add('shake');
}

// ------------------------------------------------------------------ command palette
let palSel = 0, palItems = [];
function commands() {
  const t = on => on ? 'On' : 'Off';
  const list = [
    { label: 'Send files as documents (original quality)', hint: 'Ctrl+Shift+D', icon: 'paperclip', run: () => openPick() },
    { label: 'Send photos / videos', icon: 'image', run: () => openPick() },
    { label: 'Paste clipboard image as document', hint: 'Ctrl+Shift+V', icon: 'clip', run: pasteAsDocument },
    { label: 'Snip & send a screenshot', hint: 'Ctrl+Shift+S', icon: 'scissors', run: () => ipcRenderer.invoke('gx:snip') },
    { label: 'Quick replies', hint: 'Ctrl+Shift+Q', icon: 'zap', run: () => togglePanel('snips') },
    { label: 'Private notes for this chat', hint: 'Ctrl+Shift+N', icon: 'note', run: () => togglePanel('notes') },
    { label: `Do not disturb: ${t(S.dnd)}`, icon: 'belloff', run: () => set({ dnd: !S.dnd }) },
    { label: tr2('تسجيل الخروج', 'Sign out'), icon: 'exit', run: outGo },
    { label: S.hasPin ? 'Lock now' : 'Set up app lock (PIN)', hint: 'Ctrl+L', icon: 'lock', run: () => S.hasPin ? ipcRenderer.invoke('gx:lock-now') : openDrawer('privacy') },
    { label: `Privacy blur: ${t(S.privacyBlur)}`, hint: 'Ctrl+Shift+P', icon: 'eyeoff', run: () => set({ privacyBlur: !S.privacyBlur }) },
    { label: `Focus mode: ${t(S.focusMode)}`, hint: 'Ctrl+Shift+F', icon: 'focus', run: () => set({ focusMode: !S.focusMode }) },
    { label: `Hide Meta AI: ${t(S.hideMetaAI)}`, icon: 'eyeoff', run: () => set({ hideMetaAI: !S.hideMetaAI }) },
    { label: `Hide Updates (Status & Channels): ${t(S.hideUpdates)}`, icon: 'eyeoff', run: () => set({ hideUpdates: !S.hideUpdates }) },
    { label: `Hide Communities: ${t(S.hideCommunities)}`, icon: 'eyeoff', run: () => set({ hideCommunities: !S.hideCommunities }) },
    { label: `Next theme`, icon: 'palette', run: nextTheme },
    { label: `Wide chat: ${t(S.wideChat)}`, icon: 'wide', run: () => set({ wideChat: !S.wideChat }) },
    { label: `Compact bubbles: ${t(S.compact)}`, icon: 'sliders', run: () => set({ compact: !S.compact }) },
    { label: `Glass effect: ${t(S.glass)}`, icon: 'palette', run: () => set({ glass: !S.glass }) },
    { label: `Always on top: ${t(S.alwaysOnTop)}`, hint: 'Ctrl+Shift+T', icon: 'pin', run: () => win('top') },
    { label: 'Drag & drop: ask each time', icon: 'doc', run: () => set({ dropMode: 'ask' }) },
    { label: 'Drag & drop: always Document', icon: 'doc', run: () => set({ dropMode: 'document' }) },
    { label: 'Drag & drop: always Photo/Video', icon: 'image', run: () => set({ dropMode: 'media' }) },
    { label: 'Drag & drop: WhatsApp default', icon: 'upload', run: () => set({ dropMode: 'default' }) },
    { label: 'Choose chat wallpaper…', icon: 'image', run: chooseWallpaper },
    { label: 'Open downloads folder', icon: 'folder', run: () => ipcRenderer.invoke('gx:open', 'downloads') },
    { label: 'Open extensions folder', icon: 'folder', run: () => ipcRenderer.invoke('gx:open', 'extensions') },
    { label: 'Settings', hint: 'Ctrl+,', icon: 'sliders', run: () => openDrawer() },
    { label: 'Zoom in', hint: 'Ctrl+=', icon: 'plus', run: () => win('zoom-in') },
    { label: 'Zoom out', hint: 'Ctrl+-', icon: 'minus', run: () => win('zoom-out') },
    { label: 'Reset zoom', hint: 'Ctrl+0', icon: 'refresh', run: () => win('zoom-reset') },
    { label: 'Reload WhatsApp', hint: 'Ctrl+R', icon: 'refresh', run: () => win('reload') },
    { label: 'Clear cache and reload', icon: 'refresh', run: () => win('hard-reload') },
    { label: 'Developer tools', hint: 'Ctrl+Shift+I', icon: 'code', run: () => win('devtools') },
    { label: 'Quit', icon: 'x', run: () => win('quit') }
  ];
  for (const [k, p] of Object.entries(PRESETS)) list.push({ label: `Theme: ${p.name}`, icon: 'palette', hint: S.theme === k ? 'current' : '', run: () => set({ theme: k, accent: '' }) });
  for (const [k, f] of fontsHere()) list.push({ label: `Font: ${f.label}`, icon: 'type', hint: S.font === k ? 'current' : f.note, run: () => set({ font: k }) });
  (S.snippets || []).forEach(s => list.push({ label: `Insert: ${s.name}`, hint: s.text.slice(0, 40), icon: 'zap', run: () => insertText(s.text) }));
  return list;
}
function openPalette() {
  if (locked) return;
  toggleDrawer(false); togglePanel(null);
  ui.palette.classList.add('on'); ui.palInput.value = ''; palSel = 0; renderPalette();
  setTimeout(() => ui.palInput.focus(), 20);
}
function closePalette() { ui.palette.classList.remove('on'); }
function renderPalette() {
  const words = ui.palInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  palItems = [...peopleCommands(ui.palInput.value.trim().toLowerCase()), ...commands()].filter(c => words.every(w => (c.label + ' ' + (c.hint || '')).toLowerCase().includes(w)));
  palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
  setKids(ui.palList, ...palItems.map((c, i) => h('li', {
    class: i === palSel ? 'sel' : '', onmousemove: () => { if (palSel !== i) { palSel = i; $$('li', ui.palList).forEach((li, j) => li.classList.toggle('sel', j === i)); } }, onclick: () => runPal(i)
  }, icon(c.icon), h('span', null, c.label), c.hint ? h('small', null, c.hint) : null)),
  palItems.length ? null : h('li', null, icon('search'), h('span', null, 'No matching action')));
}
function runPal(i) { const c = palItems[i]; closePalette(); if (c) setTimeout(() => c.run(), 10); }
function paletteKeys(e) {
  if (e.key === 'ArrowDown') { palSel = Math.min(palItems.length - 1, palSel + 1); renderPalette(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { palSel = Math.max(0, palSel - 1); renderPalette(); e.preventDefault(); }
  else if (e.key === 'Enter') { runPal(palSel); e.preventDefault(); }
  else if (e.key === 'Escape') { closePalette(); e.preventDefault(); }
  const li = ui.palList.children[palSel]; if (li) li.scrollIntoView({ block: 'nearest' });
}

// ------------------------------------------------------------------ settings drawer
let tab = 'look';
const TABS = [['look', 'Look'], ['files', 'Files'], ['speed', 'Speed'], ['sending', 'Sending'], ['privacy', 'Privacy'], ['extensions', 'Extensions'], ['window', 'Window'], ['keys', 'Shortcuts'], ['about', 'About']];
function toggleDrawer(force) {
  toggleExports(false);
  const on = force ?? !ui.drawer.classList.contains('on');
  if (on && locked) return;
  ui.drawer.classList.toggle('on', on); ui.scrim.classList.toggle('on', on);
  if (on) { closePalette(); togglePanel(null); renderTab(); outPaint(); }
}
function openDrawer(t) { if (t) tab = t; toggleDrawer(true); }

const sec = t => h('div', { class: 'gx-sec' }, t);
const row = (label, sub, ...ctrl) => { for (const c of ctrl) if (c && c.matches && c.matches('[role=switch]')) c.setAttribute('aria-label', tr(String(label))); return h('div', { class: 'gx-row' }, h('div', { class: 'gx-lbl' }, h('b', null, label), sub ? h('small', null, sub) : null), ...ctrl); };
const sw = key => h('button', { class: 'gx-sw' + (S[key] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!S[key]), onclick: () => set({ [key]: !S[key] }) });
let themeDue = 0; // one drawing per frame while a slider moves
function rangeRow(label, sub, key, min, max, step, fmt) {
  const val = h('span', { class: 'gx-val' }, fmt(S[key]));
  const pct = v => ((v - min) / (max - min) * 100) + '%';
  const input = h('input', { type: 'range', class: 'gx-range', min, max, step, value: S[key], 'aria-label': label, style: { '--p': pct(S[key]) },
    oninput: e => { const v = parseFloat(e.target.value); e.target.style.setProperty('--p', pct(v)); val.textContent = fmt(v); S[key] = v; if (!themeDue) themeDue = requestAnimationFrame(() => { themeDue = 0; applyTheme(); }); }, onchange: e => set({ [key]: parseFloat(e.target.value) }) }); // kept when he lets go, not in the middle of a drag
  return row(label, sub, input, val);
}
const seg = (key, options) => h('div', { class: 'gx-seg' }, options.map(([v, l]) => h('button', { class: S[key] === v ? 'on' : '', onclick: () => set({ [key]: v }) }, l)));
async function chooseWallpaper() {
  const r = await ipcRenderer.invoke('gx:pick-wallpaper');
  if (!r) return;
  if (r.error) return toast(r.error, { error: true });
  await set({ wallpaper: r.name });
  toast('Wallpaper set.', { icon: 'image' });
}

// a message colour: ready colours, one of his own, or the theme's
let colorT = 0;
const colorRow = (label, key, base) => h('div', { class: 'gx-colrow' }, h('b', null, label), h('div', { class: 'gx-sws' },
  h('button', { class: 'gx-swc auto' + (S[key] ? '' : ' on'), onclick: () => set({ [key]: '' }) }, tr2('الأصلي', 'Theme')),
  BUBBLE_COLORS.map(c => h('button', { class: 'gx-swc' + (S[key] === c ? ' on' : ''), 'data-c': c, 'aria-label': c, style: { background: c }, onclick: () => set({ [key]: c }) })),
  h('input', { type: 'color', class: 'gx-color', title: tr2('لون من عندك', 'Your own colour'), 'aria-label': tr2('لون من عندك', 'Your own colour'), value: S[key] || base, oninput: e => { const v = S[key] = e.target.value; applyTheme(); clearTimeout(colorT); colorT = setTimeout(() => set({ [key]: v }), 350); }, onblur: () => setTimeout(applyTheme, 400) })));
let cfWho = 'both';
function chatFontCards() {
  const keys = cfWho === 'both' ? ['chatFontMe', 'chatFontYou'] : [cfWho], isOn = k => keys.every(x => (S[x] || '') === k), pick = k => set(Object.fromEntries(keys.map(x => [x, k])));
  return [h('div', { class: 'gx-cfwho' }, h('div', { class: 'gx-seg' }, [['both', tr2('الكل', 'Both')], ['chatFontMe', tr2('رسايلي', 'Mine')], ['chatFontYou', tr2('رسايلهم', 'Theirs')]].map(([v, l]) => h('button', { class: cfWho === v ? 'on' : '', 'data-who': v, onclick: () => { cfWho = v; renderTab(); } }, l)))),
    h('div', { class: 'gx-fonts gx-chatfonts' }, [['', [tr2('زي خط البرنامج', 'Same as the program'), 1]], ...Object.entries(CHAT_FONTS).filter(([, c]) => fontHere(c[0]))].map(([k, c]) =>
      h('button', { class: 'gx-fontcard' + (isOn(k) ? ' on' : ''), 'data-cf': k, onclick: () => pick(k) }, h('b', { dir: 'rtl', style: k ? { fontFamily: `"${c[0]}"`, fontSize: 17 * c[1] + 'px' } : {} }, 'إزيك، عامل إيه؟'), h('small', { dir: 'auto' }, c[0]))))];
}
function renderTab() {
  setKids(ui.tabs, ...TABS.map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; ui.body.scrollTop = 0; renderTab(); } }, l)));
  const keepScroll = ui.body.scrollTop;
  const B = [];
  if (tab === 'look') {
    B.push(sec(tr2('ألوان الرسايل', 'Message colours')), colorRow(tr2('رسايلي', 'My messages'), 'bubbleOut', '#1d5c4a'), colorRow(tr2('رسايلهم', 'Their messages'), 'bubbleIn', '#2a3340'));
    B.push(sec(tr2('خط الشات', 'Chat font')), ...chatFontCards());
    B.push(sec('Theme'), h('div', { class: 'gx-themes' }, Object.entries(PRESETS).map(([k, p]) =>
      h('button', { class: 'gx-theme' + (S.theme === k ? ' on' : ''), onclick: () => set({ theme: k, accent: '' }) }, h('i', { style: { background: p.sw } }), h('span', null, p.name)))));
    B.push(row('Accent color', S.accent ? 'Custom' : 'Follows the theme',
      h('input', { type: 'color', class: 'gx-color', value: S.accent || (PRESETS[S.theme] || PRESETS.fisher).accent, onchange: e => set({ accent: e.target.value }) }),
      S.accent ? h('button', { class: 'gx-act small', onclick: () => set({ accent: '' }) }, 'Reset') : null));
    B.push(sec('Font'), h('div', { class: 'gx-fonts' }, fontsHere().map(([k, f]) =>
      h('button', { class: 'gx-fontcard' + (S.font === k ? ' on' : ''), onclick: () => set({ font: k }) },
        h('b', { style: { fontFamily: f.stack || 'Roboto, "Segoe UI", sans-serif' } }, 'Aa Glass'), h('small', null, `${f.label} · ${tr(f.note)}`)))));
    B.push(rangeRow('Message text size', '0 = WhatsApp default', 'msgSize', 0, 22, 0.5, v => v ? v + 'px' : 'auto'));
    B.push(sec('Glass'));
    if (CAN_GLASS) B.push(row('Glass effect', 'See-through panels over the window backdrop', sw('glass')));
    if (CAN_GLASS) B.push(row('Window material', 'Windows 11 backdrop', seg('material', [['acrylic', 'Acrylic'], ['mica', 'Mica'], ['tabbed', 'Tabbed'], ['none', 'Solid']])));
    B.push(rangeRow('Panel opacity', 'Lower = more see-through', 'panelOpacity', 0.1, 0.95, 0.01, v => Math.round(v * 100) + '%'));
    B.push(rangeRow('Blur', 'Frosting behind panels', 'blur', 0, 40, 1, v => v + 'px'));
    B.push(rangeRow('Corner radius', 'Bubbles, message box and panels', 'radius', 0, 26, 1, v => v + 'px'));
    B.push(sec('Chat'));
    B.push(row('Wallpaper', S.wallpaper ? 'Custom image' : 'None',
      h('button', { class: 'gx-act small', onclick: chooseWallpaper }, icon('image'), 'Choose'),
      S.wallpaper ? h('button', { class: 'gx-act small', onclick: () => set({ wallpaper: '' }) }, 'Clear') : null));
    B.push(rangeRow('Wallpaper dim', 'Keeps messages readable', 'wallpaperDim', 0, 0.9, 0.01, v => Math.round(v * 100) + '%'));
    B.push(row(tr2('شات على خط واحد', 'Chat on one line'), tr2('كلامك ناحية وكلامه ناحية، والوقت على الخط', 'You on one side, the other person on the other'), sw('lineChat')));
    B.push(rangeRow(tr2('سرعة السكرول في الشات', 'Chat scroll speed'), tr2('كل لفة عجلة بتحرّك قد إيه', 'How far each wheel step goes'), 'scrollSpeed', 1, 4, 0.25, v => v + '×'));
    B.push(rangeRow('Doodle pattern', 'WhatsApp\'s background pattern', 'doodle', 0, 1, 0.01, v => Math.round(v * 100) + '%'));
    B.push(row('Reset look', 'Back to defaults (keeps replies, notes, PIN)', h('button', { class: 'gx-act small', onclick: () => ipcRenderer.invoke('gx:reset') }, 'Reset')));
  }
  if (tab === 'files') {
    B.push(sec(tr2('فولدرات التنزيلات', 'Downloads folders')), srcFolders('downFolders', tr2('دلوقتي بيجيب من فولدر التنزيلات بتاع ويندوز.', 'Now it reads the Windows Downloads folder.')));
    B.push(sec(tr2('فولدرات الفيديوهات', 'Videos folders')), srcFolders('videoFolders', tr2('أي فيديو جديد جواه بيظهر في التصديرات.', 'Any new video in it shows in Exports.')));
    B.push(sec(tr2('بريمير وافتر', 'Premiere and After Effects')), srcAdobe());
    B.push(h('div', { class: 'gx-acts' }, h('button', { class: 'gx-act', onclick: () => howOpen() }, icon('info'), tr2('بيشتغل إزاي', 'How it works'))));
  }
  if (tab === 'speed') {
    B.push(sec('Lean WhatsApp'));
    B.push(h('p', { class: 'gx-note' }, 'Hide the parts of WhatsApp most people never use. Nothing is deleted; switch them back on any time.'));
    B.push(row('Hide Meta AI', 'The Meta AI button and suggestions', sw('hideMetaAI')));
    B.push(row('Hide Updates', 'Status and Channels in the left bar', sw('hideUpdates')));
    B.push(row('Hide Communities', 'The Communities button in the left bar', sw('hideCommunities')));
    B.push(row('Hide app promos', '"Download WhatsApp for Windows" banners', sw('hidePromos')));
    B.push(sec('Smoothness'));
    B.push(row(tr2('الأنيميشن', 'Motion'), tr2('حركة المجموعات والقوايم والرسايل الجديدة', 'Panels, lists and new messages'), sw('motion')));
    B.push(row('Message animations', 'Off is smoother in long chats', sw('animations')));
    if (CAN_GLASS) B.push(row('Glass effect', 'Off = solid panels, lightest on older PCs', sw('glass')));
    if (CAN_GLASS) B.push(row('Window material', 'Solid uses the least GPU', seg('material', [['acrylic', 'Acrylic'], ['mica', 'Mica'], ['none', 'Solid']])));
    B.push(h('div', { class: 'gx-acts' },
      h('button', { class: 'gx-act', onclick: () => win('hard-reload') }, icon('refresh'), 'Clear cache & reload')));
    B.push(h('p', { class: 'gx-note' }, 'If WhatsApp ever feels slow after an update, "Clear cache & reload" keeps you signed in and usually fixes it.'));
  }
  if (tab === 'sending') {
    B.push(sec('Send files'), h('div', { class: 'gx-acts' },
      h('button', { class: 'gx-act primary', onclick: () => { toggleDrawer(false); openPick(); } }, icon('paperclip'), 'Send files as documents'),
      h('button', { class: 'gx-act', onclick: () => { toggleDrawer(false); ipcRenderer.invoke('gx:snip'); } }, icon('scissors'), 'Snip & send'),
      h('button', { class: 'gx-act', onclick: () => { toggleDrawer(false); pasteAsDocument(); } }, icon('clip'), 'Paste as document')));
    B.push(row('Drag & drop files', null)); B.push(h('div', { style: { margin: '-2px 0 10px' } }, seg('dropMode', [['ask', 'Ask'], ['document', 'Always document'], ['media', 'Always photo/video'], ['default', 'WhatsApp default']])));
    B.push(row('Paste images into the message box', null)); B.push(h('div', { style: { margin: '-2px 0 10px' } }, seg('pasteMode', [['ask', 'Ask'], ['document', 'Always document'], ['default', 'WhatsApp default']])));
    B.push(row('Snip & send screenshots', null)); B.push(h('div', { style: { margin: '-2px 0 10px' } }, seg('snipMode', [['ask', 'Ask'], ['document', 'Document'], ['media', 'Photo']])));
    B.push(row('Send automatically', 'Press send for you after files are attached', sw('autoSend')));
    B.push(row('"Send to" in Explorer', 'Right-click files › Send to › Fisherman', sw('sendToMenu')));
    B.push(row('Formatting bar', 'Bold / italic / strike / mono when you select text', sw('formatting')));
    B.push(sec('Quick replies'));
    const snips = (S.snippets || []).map(s => ({ ...s }));
    let tmr;
    const save = () => { clearTimeout(tmr); tmr = setTimeout(() => set({ snippets: snips }), 400); };
    snips.forEach((s, i) => B.push(h('div', { class: 'gx-snip' },
      h('div', { class: 'gx-snip-top' },
        h('input', { class: 'gx-input', value: s.name, placeholder: 'Name', oninput: e => { s.name = e.target.value; save(); } }),
        h('button', { class: 'gx-btn', 'aria-label': 'Delete', onclick: () => { snips.splice(i, 1); set({ snippets: snips }); } }, icon('trash'))),
      h('textarea', { class: 'gx-textarea', value: s.text, placeholder: 'Message text', oninput: e => { s.text = e.target.value; save(); } }))));
    B.push(h('button', { class: 'gx-act', onclick: () => set({ snippets: [...snips, { name: 'New reply', text: '' }] }) }, icon('plus'), 'Add quick reply'));
    B.push(h('p', { class: 'gx-note' }, 'Use them from ⚡, Ctrl+Shift+Q, Alt+1…9, or Ctrl+K and type "insert".'));
  }
  if (tab === 'privacy') {
    B.push(sec('App lock'));
    const pin = h('input', { class: 'gx-input', type: 'password', inputmode: 'numeric', placeholder: S.hasPin ? 'New PIN (4–12 digits)' : 'PIN (4–12 digits)', style: { width: '170px' } });
    B.push(row(S.hasPin ? 'PIN is set' : 'Set a PIN', 'Locks the program with a blurred screen', pin,
      h('button', { class: 'gx-act small primary', onclick: async () => { const ok = await ipcRenderer.invoke('gx:set-pin', pin.value.trim()); toast(ok ? 'PIN saved. App lock is on.' : 'Use 4–12 digits.', { error: !ok, icon: 'lock' }); } }, 'Save')));
    if (S.hasPin) {
      B.push(row('App lock', null, sw('lockEnabled')));
      B.push(row('Lock after idle', S.lockAfter ? `${S.lockAfter} minutes without using the PC` : 'Only when the program starts',
        seg('lockAfter', [[0, 'Off'], [5, '5m'], [10, '10m'], [30, '30m'], [60, '1h']])));
      B.push(row('Lock when minimized or hidden', null, sw('lockOnMinimize')));
      B.push(h('div', { class: 'gx-acts' },
        h('button', { class: 'gx-act', onclick: () => ipcRenderer.invoke('gx:lock-now') }, icon('lock'), 'Lock now'),
        h('button', { class: 'gx-act', onclick: () => ipcRenderer.invoke('gx:set-pin', '').then(() => toast('PIN removed.', { icon: 'lock' })) }, 'Remove PIN')));
    }
    B.push(sec('Notifications'));
    B.push(row('Do not disturb', 'No pop-ups and no taskbar flashing', sw('dnd')));
    const tFrom = h('input', { class: 'gx-input', type: 'time', value: S.quietFrom, style: { width: '110px' }, onchange: e => set({ quietFrom: e.target.value }) });
    const tTo = h('input', { class: 'gx-input', type: 'time', value: S.quietTo, style: { width: '110px' }, onchange: e => set({ quietTo: e.target.value }) });
    B.push(row('Quiet hours', 'Do not disturb every day', sw('quietHours')));
    if (S.quietHours) B.push(h('div', { class: 'gx-row' }, h('div', { class: 'gx-lbl' }, h('b', null, 'From')), tFrom, h('b', null, 'to'), tTo));
    B.push(row('Also mute sounds', 'While do not disturb is active', sw('dndMute')));
    B.push(row('Hide message text in pop-ups', 'Shows "New message" instead', sw('hideNotifText')));
    B.push(sec('On screen'));
    B.push(row('Privacy blur', 'Blur chats and messages until you hover', sw('privacyBlur')));
    B.push(row('Hide profile pictures', null, sw('hideAvatars')));
    B.push(row('Hide message previews', 'In the chat list', sw('hidePreviews')));
  }
  if (tab === 'extensions') {
    B.push(sec('Built-in'));
    B.push(row('Focus mode', 'Hide the chat list', sw('focusMode')));
    B.push(row('Wide chat', 'Messages use more of the width', sw('wideChat')));
    B.push(row('Compact bubbles', 'Tighter message padding', sw('compact')));
    B.push(row('Squircle avatars', 'Rounded-square profile pictures', sw('squircle')));
    B.push(row('Message animations', 'Soft slide-in for messages', sw('animations')));
    B.push(row('Formatting bar', 'Appears when you select text in the message box', sw('formatting')));
    B.push(sec('Your extensions'));
    const extBox = h('div', null, h('p', { class: 'gx-note' }, 'Loading…'));
    B.push(extBox);
    ipcRenderer.invoke('gx:list-extensions').then(list => {
      setKids(extBox, ...(list.length ? list.map(x => row(x.file, x.type === 'css' ? 'Style' : 'Script',
        h('button', { class: 'gx-sw' + (x.enabled ? ' on' : ''), role: 'switch', onclick: () => set({ extensions: { ...S.extensions, [x.file]: !x.enabled } }) })))
        : [h('p', { class: 'gx-note' }, 'No extensions found.')]));
    });
    B.push(h('div', { class: 'gx-acts' },
      h('button', { class: 'gx-act', onclick: () => ipcRenderer.invoke('gx:open', 'extensions') }, icon('folder'), 'Open folder'),
      h('button', { class: 'gx-act', onclick: () => ipcRenderer.invoke('gx:reload-extensions').then(() => { renderTab(); toast('Extensions reloaded.'); }) }, icon('refresh'), 'Reload')));
    B.push(sec('Custom CSS'));
    let ctmr;
    B.push(h('textarea', { class: 'gx-textarea', dir: 'ltr', spellcheck: 'false', placeholder: '/* Your CSS, applied live */\n#main [data-testid="msg-container"] { font-size: 15px; }',
      value: S.customCSS || '', oninput: e => { clearTimeout(ctmr); const v = e.target.value; ctmr = setTimeout(() => set({ customCSS: v }), 500); } }));
  }
  if (tab === 'window') {
    B.push(sec('Window'));
    B.push(row('Always on top', null, h('button', { class: 'gx-sw' + (S.alwaysOnTop ? ' on' : ''), role: 'switch', onclick: () => win('top') })));
    B.push(row('Bubbles', 'A circle with the picture of whoever writes', sw('bubbles')));
    B.push(row(tr2('مين بيكتب ومين شاف', 'Who is writing, who saw it'), tr2('لسان صغير بصورته على حرف الشباك اليمين. كليك يمين عليه يخفيه', 'A small tongue with the picture at the right edge. Right-click hides it'), sw('liveEdge')));
    B.push(row('Bubbles while the window is open', 'Off = only when the window is hidden or behind', sw('bubblesAlways')));
    B.push(row(tr2('اللغة', 'Language'), null, h('div', { class: 'gx-seg' }, [['ar', 'العربي'], ['en', 'English']].map(([k, l]) => h('button', { class: LANG === k ? 'on' : '', onclick: () => { if (LANG !== k) langSet(k).then(() => location.reload()); } }, h('bdi', null, l))))));
    B.push(row('Close to tray', 'Keep running for notifications and bubbles', sw('closeToTray')));
    B.push(row('Start with Windows', 'Starts hidden in the tray', sw('startWithWindows')));
    B.push(row('Start minimized', null, sw('startMinimized')));
    B.push(row(tr2('مربع الهمزات والتشكيل', 'Hamza and marks box'), tr2('دوس واضغط الاختصار اللي يعجبك', 'Press, then type the shortcut you like'), keyPick()));
    let ktmr;
    B.push(row('Show/hide hotkey', 'Works from any app', h('input', { class: 'gx-input', style: { width: '190px' }, value: S.hotkey || '',
      oninput: e => { clearTimeout(ktmr); const v = e.target.value; ktmr = setTimeout(() => set({ hotkey: v }), 700); } })));
    B.push(row('Zoom', Math.round((S.zoom || 1) * 100) + '%',
      h('button', { class: 'gx-act small', onclick: () => win('zoom-out') }, '−'),
      h('button', { class: 'gx-act small', onclick: () => win('zoom-reset') }, '100%'),
      h('button', { class: 'gx-act small', onclick: () => win('zoom-in') }, '+')));
    B.push(sec('Downloads'));
    B.push(row('Save files to', S.downloadDir || 'Ask every time',
      h('button', { class: 'gx-act small', onclick: async () => { const d = await ipcRenderer.invoke('gx:pick-folder'); if (d) set({ downloadDir: d }); } }, icon('folder'), 'Choose'),
      S.downloadDir ? h('button', { class: 'gx-act small', onclick: () => set({ downloadDir: '' }) }, 'Ask') : null));
    B.push(h('div', { class: 'gx-acts' },
      h('button', { class: 'gx-act', onclick: () => ipcRenderer.invoke('gx:open', 'downloads') }, icon('folder'), 'Open downloads'),
      h('button', { class: 'gx-act', onclick: () => win('hard-reload') }, icon('refresh'), 'Clear cache & reload'),
      h('button', { class: 'gx-act', onclick: () => win('devtools') }, icon('code'), 'Developer tools')));
  }
  if (tab === 'keys') {
    const keys = [
      ['Command palette', 'Ctrl K'], ['Settings', 'Ctrl ,'], ['Send files as documents', 'Ctrl Shift D'], ['Paste image as document', 'Ctrl Shift V'],
      ['Snip & send screenshot', 'Ctrl Shift S'], ['Quick replies', 'Ctrl Shift Q'], ['Insert quick reply 1–9', 'Alt 1…9'], ['Chat notes', 'Ctrl Shift N'],
      ['Open chat 1–9', 'Ctrl 1…9'], ['Bold / italic (selected text)', 'Ctrl B / I'], ['Strike / monospace', 'Ctrl Shift X / K'],
      [tr2('الهمزات والتشكيل', 'Hamza and marks'), keyName(marksKey())], ['Lock now', 'Ctrl L'], ['Privacy blur', 'Ctrl Shift P'], ['Focus mode', 'Ctrl Shift F'], ['Always on top', 'Ctrl Shift T'], ['Mini mode', 'Ctrl Shift M'],
      ['Zoom in / out / reset', 'Ctrl = / - / 0'], ['Reload', 'Ctrl R'], ...(S.hotkey ? [['Show / hide (global)', (S.hotkey || '').replace('CommandOrControl', 'Ctrl').replace(/\+/g, ' ')]] : [])
    ];
    B.push(sec('Keyboard shortcuts'), h('table', { class: 'gx-keys' }, h('tbody', null, keys.map(([a, k]) => h('tr', null, h('td', null, a), h('td', null, k.split(' ').map(x => [h('kbd', null, x), ' '])))))));
  }
  if (tab === 'about') {
    B.push(sec('Fisherman ' + VERSION));
    B.push(h('p', { style: { color: 'var(--t-fg2)' } }, 'The real WhatsApp Web page in a light window of its own.'));
    B.push(h('p', { class: 'gx-note' }, tr2('برنامج مش رسمي، ومالوش علاقة بواتساب ولا ميتا. واتساب بيقول إن البرامج غير الرسمية مخالفة لشروطه، فاستخدامه على مسؤوليتك.', 'Unofficial: not made or approved by WhatsApp or Meta. WhatsApp says unofficial apps are against its terms, so using it is your own choice.')));
    B.push(h('p', { class: 'gx-note' }, 'Look and tools adapted from Glasschat (MIT). Settings, notes, PIN and the login stay on this PC.'));
    B.push(h('div', { class: 'gx-acts' }, h('button', { class: 'gx-act', onclick: () => ipcRenderer.invoke('gx:open', 'data') }, icon('folder'), 'Open app data folder'), h('button', { class: 'gx-act', onclick: () => { toggleDrawer(false); welOpen(true); } }, icon('refresh'), tr2('شوف خطوات البداية تاني', 'See the first steps again'))));
  }
  setKids(ui.body, ...B);
  ui.body.scrollTop = keepScroll;
}

// ------------------------------------------------------------------ keyboard
function onKey(e) {
  if (locked) { if (!e.target.closest || !e.target.closest('#gx-lock')) { e.preventDefault(); e.stopPropagation(); } return; }
  const c = e.ctrlKey || e.metaKey, s = e.shiftKey, k = e.key.toLowerCase();
  const go = fn => { e.preventDefault(); e.stopPropagation(); fn(); };
  if (tray && (e.key === 'Escape' || e.key === 'Enter')) return; // the tray answers these itself
  if (e.key === 'Escape') {
    if (ui.palette.classList.contains('on')) return go(closePalette);
    if (ui.drawer.classList.contains('on')) return go(() => toggleDrawer(false));
    if (ui.drop.classList.contains('on')) return go(hideChooser);
    if (ui.exp.classList.contains('on')) return go(() => toggleExports(false));
    if (secOn) return go(closeSection);
    if (ui.belbox.classList.contains('on')) return go(closeSound);
    if (popOn) return go(() => ipcRenderer.invoke('x:pop-close'));
    if ($('.gx-float.on')) return go(() => togglePanel(null));
    return;
  }
  const inCompose = composeBox() && composeBox().contains(e.target);
  if (inCompose && c && !s && k === 'b') return go(() => wrapSelection('*'));
  if (inCompose && c && !s && k === 'i') return go(() => wrapSelection('_'));
  if (inCompose && c && s && k === 'x') return go(() => wrapSelection('~'));
  if (inCompose && c && s && k === 'k') return go(() => wrapSelection('```'));
  if (c && !s && k === 'k') return go(openPalette);
  if (c && !s && e.key === ',') return go(() => toggleDrawer());
  if (c && !s && k === 'l') return go(() => S.hasPin ? ipcRenderer.invoke('gx:lock-now') : openDrawer('privacy'));
  if (c && s && k === 'd') return go(() => openPick());
  if (c && s && k === 'v') return go(pasteAsDocument);
  if (c && s && k === 's') return go(() => ipcRenderer.invoke('gx:snip'));
  if (c && s && k === 'q') return go(() => togglePanel('snips'));
  if (c && s && k === 'n') return go(() => togglePanel('notes'));
  if (c && s && k === 'p') return go(() => set({ privacyBlur: !S.privacyBlur }));
  if (c && s && k === 'f') return go(() => set({ focusMode: !S.focusMode }));
  if (c && s && k === 't') return go(() => win('top'));
  if (c && s && k === 'i') return go(() => win('devtools'));
  if (c && !s && (e.key === '=' || e.key === '+')) return go(() => win('zoom-in'));
  if (c && !s && e.key === '-') return go(() => win('zoom-out'));
  if (c && !s && e.key === '0') return go(() => win('zoom-reset'));
  if (c && !s && k === 'r') return go(() => win('reload'));
  if (c && !s && !e.altKey && /^[1-9]$/.test(e.key)) return go(() => jumpToChat(+e.key));
  if (e.altKey && !c && /^[1-9]$/.test(e.key)) { const sn = (S.snippets || [])[+e.key - 1]; if (sn) return go(() => insertText(sn.text)); }
}

// ------------------------------------------------------------------ live chat title in the bar
let lastTitle = null, slowTick = 0;
setInterval(() => {
  if (!(++slowTick % 5)) keepCSS();
  if (!ui.chat || document.hidden) return;
  const t = chatOpen() ? chatTitle() : '';
  if (t !== lastTitle || slowTick < 60 || !(slowTick % 3)) tagLayout();
  if (t !== lastTitle) {
    lastTitle = t;
    ui.chat.textContent = S.privacyBlur ? '' : t;
    ui.tNotes.classList.toggle('on', !!(t && (S.notes || {})[t]));
    if (ui.notes.classList.contains('on')) togglePanel(null);
  }
}, 1000);

// ------------------------------------------------------------------ boot
ipcRenderer.on('gx:settings', async (_e, s) => {
  const wallChanged = s.wallpaper !== S.wallpaper;
  S = s; lastTitle = null;
  if (wallChanged) await loadWallpaper();
  applyTheme();
});
ipcRenderer.on('gx:unread', (_e, n) => { if (ui.unread) { ui.unread.textContent = n > 99 ? '99+' : String(n); ui.unread.classList.toggle('on', n > 0); } });
ipcRenderer.on('gx:mini', (_e, on) => document.documentElement.classList.toggle('gx-mini', on));
ipcRenderer.on('gx:dnd', (_e, on) => { dndOn = on; pushBridgeState(); refreshBar(); });
ipcRenderer.on('gx:lock', (_e, on) => setLocked(on));
ipcRenderer.on('gx:downloaded', (_e, d) => toast('Saved ' + d.name, { icon: 'folder', ms: 6000, action: { label: 'Show', run: () => ipcRenderer.invoke('gx:show-item', d.path) } }));
ipcRenderer.on('gx:files', async (_e, p) => {
  gotFiles(_e.objects, p);
});
ipcRenderer.on('gx:command', (_e, cmd) => {
  if (cmd === 'settings') toggleDrawer();
  else if (cmd === 'palette') openPalette();
  else if (cmd === 'palette-off') closePalette();
  else if (cmd === 'paste-document') pasteAsDocument();
  else if (cmd === 'demo-drop') showChooser([new File(['x'.repeat(2400000)], 'Match poster final.psd', { type: 'image/vnd.adobe.photoshop' }), new File(['x'.repeat(800000)], 'Lineup.png', { type: 'image/png' })]);
  else if (cmd === 'demo-drop-off') hideChooser();
  else if (cmd === 'demo-lock') { ui.lock.classList.add('on'); document.documentElement.classList.add('gx-locked'); }
  else if (cmd === 'demo-lock-off') { ui.lock.classList.remove('on'); document.documentElement.classList.remove('gx-locked'); }
  else if (cmd.startsWith('panel:')) togglePanel(cmd === 'panel:off' ? null : cmd.slice(6));
  else if (cmd.startsWith('tab:')) { tab = cmd.slice(4); ui.body.scrollTop = 0; renderTab(); }
  else if (cmd.startsWith('fmt:')) wrapSelection(cmd.slice(4));
});

async function boot() {
  try {
    const r = await ipcRenderer.invoke('gx:get-settings');
    S = r.settings; VERSION = r.version; dndOn = r.dnd;
    LANG = S.lang === 'en' ? 'en' : 'ar'; document.documentElement.classList.toggle('gx-ar', LANG === 'ar');
    putCSS('glass', CSS_GLASS); putCSS('ui', CSS_UI); putCSS('extra', CSS_EXTRA);
    await loadWallpaper();
    buildUI();
    applyTheme();
    if (r.unread) ipcRenderer.emit('gx:unread', null, r.unread);
    if (r.mini) document.documentElement.classList.add('gx-mini');
    if (r.locked) setLocked(true);
    listen(window, 'keydown', onKey, true);
    let last = null;
    const check = () => { const d = detectDark(); if (d !== last) { last = d; applyTheme(); } };
    new MutationObserver(check).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(check).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    // re-tag right after clicks/keys that open chats or panels; the 1 s timer covers the rest
    listen(window, 'click', () => { queueTag(); setTimeout(queueTag, 250); }, true);
    listen(window, 'keyup', e => { if (e.key === 'Enter' || e.key === 'Escape') setTimeout(queueTag, 120); }, true);
    tagLayout();
    bootExtra(r); if (!S.welcomed && !r.locked) welOpen();
    ipcRenderer.invoke('gx:ready');
  } catch (e) { logErr('boot', e); }
}
if (document.readyState === 'loading') listen(document, 'DOMContentLoaded', boot); else boot();
