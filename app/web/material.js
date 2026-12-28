// Files inside messages: what a message holds, watching the open chat, and bringing a file through WhatsApp's own Download.
let matBusy = null, matTimer = 0, matWatch = null, matSince = 0;
const FILE_NAME = /\.(pdf|zip|rar|7z|docx?|pptx?|xlsx?|csv|txt|ai|eps|svg|psd|aep|mogrt|mp4|mov|mxf|avi|mkv|mp3|wav|m4a|aac|ogg|flac|jpe?g|png|webp|heic|tiff?|ttf|otf|srt)$/i;

// 'file' (picture, video, document, album), 'voice', or ''
function matKind(m) {
  if ($('[data-testid="link-preview-container"], [data-testid^="sticker"]', m)) return '';
  if ($('[data-testid="ptt_audio_body"]', m)) return 'voice';
  if ($('[data-testid="image-thumb"], [data-testid="media-url-provider"], [data-testid*="video"], [data-testid*="document"], [data-testid*="album"], [data-testid*="audio"], [data-icon*="document"], video', m)) return 'file';
  if ($$('svg title', m).some(t => /document|video|audio-file|ic-draft|ic-description/i.test(t.textContent))) return 'file';
  return $$('span', m).some(s => !s.children.length && s.textContent.length < 160 && FILE_NAME.test(s.textContent.trim())) && $('button, [role="button"]', m) ? 'file' : '';
}
const matId = m => { const r = m.closest('[data-id]'); return r ? r.getAttribute('data-id') : ''; };
const matOf = id => { const r = $$('#main [data-id]').find(x => x.getAttribute('data-id') === id); return r && $('[data-testid="msg-container"]', r); };
const matSide = m => { const k = m.getAttribute('data-gx'); if (k) return k === 'me' ? 'out' : 'in'; const a = m.getBoundingClientRect(), b = $('#main').getBoundingClientRect(); return a.left - b.left > b.right - a.right ? 'out' : 'in'; };
function matScan() { // the files he sent are counted, so "who gets the video?" knows whom he sends to most
  matTimer = 0; if (document.hidden) return; lineLate();
  for (const m of $$('#main [data-testid="msg-container"]')) {
    if (m.gxMat && (m.gxMat !== 'none' || m.gxLook >= 3)) continue; m.gxLook = (m.gxLook || 0) + 1; m.gxMat = matKind(m) || 'none';
    if (m.gxMat === 'file' && matSide(m) === 'out' && ($('[data-testid*="video"], [data-testid*="document"], [data-icon*="document"]', m) || $$('span', m).some(s => !s.children.length && FILE_NAME.test(s.textContent.trim())))) sawSent(chatTitle(), matId(m));
  }
}
const queueMat = () => { if (!matTimer) matTimer = setTimeout(matScan, 220); };
listen(document, 'visibilitychange', () => { if (!document.hidden) queueMat(); }); // messages that came while another window covered this one
// the mouse wheel in a chat goes further (he sets how far) and glides to its place; a touchpad is left as it is
function wheelOn(main) {
  if (main.gxWheel) return; main.gxWheel = true; let box = null, left = 0, last = 0, on = false;
  const step = t => {
    const dt = Math.max(4, Math.min(40, t - last)); last = t; let d = left * (1 - Math.exp(-dt / 65)); d = Math.abs(left) < 2 ? left : Math.sign(d) * Math.max(1, Math.round(Math.abs(d)));
    const was = box.scrollTop; box.scrollTop = was + d; left -= d;
    if (Math.abs(left) < 1 || box.scrollTop === was || !box.isConnected) { on = false; left = 0; return; } requestAnimationFrame(step);
  };
  listen(main, 'wheel', e => {
    const k = Number(S.scrollSpeed) || 1, w = Math.abs(e.wheelDeltaY);
    if (k <= 1 || e.ctrlKey || e.shiftKey || e.deltaX || !w || w % 120) return;
    let b = e.target; while (b && b !== main && !(b.scrollHeight > b.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(b).overflowY))) b = b.parentElement;
    if (!b || b === main || b.clientHeight < 200) return;
    e.preventDefault(); const d = e.deltaY * k; if (b !== box || Math.sign(d) !== Math.sign(left)) left = 0; box = b; left += d;
    if (!on) { on = true; last = performance.now(); requestAnimationFrame(step); }
  }, { passive: false });
}
// one watcher on the open chat: keeps our signs on it, and lets a message that has just arrived come in softly
function watchMain() {
  const main = $('#main'); if (!main || main === matWatch) return;
  matWatch = main; wheelOn(main); matSince = performance.now(); let title = chatTitle();
  lineFit(); lineScan(); endWatch(); libButton(); voiceScan(); edScan();
  new MutationObserver(list => {
    if (list.some(x => x.addedNodes.length)) lineScan(); endWatch(); voiceScan(); edScan(); let news = null, hit = false;
    for (const x of list) for (const n of x.addedNodes) if (n.nodeType === 1) { hit = true; const r = n.matches('[data-id]') ? n : n.firstElementChild && n.querySelector('[data-id]'); if (r) news = news ? 'many' : r; }
    if (!hit) return; queueMat();
    if (chatTitle() !== title) { title = chatTitle(); matSince = performance.now(); return; }
    if (news && news !== 'many' && performance.now() - matSince > 1500) { const all = $$('#main [data-id]'); if (all[all.length - 1] === news) play($('[data-testid="msg-container"]', news), [{ opacity: 0, transform: 'translateY(16px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: SPRING, fill: 'none' }); }
  }).observe(main, { childList: true, subtree: true });
  queueMat();
}

// ---- bringing a file
const matEv = { start: 0, done: [], fail: 0, t: 0 };
ipcRenderer.on('x:mat', (_e, d) => {
  matEv.t = performance.now();
  if (d.k === 'start') matEv.start++; else if (d.k === 'done') matEv.done.push(d); else if (d.k === 'fail') { matEv.fail++; matEv.why = d.why || ''; }
});
async function matDownload(m) { // WhatsApp's own menu on the message > Download
  m.scrollIntoView({ block: 'nearest' }); await sleep(80);
  const r = m.getBoundingClientRect(), row = m.closest('[data-id]') || m.parentElement;
  const over = () => { for (const t of ['pointerover', 'mouseover', 'mousemove']) (m.firstElementChild || m).dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: r.left + 30, clientY: r.top + 15, view: window })); };
  const find = () => $$('button, [role="button"], [aria-haspopup]', row).find(x => /ic-expand-more|down-context|chevron/i.test(svgTitle(x)) || /context menu/i.test(x.getAttribute('aria-label') || ''));
  over(); const b = await waitFor(() => find() || (over(), null), 1500, 80); if (!b) return false;
  realClick(b);
  const item = await waitFor(() => $$('[role="menuitem"], [role="menu"] li').find(x => x.offsetWidth && !x.closest('#gx-root') && /ic-download|^download$/i.test(svgTitle(x))), 1500, 60);
  if (!item) { escapeKey(); return false; }
  realClick(item); return true;
}
// WhatsApp fetches the file first. While it says it is fetching we wait (a big one takes minutes); when it says the file is gone we stop at once
const matMsg = id => { try { return wa('WAWebCollections').Msg.getModelsArray().find(x => x.id && x.id.id && id.includes(x.id.id)); } catch { return null; } };
async function matComing(msg, wait) {
  const t = performance.now(); let bad = 0;
  while (!matEv.start) {
    const now = performance.now(), n = now - t, s = String(msg && msg.mediaData && msg.mediaData.mediaStage || ''), busy = s === 'FETCHING';
    if (/^ERROR/.test(s)) { bad = bad || now; if (now - bad > 2500) { matEv.why = s === 'ERROR_MISSING' ? 'gone' : ''; return false; } } else bad = 0; // an old error stays a moment after the press
    if (n > (busy ? 1800000 : wait)) return false;
    if (busy && n > 4000 && matBusy && !matBusy.told) { matBusy.told = true; toast(tr2('الملف كبير وواتساب لسه بينزّله. كمّل شغلك، وهقولك لما يخلص.', 'A big file: WhatsApp is still fetching it. Carry on, you will be told when it is done.'), { icon: 'folder', ms: 6000 }); }
    await sleep(80);
  }
  return true;
}
const matGone = () => tr2('واتساب مابقاش عنده الملف ده. خليه يبعته تاني.', 'WhatsApp no longer has this file. Ask for it to be sent again.');
async function matOne(m, to, wait = 60000) { // one message -> one folder; true when every file of it landed
  Object.assign(matEv, { start: 0, done: [], fail: 0, t: performance.now() }); let ok = false;
  matEv.why = ''; if (!await ipcRenderer.invoke('x:save-arm', to)) return false;
  const run = document.documentElement.classList, msg = matMsg(matId(m)); let went; run.add('gx-matrun'); try { went = await matDownload(m); } finally { run.remove('gx-matrun'); } // WhatsApp's menus are hidden only while ours is pressed
  if (went && await matComing(msg, wait)) {
    await waitFor(() => (matEv.done.length + matEv.fail >= matEv.start && performance.now() - matEv.t > (matEv.start > 1 ? 1200 : 350)) || performance.now() - matEv.t > 120000, 3600000, 120);
    ok = matEv.done.length > 0 && !matEv.fail;
  }
  await ipcRenderer.invoke('x:mat-end'); return ok;
}
const nFiles = n => n === 1 ? 'ملف' : n === 2 ? 'ملفين' : n <= 10 ? `${n} ملفات` : `${n} ملف`;
