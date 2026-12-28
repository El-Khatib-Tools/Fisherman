// Voice messages: the wave in our own colours, without WhatsApp's dot. The part already played is coloured, and one that was listened to carries a mark on its corner.
// WhatsApp draws the wave on a canvas: small bars and dots first, then one big dot where the playing is. The bars are noted, and drawn again in our colours in place of the big dot.

const VOICE = '[data-testid="ptt-message-waveform"]', waves = new WeakMap();
{
  const P = CanvasRenderingContext2D.prototype, { arc, moveTo, lineTo, clearRect } = P;
  const mine = c => c.canvas instanceof HTMLCanvasElement && c.canvas.height <= 80 && c.canvas.closest && c.canvas.closest(VOICE);
  P.clearRect = function (...a) { if (mine(this)) waves.set(this.canvas, { bars: [], at: 0, x: 0, y: 0 }); return clearRect.apply(this, a); };
  P.moveTo = function (...a) { const w = waves.get(this.canvas); if (w && !w.busy) { w.x = a[0]; w.y = a[1]; } return moveTo.apply(this, a); };
  P.lineTo = function (...a) { const w = waves.get(this.canvas); if (w && !w.busy && a[0] === w.x) w.bars.push([w.x, Math.abs(a[1] - w.y)]); return lineTo.apply(this, a); };
  P.arc = function (...a) {
    const w = waves.get(this.canvas); if (!w || w.busy) return arc.apply(this, a);
    if (a[2] < 4) { w.bars.push([a[0], 0]); return arc.apply(this, a); }
    w.at = a[0]; try { wavePaint(this.canvas); } catch (e) { logErr('wave', e); } this.beginPath(); // nothing is left for WhatsApp to fill: no dot
  };
}
const waveInk = s => { const c = getComputedStyle(s); return [c.color, c.textDecorationColor]; };
function wavePaint(cv) {
  const w = waves.get(cv), s = cv.closest(VOICE); if (!w || !w.bars.length || !s) return;
  const g = cv.getContext('2d'), [rest, done] = waveInk(s), first = w.bars[0][0], begun = w.at > first + .5, heard = !!s.closest('[data-gxheard]'), mid = cv.height / 2;
  w.busy = true; w.ink = rest + done + heard; g.save();
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.fillStyle = 'transparent'; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'source-over';
  for (const [x, tall] of w.bars) { const hh = Math.max(2.6, tall + 2.6); g.fillStyle = (begun ? x <= w.at : heard) ? done : rest; g.beginPath(); g.roundRect(x - 1.3, mid - hh / 2, 2.6, hh, 1.3); g.fill(); }
  g.restore(); w.busy = false;
}
// who was listened to comes from WhatsApp itself: for his messages the other person played it, for theirs he did
const voiceOf = new WeakMap();
function voiceScan() {
  const all = $$('#main ' + VOICE); if (!all.length) return; let models = null;
  for (const s of all) {
    const row = s.closest('[data-id]'), box = s.closest('[data-testid="msg-container"]'); if (!row || !box) continue; const id = row.getAttribute('data-id'); let v = voiceOf.get(s);
    if (!v || v.id !== id || !v.m) { if (!models) { try { models = wa('WAWebCollections').Msg.getModelsArray().filter(m => m.type === 'ptt'); } catch { models = []; } } v = { id, m: models.find(m => m.id && m.id.id && id.includes(m.id.id)) }; voiceOf.set(s, v); }
    const heard = !!v.m && v.m.ack >= 4; if (heard !== box.hasAttribute('data-gxheard')) box.toggleAttribute('data-gxheard', heard);
    const cv = $('canvas', s), w = cv && waves.get(cv); if (w && w.ink !== waveInk(s).join('') + heard) wavePaint(cv);
  }
}
