// "Save as" with our own window instead of Windows' one: the folders in the middle, where he has just been on the left, his favourites on the right.
// The button sits in the message's row of icons. The file itself comes through WhatsApp's own Download.
Object.assign(ICONS, { saveas: ['M12 3v9', 'M8 8.500l4 4 4-4', 'M3 13v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5'], star: ['M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.800z'], up: ['M12 20V5', 'M6 11l6-6 6 6'], drive: ['M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M3 14h18', 'M17 16.500h.01'], home: ['M4 11l8-7 8 7', 'M6 9.500V20h12V9.500'], newdir: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M12 11v5', 'M9.500 13.500h5'] });
let sv = null, svSeq = 0;
const svPaths = k => (Array.isArray(S[k]) ? S[k] : []), svSame = (a, b) => String(a).replace(/\\+$/, '').toLowerCase() === String(b).replace(/\\+$/, '').toLowerCase();
const svFav = p => svPaths('saveFavs').some(x => svSame(x, p)), svName = p => p.replace(/\\+$/, '').split('\\').pop();
const svKeep = patch => { S = { ...S, ...patch }; set(patch); };

// ---- the icon in the row. WhatsApp's own "save as" (where it has one) opens our window instead of Windows'
const SV_THEIRS = /save.?as|ic-save/i, svTheirs = b => !b.hasAttribute('data-gxsave') && (SV_THEIRS.test(svgTitle(b)) || /^(save as|حفظ باسم)/i.test(b.textContent.trim().replace(svgTitle(b), '')));
function svPress(e) {
  const b = e.target.closest && e.target.closest('[role="menuitem"]'); if (!b || b.closest('#gx-root') || !(b.hasAttribute('data-gxsave') || svTheirs(b)) || !mmFor || document.documentElement.classList.contains('gx-matrun')) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (e.type !== 'click') return; const m = mmFor.m; mmLeave(); openSave(m);
}
for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) listen(window, t, svPress, true);
listen(window, 'keydown', e => { if (e.isTrusted && (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-gxsave]')) { e.preventDefault(); e.stopImmediatePropagation(); e.target.closest('[data-gxsave]').click(); } }, true);
function svInMenu(items) { // called before the row is measured
  if (items.some(x => x.hasAttribute('data-gxsave') || svTheirs(x))) return items; const d = items.find(x => /ic-download|^download$/i.test(svgTitle(x))); if (!d) return items;
  const b = d.cloneNode(true); b.setAttribute('data-gxsave', '1'); b.removeAttribute('id'); b.setAttribute('aria-label', tr2('احفظ في…', 'Save as'));
  const side = b.firstElementChild && b.firstElementChild.lastElementChild, t = side && ($$('span', side).find(x => !x.children.length) || side); if (t) t.textContent = tr2('احفظ في…', 'Save as'); d.after(b);
  const l = [...items]; l.splice(items.indexOf(d) + 1, 0, b); return l;
}

// ---- the window
function buildSave() {
  ui.save = h('div', { id: 'gx-save', dir: 'ltr', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr2('احفظ في…', 'Save as'), tabindex: '-1', onpointerdown: e => { if (e.target === ui.save || e.target.classList.contains('gx-svcols')) closeSave(); } });
  listen(window, 'resize', () => sv && svFit());
  listen(window, 'keydown', e => {
    if (!sv || !e.isTrusted) return; const typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (sv.making) { sv.making = false; svDraw(); } else if (sv.q) { sv.q = ''; svDraw(); } else closeSave(); }
    else if (e.key === 'Backspace' && !typing) { e.preventDefault(); e.stopImmediatePropagation(); svUp(); }
    else if (!ui.save.contains(e.target) && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); ui.save.focus(); }
  }, true);
  return [ui.save];
}
const svFit = () => ui.save.classList.toggle('narrow', innerWidth < 860);
function closeSave() { if (!sv) return; if (sv.eye) sv.eye.disconnect(); sv = null; svSeq++; const e = ui.save, a = moving() && play(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 130 }); const off = () => { if (!sv) { e.classList.remove('on'); setKids(e); } }; if (a && a.finished) a.finished.then(off, off); else off(); }
// the same window for choosing what to send: files are pressed (more than one is fine), then photo/video or document
const PK_MEDIA = /\.(jpe?g|png|webp|gif|mp4|m4v|mov|webm|3gp)$/i;
async function openPick(use) {
  if (locked) return; if (sv) closeSave(); closeSection(); closeSound(); togglePanel(null);
  sv = { pick: true, use: use || '', sel: new Map(), dir: null, list: null, places: null, recent: null, q: '', making: false, eye: null, pics: new Map() }; const me = sv; svShow(me);
  me.places = await ipcRenderer.invoke('x:fs-places'); if (sv !== me) return; svSides(); if (me.dir !== null) return; const dl = me.places.spots.find(x => x.kind === 'downloads');
  if (S.openLast) await svGo(S.openLast, true); else svGo(dl ? dl.p : '', true);
}
function svToggle(x) { const k = x.p; if (sv.sel.has(k)) sv.sel.delete(k); else { if (sv.use === 'sticker') sv.sel.clear(); sv.sel.set(k, x); } $$('.gx-svfile.pick', ui.save).forEach(e => { const on = sv.sel.has(e.dataset.p); e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); }); svFootPick(); }
function svFootPick() {
  const f = $('.gx-svmain > footer', ui.save), l = [...sv.sel.values()], how = (k, ic, t, off) => h('button', { class: 'gx-svhow', 'data-k': k, dir: DIR(), disabled: off ? 'true' : null, onclick: () => svPick(k) }, icon(ic), t), had = !!$('.gx-svhow', f);
  setKids(f, h('div', { class: 'gx-svsel' }, l.length ? l.map(x => h('button', { title: x.n, onclick: () => svToggle(x) }, icon('x'), h('span', { dir: 'auto' }, h('bdi', null, x.n)))) : h('p', { class: 'gx-note', dir: 'auto' }, tr2('اختار ملف أو أكتر، وبعدها هسألك يتبعت إزاي.', 'Choose one file or more, then how to send.'))),
    !l.length ? null : sv.use === 'sticker' ? how('sticker', 'sticker', tr2('اعمله ستيكر', 'Make a sticker')) : [how('media', 'image', tr2('صورة / فيديو', 'Photo / video'), !l.every(x => PK_MEDIA.test(x.n))), how('document', 'doc', tr2('دوكيمنت', 'Document'))]);
  if (l.length && !had) $$('.gx-svhow', f).forEach((b, i) => popIn(b, i * 2));
}
async function svPick(kind) {
  const l = [...sv.sel.keys()], dir = sv.dir; if (!l.length) return; closeSave(); if (dir) svKeep({ openLast: dir });
  if (!(await ipcRenderer.invoke('x:fs-send', l, kind))) toast(tr2('الملف مابقاش في مكانه.', 'The file is gone.'), { error: true });
}
function svShow(me) {
  ui.save.classList.add('on'); ui.save.setAttribute('aria-label', me.pick ? tr2('اختار ملفات', 'Choose files') : tr2('احفظ في…', 'Save as')); svFit(); svDraw(); play(ui.save, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); $$('.gx-svcard', ui.save).forEach((c, i) => play(c, [{ opacity: 0, transform: `translateY(${i === 1 ? 26 : 14}px) scale(.97)` }, { opacity: 1, transform: 'none' }], { duration: 380, easing: SPRING })); ui.save.focus();
  ipcRenderer.invoke('x:fs-recent').then(r => { if (sv === me) { me.recent = r || []; svSides(); } });
}
async function openSave(m) {
  if (locked || !m) return; if (matBusy) return toast(tr2('لسه بحفظ اللي قبله، ثانية.', 'Still saving the one before.'), { error: true }); if (sv) closeSave(); closeSection(); closeSound();
  const found = $$('span', m).find(s => !s.children.length && s.textContent.length < 200 && FILE_NAME.test(s.textContent.trim())), full = found ? found.textContent.trim() : '', ext = (/\.[a-z0-9]{1,6}$/i.exec(full) || [''])[0];
  const kind = matKind(m) === 'voice' ? 'voice' : full ? 'doc' : $('video, [data-testid*="video"]', m) ? 'video' : 'image', many = !!$('[data-testid*="album"]', m), chat = chatTitle();
  sv = { id: matId(m), chat, base: full.slice(0, full.length - ext.length), ext, kind, many, first: full.slice(0, full.length - ext.length), dir: null, list: null, places: null, recent: null, q: '', making: false, eye: null, pics: new Map() };
  const me = sv; svShow(me);
  const last = (S.saveLast || {})[chat] || (svPaths('saveRecents')[0] || {}).p;
  me.places = await ipcRenderer.invoke('x:fs-places'); if (sv !== me) return; svSides(); if (me.dir !== null) return;
  if (last) await svGo(last, true); else svGo('');
}
async function svGo(dir, quiet) { // '' = the first page: his usual folders and the drives
  const me = sv, n = ++svSeq; if (!me) return; me.q = ''; me.making = false;
  if (!dir) { me.dir = ''; me.list = null; svDraw(); return; }
  const l = await ipcRenderer.invoke('x:fs-list', dir); if (sv !== me || n !== svSeq) return;
  if (!l || l.error) { if (quiet) return svGo(''); return toast(l && l.error === 'closed' ? tr2('الفولدر ده مقفول من ويندوز.', 'Windows does not let us in there.') : tr2('الفولدر ده مابقاش موجود.', 'That folder is gone.'), { error: true }); }
  const deeper = me.dir === '' || (me.dir && l.p.length > me.dir.length); me.dir = l.p; me.list = l; svDraw(); const g = $('.gx-svgrid', ui.save); if (g) play(g, [{ opacity: 0, transform: `translateX(${deeper ? 18 : -18}px)` }, { opacity: 1, transform: 'none' }], { duration: 200 });
}
const svUp = () => { if (!sv || !sv.dir) return; const p = sv.dir.replace(/\\+$/, '').split('\\'); svGo(p.length < 2 ? '' : p.length === 2 ? p[0] + '\\' : p.slice(0, -1).join('\\')); };
function svStar(p) {
  const on = svFav(p), l = svPaths('saveFavs'); svKeep({ saveFavs: on ? l.filter(x => !svSame(x, p)) : [...l, p] }); const f = sv.places.favs; sv.places.favs = on ? f.filter(x => !svSame(x.p, p)) : [...f, { p, n: svName(p), up: svName(p.split('\\').slice(0, -1).join('\\')), ok: true }];
  svSides(on ? null : p); $$('[data-star]', ui.save).forEach(b => { const s = svFav(b.dataset.star); b.classList.toggle('on', s); b.title = svStarTip(s); });
}
const svStarTip = on => on ? tr2('شيله من المفضلة', 'Remove from favourites') : tr2('حطه في المفضلة', 'Add to favourites');
const svStarBtn = p => h('button', { class: 'gx-svstar' + (svFav(p) ? ' on' : ''), 'data-star': p, title: svStarTip(svFav(p)), 'aria-label': svStarTip(svFav(p)), onclick: e => { e.stopPropagation(); svStar(p); } }, icon('star'));

function svRow(x, side) {
  const here = sv.dir && svSame(sv.dir, x.p), r = h('div', { class: 'gx-svrow' + (here ? ' on' : '') + (x.ok === false ? ' gone' : ''), title: x.p, 'data-p': x.p },
    h('button', { class: 'gx-svgo', onclick: () => svGo(x.p) }, icon(side === 'fav' ? 'star' : 'folder'), h('span', null, h('b', { dir: 'auto' }, x.n), h('small', { dir: 'auto' }, x.tag === 'open' ? tr2('مفتوح دلوقتي', 'Open now') : x.up || ' '))),
    h('div', { class: 'gx-svquick' }, side === 'fav' ? h('button', { title: svStarTip(true), 'aria-label': svStarTip(true), onclick: () => svStar(x.p) }, icon('x')) : svStarBtn(x.p), x.ok === false || sv.pick ? null : h('button', { class: 'now', title: tr2('احفظ هنا على طول', 'Save here now'), 'aria-label': tr2('احفظ هنا على طول', 'Save here now'), onclick: () => svSave(x.p) }, icon('saveas'))));
  return r;
}
function svSides(fresh) {
  const a = $('[data-side="recent"] .gx-svlist', ui.save), b = $('[data-side="fav"] .gx-svlist', ui.save); if (!sv || !a || !b) return; const note = t => h('p', { class: 'gx-note', dir: 'auto' }, t);
  setKids(a, !sv.recent ? note(tr2('بجيبهم…', 'Loading…')) : sv.recent.length ? sv.recent.map(x => svRow(x, 'recent')) : note(tr2('لسه مفيش فولدرات.', 'No folders yet.')));
  setKids(b, !sv.places ? note(tr2('بجيبهم…', 'Loading…')) : sv.places.favs.length ? sv.places.favs.map(x => svRow(x, 'fav')) : note(tr2('دوس على النجمة اللي على أي فولدر، وهتلاقيه هنا دايماً.', 'Press the star on any folder and it stays here.')));
  if (fresh) { const e = $$('.gx-svrow', b).pop(); if (e) { e.scrollIntoView({ block: 'nearest' }); popIn(e); } }
}
function svDraw() {
  if (!sv) return; const keep = $$('.gx-svlist', ui.save).map(x => [x.scrollTop, x.scrollLeft]);
  const side = (k, ic, l) => h('section', { class: 'gx-svcard gx-svside', 'data-side': k }, h('h3', { dir: 'auto' }, icon(ic), h('span', null, l)), h('div', { class: 'gx-svlist' }));
  setKids(ui.save, h('div', { class: 'gx-svcols' }, side('recent', 'clock', tr2('الأخيرة', 'Recent')), h('section', { class: 'gx-svcard gx-svmain' }, svHead(), h('div', { class: 'gx-svgrid' }), svFoot()), side('fav', 'star', tr2('المفضلة', 'Favourites'))));
  svSides(); svGrid(); $$('.gx-svlist', ui.save).forEach((x, i) => { x.scrollTop = (keep[i] || [0])[0]; x.scrollLeft = (keep[i] || [0, 0])[1]; listen(x, 'wheel', e => { if (x.scrollWidth > x.clientWidth + 2 && e.deltaY && !e.shiftKey) { e.preventDefault(); x.scrollBy({ left: e.deltaY, behavior: 'smooth' }); } }, { passive: false }); }); // the mouse wheel moves a row sideways
}
// the disk sign: pointing at it opens the drives, a press on one goes there
const svGB = n => n >= 1099511627776 ? (n / 1099511627776).toFixed(1) + ' TB' : Math.round(n / 1073741824) + ' GB';
const svDrive = d => h('button', { class: 'gx-svdrive', onclick: () => svGo(d.p) }, icon('drive'), h('span', null, h('b', null, d.n + ' ', h('em', { dir: 'auto' }, d.label)), h('i', { style: { '--p': Math.round(100 - d.free / d.size * 100) + '%' } }), h('small', { dir: 'auto' }, tr2('فاضي ', 'Free '), h('bdi', null, svGB(d.free)))));
function svDisk() {
  let t = 0; const pop = h('div', { class: 'gx-svpop', role: 'menu' }), l = tr2('الهاردات', 'Drives'), show = () => { clearTimeout(t); if (box.classList.contains('on') || !sv || !sv.places) return; setKids(pop, sv.places.drives.map(svDrive)); box.classList.add('on'); play(pop, [{ opacity: 0, transform: 'translateY(-10px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: SPRING }); };
  const hide = () => { clearTimeout(t); t = setTimeout(() => box.classList.remove('on'), 220); }, box = h('div', { class: 'gx-svdisk', onmouseenter: show, onmouseleave: hide, onfocusout: e => { if (!box.contains(e.relatedTarget)) hide(); } }, h('button', { class: 'gx-svbtn', title: '', 'aria-label': l, 'aria-haspopup': 'true', onclick: show }, icon('drive')), pop); return box;
}
const svBtn = (ic, l, run, cls) => h('button', { class: 'gx-svbtn ' + (cls || ''), title: l, 'aria-label': l, onclick: run }, icon(ic));
function svHead() {
  const d = sv.dir, parts = d ? d.replace(/\\+$/, '').split('\\') : [], crumbs = parts.map((n, i) => h('button', { dir: 'auto', title: n, onclick: () => svGo(i ? parts.slice(0, i + 1).join('\\') : n + '\\') }, n)), path = h('div', { class: 'gx-svpath' }, h('button', { class: 'home', title: tr2('الجهاز كله', 'This PC'), 'aria-label': tr2('الجهاز كله', 'This PC'), onclick: () => svGo('') }, icon('home')), crumbs.flatMap(c => [h('i', null, '›'), c]));
  requestAnimationFrame(() => { path.scrollLeft = path.scrollWidth; });
  const search = h('input', { class: 'gx-input', dir: 'auto', value: sv.q, spellcheck: 'false', placeholder: tr2('دوّر هنا…', 'Search here…'), oninput: e => { sv.q = e.target.value; svGrid(); }, onkeydown: e => { if (e.key === 'Enter') { const f = svShown().dirs[0]; if (f && sv.q) svGo(f.p); } } }), sort = S.saveSort === 'name' ? 'name' : 'new';
  return h('header', null, h('div', { class: 'gx-svtop' }, svDisk(), svBtn('up', tr2('ارجع فولدر لورا', 'Up'), svUp, d ? '' : 'off'), path, d ? svStarBtn(d) : null, svBtn('x', tr2('اقفل', 'Close'), closeSave)),
    d ? h('div', { class: 'gx-svtools' }, search, h('div', { class: 'gx-seg', dir: DIR() }, [['new', tr2('الأحدث', 'Newest')], ['name', tr2('بالاسم', 'Name')]].map(([k, l]) => h('button', { class: sort === k ? 'on' : '', onclick: () => { svKeep({ saveSort: k }); svDraw(); } }, l))), sv.pick ? null : h('button', { class: 'gx-act', dir: 'auto', onclick: () => { sv.making = true; svGrid(); const i = $('.gx-svnew input', ui.save); if (i) i.focus(); } }, icon('newdir'), tr2('فولدر جديد', 'New folder'))) : null);
}
function svShown() {
  const l = sv.list || { dirs: [], files: [] }, q = sv.q.trim().toLowerCase(), by = S.saveSort === 'name' ? (a, b) => a.n.localeCompare(b.n, undefined, { numeric: true }) : (a, b) => b.t - a.t, f = a => a.filter(x => !q || x.n.toLowerCase().includes(q)).sort(by);
  return { dirs: f(l.dirs), files: f(l.files) };
}
function svGrid() {
  const g = $('.gx-svgrid', ui.save); if (!g || !sv) return; if (sv.eye) sv.eye.disconnect();
  if (sv.dir === null) return setKids(g, h('p', { class: 'gx-note', dir: 'auto' }, tr2('بفتح…', 'Opening…')));
  svHint(); if (!sv.dir) {
    const P = sv.places || { spots: [], drives: [] }, names = { desktop: tr2('سطح المكتب', 'Desktop'), downloads: tr2('التنزيلات', 'Downloads'), documents: tr2('المستندات', 'Documents'), pictures: tr2('الصور', 'Pictures'), videos: tr2('الفيديوهات', 'Videos') }, ics = { desktop: 'mini', downloads: 'saveas', documents: 'doc', pictures: 'image', videos: 'play' };
    return setKids(g, h('div', { class: 'gx-svdirs' }, P.spots.map(x => svDir(x, names[x.kind], ics[x.kind]))), h('h4', { dir: 'auto' }, tr2('الهاردات', 'Drives')), h('div', { class: 'gx-svdrives' }, P.drives.map(svDrive)));
  }
  sv.eye = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { sv && sv.eye.unobserve(x.target); svPic(x.target); } }, { root: g, rootMargin: '150px' });
  const { dirs, files } = svShown(), make = sv.making ? h('div', { class: 'gx-svdir gx-svnew' }, icon('newdir'), h('input', { class: 'gx-input', dir: 'auto', spellcheck: 'false', placeholder: tr2('اسم الفولدر', 'Folder name'), onkeydown: async e => { if (e.key !== 'Enter' || !e.target.value.trim()) return; const me = sv, r = await ipcRenderer.invoke('x:fs-make', sv.dir, e.target.value); if (sv !== me) return; if (!r || r.error) return toast(tr2('ماعرفتش أعمل الفولدر بالاسم ده هنا.', 'Could not make that folder here.'), { error: true }); svGo(r.p); } })) : null;
  setKids(g, make || dirs.length ? h('div', { class: 'gx-svdirs' }, make, dirs.map(x => svDir(x))) : null,
    files.length ? [h('h4', { dir: 'auto' }, tr2('الملفات اللي هنا', 'Files here')), h('div', { class: 'gx-svfiles' }, files.slice(0, sv.all ? 1500 : 120).map(svFile)), files.length > 120 && !sv.all ? h('button', { class: 'gx-act', dir: 'auto', onclick: () => { sv.all = true; svGrid(); } }, tr2('هات كمان', 'More')) : null] : null,
    !make && !dirs.length && !files.length ? h('p', { class: 'gx-note', dir: 'auto' }, sv.q ? tr2('مفيش حاجة بالكلمة دي.', 'Nothing matches.') : sv.pick ? tr2('الفولدر فاضي.', 'Empty folder.') : tr2('الفولدر فاضي. تقدر تحفظ هنا.', 'Empty folder. You can save here.')) : null);
  svHint();
}
const svDir = (x, label, ic) => h('div', { class: 'gx-svdir', title: x.p }, h('button', { class: 'gx-svgo', onclick: () => svGo(x.p) }, icon(ic || 'folder'), h('b', { dir: 'auto' }, label || x.n)), svStarBtn(x.p));
const svType = e => LIB_PIC.test(e) || /^(tiff?|heic|psd|ai|svg)$/.test(e) ? 'pic' : LIB_VID.test(e) || /^(mkv|avi|mxf)$/.test(e) ? 'vid' : e === 'pdf' ? 'pdf' : /^(zip|rar|7z)$/.test(e) ? 'zip' : /^(docx?|txt|rtf|srt|md)$/.test(e) ? 'doc' : /^(xlsx?|csv)$/.test(e) ? 'xls' : 'any';
function svFile(x) { const e = libExt(x.n), t = svType(e), pic = h('i', { class: 'gx-lext', 'data-e': t }, (e || '?').slice(0, 4).toUpperCase()), c = h('div', sv.pick ? { class: 'gx-svfile pick' + (sv.sel.has(x.p) ? ' on' : ''), title: x.n, 'data-p': x.p, role: 'button', tabindex: '0', 'aria-pressed': String(sv.sel.has(x.p)), onclick: () => svToggle(x), onkeydown: k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); svToggle(x); } } } : { class: 'gx-svfile', title: x.n }, pic, h('span', null, h('b', { dir: 'ltr' }, h('bdi', null, e ? x.n.slice(0, -e.length - 1) : x.n), e ? '.' + e : ''), h('small', null, libSize(x.s)))); if (/pic|vid|pdf/.test(t)) { pic.gxP = x.p + '|' + x.t; pic.gxF = x.p; sv.eye.observe(pic); } return c; }
function svPic(el) { // pictures come a few at a time, and are kept while the window is open
  const me = sv, k = el.gxP; if (!me.pics.has(k)) me.pics.set(k, libTurn(() => sv === me && el.isConnected ? ipcRenderer.invoke('x:fs-thumb', el.gxF) : Promise.resolve(null)).then(u => { if (u === null) me.pics.delete(k); return u; }));
  me.pics.get(k).then(u => { if (u && el.isConnected) { el.style.backgroundImage = `url("${u}")`; el.classList.add('got'); } }, () => {});
}
function svFoot() {
  if (sv.pick) return h('footer', { class: 'pick' });
  const no = !sv.dir || (sv.list && sv.list.no), what = { voice: tr2('رسالة صوتية', 'Voice message'), video: tr2('فيديو', 'Video'), image: tr2('صورة', 'Picture'), doc: '' }[sv.kind];
  const name = sv.many ? h('div', { class: 'gx-svmany', dir: 'auto' }, tr2('الصور كلها هتتحفظ بأساميها', 'All of them, with their own names')) : h('div', { class: 'gx-svname' }, h('input', { class: 'gx-input', dir: 'auto', spellcheck: 'false', value: sv.base, 'aria-label': tr2('اسم الملف', 'File name'), placeholder: what ? tr2(`${what}: اكتب اسم، أو سيبه باسمه`, `${what}: type a name, or leave its own`) : tr2('اسم الملف', 'File name'), oninput: e => { sv.base = e.target.value; svHint(); }, onkeydown: e => { if (e.key === 'Enter' && sv.dir) { e.preventDefault(); svSave(sv.dir); } } }), sv.ext ? h('code', null, sv.ext) : null);
  return h('footer', null, h('div', { class: 'gx-svask' }, name, h('small', { class: 'gx-svhint', dir: 'auto' })), h('button', { class: 'gx-act primary gx-svok', dir: DIR(), disabled: no ? 'true' : null, title: sv.dir || tr2('ادخل فولدر الأول', 'Open a folder first'), onclick: () => svSave(sv.dir) }, icon('saveas'), tr2('احفظ هنا', 'Save here')));
}
function svHint() {
  if (sv.pick) return void svFootPick();
  const e = $('.gx-svhint', ui.save); if (!e) return; const n = (sv.base.trim() + sv.ext).toLowerCase(), twin = sv.ext && sv.list && sv.dir && sv.list.files.some(x => x.n.toLowerCase() === n);
  e.textContent = !sv.dir ? tr2('ادخل الفولدر اللي عاوزه الأول.', 'Open the folder you want first.') : sv.list && sv.list.no ? tr2('فولدر بتاع ويندوز، مش هينفع نحفظ هنا.', 'A Windows folder: saving here is off.') : twin ? tr2('فيه ملف هنا بنفس الاسم. القديم هيفضل، والجديد هياخد رقم جنبه.', 'Same name exists: both are kept, the new one gets a number.') : tr2('هيتحفظ في: ', 'Goes to: ') + '\u2068' + svName(sv.dir) + '\u2069'; e.classList.toggle('warn', !!twin);
}

// ---- saving
async function svSave(dir) {
  const job = sv; if (!job || matBusy || !dir) return; if (sending) return toast(tr2('استنى لما الإرسال يخلص.', 'Wait until sending ends.'), { error: true });
  const root = document.documentElement, base = job.base.trim(), name = job.many || !base || base === job.first ? '' : base; closeSave();
  const m = chatTitle() === job.chat && matOf(job.id); if (!m) return toast(tr2('الرسالة مابقتش قدامي. افتحها وجرّب تاني.', 'The message is not on screen any more. Open it and try again.'), { error: true });
  matBusy = {}; root.classList.add('gx-matrun'); let ok = false, got = [];
  try { ok = await matOne(m, { dir, name }); got = matEv.done.slice(); } catch (e) { logErr('save as', e); ipcRenderer.invoke('x:mat-end'); }
  finally { matBusy = null; root.classList.remove('gx-matrun'); }
  if (got.length) {
    const t = Date.now(), old = svPaths('saveRecents').filter(x => x && x.p && !svSame(x.p, dir)), last = { ...(S.saveLast || {}) }; delete last[job.chat]; last[job.chat] = dir; const k = Object.keys(last); if (k.length > 80) delete last[k[0]]; svKeep({ saveRecents: [{ p: dir, t }, ...old].slice(0, 20), saveLast: last });
    toast(tr2(got.length > 1 ? `${nFiles(got.length)} اتحفظوا في «${svName(dir)}».` : `اتحفظ في «${svName(dir)}».`, `Saved in “${svName(dir)}”.`), { icon: 'folder', ms: 7000, action: { label: tr2('وريني', 'Show'), run: () => ipcRenderer.invoke('gx:show-item', got[0].path) } });
  }
  if (!ok) toast(matEv.why === 'closed' ? tr2('ويندوز رفض الحفظ في الفولدر ده. اختار غيره.', 'Windows refused to save there. Choose another folder.') : matEv.why === 'full' ? tr2('الهارد ده مفيهوش مكان كفاية.', 'Not enough room on that drive.') : matEv.why === 'gone' ? matGone() : tr2('الملف ماتحفظش. افتحه مرة وجرّب تاني.', 'Not saved. Open the file once and try again.'), { error: true, ms: 8000 });
}
