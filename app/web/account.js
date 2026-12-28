// Sections, pictures, silenced names, notes and edits belong to ONE WhatsApp account. Another account that signs in
// here starts empty and never sees them; when the first one comes back it finds everything as it was.
// The shell keeps them apart under a one-way mark of the account, never its number.
let accOk = false, accRaw = '', accBusy = false, accSince = 0; const accDone = [];
const accReady = f => { if (accOk) f(); else accDone.push(f); };
function accWho() { // the account's own number as WhatsApp keeps it, without the device part. '' = not known
  let w = ''; for (const k of ['last-wid-md', 'last-wid']) if (!w) try { w = String(JSON.parse(localStorage.getItem(k) || '""') || ''); } catch {}
  if (!w) try { const U = wa('WAWebUserPrefsMeUser'), f = U && (U.getMaybeMePnUser || U.getMaybeMeUser); w = f ? String(f() || '') : ''; } catch {}
  return w.split('@')[0].split(':')[0].split('.')[0];
}
const accMark = async w => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gx-account:' + w)))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
const accStore = () => { try { return wa('WAWebCollections').Chat.getModelsArray(); } catch { return []; } };
function accSwap(from, to) { // what the page itself keeps
  const L = { [PIC_KEY]: () => { faces = {}; }, [SENT_KEY]: () => { sentSeen = {}; } };
  for (const [k, clear] of Object.entries(L)) try { const now = localStorage.getItem(k); if (now) localStorage.setItem(k + ':' + (from || 'before'), now); localStorage.removeItem(k); clear(); } catch {}
  try { const a = localStorage.getItem(PIC_KEY + ':' + to), b = localStorage.getItem(SENT_KEY + ':' + to); if (a) { faces = JSON.parse(a); localStorage.setItem(PIC_KEY, a); } if (b) { sentSeen = JSON.parse(b); localStorage.setItem(SENT_KEY, b); } } catch {}
  live.clear(); liveRead.clear(); liveEdge(); known.clear(); known2.clear(); idSeen.clear(); picAsked.clear(); newName.clear(); kindMap = new Map(); kindAt = -1e9; followed = null; gOpen = null; gPick = null;
  clearTimeout(edTimer); edReady = edCan = false; ed = { v: 1, videos: [], items: [], people: {}, logos: {} }; if (edUI) toggleEdits(false); edStop();
}
async function accLook() {
  if (accBusy || !waUp() || !$('#pane-side')) return; const w = accWho(); if (accOk && (!w || w === accRaw)) return;
  accSince = accSince || performance.now(); const waited = performance.now() - accSince; if (!w) { if (waited > 9000) accGo(''); return; } // WhatsApp changed where it keeps it: as before
  accBusy = true;
  try {
    const mark = await accMark(w); if (S.account === mark) { accGo(w); return; }
    accOk = false; const n = accStore().length; if ((!n || waited < 3500) && waited < 20000) return; // the chats say whose sections these are, so they have to be there first
    const from = S.account || '', r = await ipcRenderer.invoke('x:account', mark, accStore().map(c => chatKey(c.id))); if (!r) return;
    if (r.changed) accSwap(from, mark); S = r.settings; accGo(w);
  } catch (e) { logErr('account', e); accGo(w); } finally { accBusy = false; }
}
async function accAgain(mark) { // the list was still filling the first time
  if (S.account !== mark || !accOk) return; try { const r = await ipcRenderer.invoke('x:account', mark, accStore().map(c => chatKey(c.id))); if (!r || !r.changed) return; for (const k of [PIC_KEY, SENT_KEY]) { const v = localStorage.getItem(k + ':before'); if (v) localStorage.setItem(k + ':' + mark, v); } accSwap(mark, mark); S = r.settings; accGo(accRaw); } catch (e) { logErr('account again', e); }
}
function accGo(w) { accRaw = w; accOk = true; accSince = 0; if (S.account) for (const t of [20000, 90000]) setTimeout(accAgain, t, S.account); drawGroups(true); edLoad(); accDone.splice(0).forEach(f => { try { f(); } catch (e) { logErr('account ready', e); } }); }
setInterval(accLook, 400);

// ------------------------------------------------------------------ signing out, so another account can come in: it opens WhatsApp's own question, and only he answers it
let outBusy = false;
const outItem = () => $$('svg').filter(x => /ic-logout/.test(($('title', x) || {}).textContent || '') && !x.closest('#gx-root, #main, #pane-side')).map(x => x.closest('[role="menuitem"], button, [role="button"], [role="listitem"]')).find(x => x && x.offsetWidth);
const outMenu = () => $$('#side header button, #side header [role="button"], header button, header [role="button"]').find(x => x.offsetWidth && !x.closest('#main, #gx-root') && /ic-more-vert|^menu$/i.test(svgTitle(x)));
const outSets = () => $$('header button, header [role="button"]').find(x => x.offsetWidth && !x.closest('#main, #gx-root') && (/ic-settings/.test(svgTitle(x)) || /^(settings|الإعدادات)$/i.test(x.getAttribute('aria-label') || '')));
const outAsks = () => $('[data-testid="popup-controls-ok"]') || $$('[role="dialog"]').find(x => x.offsetWidth && !x.closest('#gx-root') && $$('button', x).length > 1);
function outPaint() {
  if (!ui.out) return; const here = !!$('#pane-side');
  setKids(ui.out, h('button', { class: 'gx-act', 'data-out': 'ask', disabled: here && !outBusy ? null : 'disabled', onclick: outGo }, icon('exit'), tr2('تسجيل الخروج', 'Sign out')), h('small', null, here ? tr2('بيفتح سؤال واتساب، وإنت اللي بتأكد', 'Opens WhatsApp\'s question, you confirm') : tr2('مفيش حساب داخل دلوقتي', 'No account is signed in')));
}
async function outGo() {
  if (outBusy) return; outBusy = true; outPaint(); let ok = false;
  try {
    toggleDrawer(false); for (const way of [outMenu, outSets]) {
      const b = way(); if (!b) continue; realClick(b); const it = await waitFor(outItem, 1800, 40); if (!it) { escapeKey(); await sleep(150); continue; }
      it.scrollIntoView({ block: 'nearest' }); realClick(it); ok = !!(await waitFor(outAsks, 2500, 50)); break;
    }
  } catch (e) { logErr('sign out', e); }
  outBusy = false; outPaint();
  toast(ok ? tr2('أكّد من نافذة واتساب. مربعاتك وملاحظاتك هتفضل محفوظة هنا.', 'Confirm in WhatsApp\'s window. Your sections and notes stay here.') : tr2('مالقيتش زرار الخروج. من موبايلك: الأجهزة المرتبطة، دوس على الجهاز ده، وبعدها تسجيل الخروج.', 'Log out was not found. On your phone: Linked devices, press this computer, then Log out.'), { icon: 'exit', ms: ok ? 6000 : 14000 });
}
