using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;

// The very first picture: the program draws the fisherman itself, with the same drawings and in the same place as the page does, so the window is never empty while the browser part starts.
class First : IDisposable {
  readonly Form win; readonly Func<float> scale; readonly Timer t = new Timer { Interval = 40 }; readonly DateTime at = DateTime.UtcNow;
  readonly Color a, b, f; readonly Bitmap man, dock, bob; readonly Bitmap[] bands;
  Size made; float pt, madeAt; // pt = one point of the drawing, in screen points (3.75 on a 125% screen)
  Bitmap bg, fade; Bitmap[] strips; // ready-made pieces for one window size
  static readonly double[] Turn = { 7, 5.2, 8.5, 6 };
  First(Form w, Func<float> s, string[] c) {
    win = w; scale = s; a = Col(c[0]); b = Col(c[1]); f = Col(c[2]);
    string line = File.ReadLines(Path.Combine(Program.Home, "web", "fisher.js"), Encoding.UTF8).First(x => x.StartsWith("const FISH = "));
    Dictionary<string, object> d = new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Deserialize<Dictionary<string, object>>(line.Substring(13).Trim().TrimEnd(';'));
    man = Pic(d["man"]); dock = Pic(d["dock"]); bob = Pic(d["bob"]); bands = ((IEnumerable)d["bands"]).Cast<object>().Select(Pic).ToArray();
    t.Tick += (x, y) => { if (win.Visible && win.WindowState != FormWindowState.Minimized) win.Invalidate(new Rectangle(0, SeaTop, win.ClientSize.Width, P(44))); }; t.Start();
  }
  public static First Make(Form w, Func<float> s, string[] c) { try { return new First(w, s, c); } catch (Exception e) { Program.Log("first picture " + e.Message); return null; } }
  static Color Col(string s) { int[] n = s.StartsWith("rgb") ? s.Substring(s.IndexOf('(') + 1).TrimEnd(')', ' ').Split(new[] { ',', ' ' }, StringSplitOptions.RemoveEmptyEntries).Take(3).Select(int.Parse).ToArray() : null; return n != null ? Color.FromArgb(n[0], n[1], n[2]) : ColorTranslator.FromHtml(s.Trim()); }
  static Bitmap Pic(object o) { string s = Convert.ToString(o); using (MemoryStream m = new MemoryStream(Convert.FromBase64String(s.Substring(s.IndexOf(',') + 1)))) using (Image i = Image.FromStream(m)) return new Bitmap(i); }
  int P(double n) { return (int)Math.Round(n * pt); }
  int PageTop { get { return win.WindowState == FormWindowState.Maximized ? 0 : (int)(4 * Native.GetDpiForWindow(win.Handle) / 96f); } }
  int Mid { get { return PageTop + (int)Math.Round((made.Height - PageTop) * .44); } }
  int SeaTop { get { return Mid + P(30); } }
  static Graphics Sharp(Bitmap m) { Graphics g = Graphics.FromImage(m); Sharp(g); return g; }
  static void Sharp(Graphics g) { g.InterpolationMode = InterpolationMode.NearestNeighbor; g.PixelOffsetMode = PixelOffsetMode.Half; }
  void Build(Size s) {
    Clean(); made = s; float z = madeAt = scale(); int h = s.Height - PageTop; pt = (float)(z * Math.Max(2, Math.Min(5, Math.Floor(Math.Min(h / z / 205, s.Width / z / 150)))));
    bg = new Bitmap(s.Width, s.Height, PixelFormat.Format32bppPArgb);
    using (Graphics g = Graphics.FromImage(bg)) {
      g.Clear(b); float cx = s.Width / 2f, cy = PageTop + h * .46f, r = (float)Math.Sqrt(cx * cx + Math.Pow(Math.Max(cy - PageTop, s.Height - cy), 2)) * .62f; Color mid = Color.FromArgb((a.R + b.R * 4) / 5, (a.G + b.G * 4) / 5, (a.B + b.B * 4) / 5);
      using (GraphicsPath p = new GraphicsPath()) { p.AddEllipse(cx - r, cy - r, r * 2, r * 2); using (PathGradientBrush q = new PathGradientBrush(p) { CenterPoint = new PointF(cx, cy), CenterColor = mid, SurroundColors = new[] { b } }) g.FillPath(q, p); }
    }
    strips = bands.Select((x, i) => { Bitmap m = new Bitmap(s.Width + P(144), P(i == 3 ? 30 : 22), PixelFormat.Format32bppPArgb); using (Graphics g = Sharp(m)) for (int l = 0; P(l) < m.Width; l += 48) g.DrawImage(x, new Rectangle(P(l), 0, P(l + 48) - P(l), m.Height)); return m; }).ToArray();
    // the sea goes under slowly: the background laid over it, stronger row by row
    int H = P(44); fade = new Bitmap(s.Width, H, PixelFormat.Format32bppPArgb);
    using (Graphics g = Graphics.FromImage(fade)) for (int y = (int)(H * .45); y < H; y++) using (ImageAttributes q = new ImageAttributes()) { q.SetColorMatrix(new ColorMatrix { Matrix33 = (float)((y - H * .45) / (H * .55)) }); g.DrawImage(bg, new Rectangle(0, y, s.Width, 1), 0, SeaTop + y, s.Width, 1, GraphicsUnit.Pixel, q); }
  }
  public void Draw(Graphics to, Rectangle clip) {
    Size s = win.ClientSize; if (s.Width < 50 || s.Height < 50) return; if (s != made || scale() != madeAt || bg == null) Build(s);
    clip.Intersect(new Rectangle(Point.Empty, s)); if (clip.Width < 1 || clip.Height < 1) return; int x = (int)Math.Round(s.Width / 2f - 58 * pt), y = Mid - P(50), L = x + P(94), T = y + P(7); double sec = (DateTime.UtcNow - at).TotalSeconds;
    using (Bitmap m = new Bitmap(clip.Width, clip.Height, PixelFormat.Format32bppPArgb)) {
      using (Graphics g = Sharp(m)) {
        g.TranslateTransform(-clip.X, -clip.Y); g.DrawImageUnscaled(bg, 0, 0);
        g.SetClip(new Rectangle(L, y + P(26), P(13), P(80))); using (Brush q = new SolidBrush(Color.FromArgb(178, f))) g.FillRectangle(q, L + P(6), T, P(1), P(70)); g.DrawImage(bob, new Rectangle(L + P(3), T + P(69), P(7), P(9))); g.ResetClip();
        g.SetClip(new Rectangle(0, SeaTop, s.Width, P(44))); double tile = 48 * pt, c0 = (s.Width / 2.0 - tile / 2) % tile - tile; // one tile stands in the middle, like in the page
        for (int i = 0; i < 4; i++) { double go = tile * (sec / Turn[i] % 1); g.DrawImageUnscaled(strips[i], (int)Math.Round(i % 2 == 0 ? c0 - go : c0 - tile + go), SeaTop + P(i * 8)); }
        g.DrawImageUnscaled(fade, 0, SeaTop); g.ResetClip();
        g.DrawImage(dock, new Rectangle(x, y, P(112), P(96))); g.DrawImage(man, new Rectangle(x, y, P(112), P(96)), new Rectangle(0, 0, 112, 96), GraphicsUnit.Pixel);
      }
      to.CompositingMode = CompositingMode.SourceCopy; to.DrawImageUnscaled(m, clip.Location); to.CompositingMode = CompositingMode.SourceOver;
    }
  }
  void Clean() { foreach (Bitmap m in new[] { bg, fade }.Concat(strips ?? new Bitmap[0])) if (m != null) m.Dispose(); bg = fade = null; strips = null; }
  public void Dispose() { t.Stop(); t.Dispose(); Clean(); man.Dispose(); dock.Dispose(); bob.Dispose(); foreach (Bitmap m in bands) m.Dispose(); }
}
