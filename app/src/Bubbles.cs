using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.Linq;
using System.Windows.Forms;

// a window that is only a picture: no frame, on top, never takes the focus
class Floating : Form {
  public Floating() { FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; TopMost = true; AutoScaleMode = AutoScaleMode.None; }
  protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.ExStyle |= 0x80000 | 0x80 | 0x8000000 | 0x8; return p; } }
  protected override bool ShowWithoutActivation { get { return true; } }
  protected override void WndProc(ref Message m) { if (m.Msg == 0x21) { m.Result = (IntPtr)3; return; } base.WndProc(ref m); }
  public static GraphicsPath Pill(RectangleF r, float d) { GraphicsPath p = new GraphicsPath(); p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90); p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90); p.CloseFigure(); return p; }
}

class Bubble : Floating {
  public string Name0, Said; public bool Hide0; public int Count; public bool Open;
  Image pic; Bitmap face; readonly Bubbles all; bool down, moved; Point grab, at0;
  public double X, Y, VX, VY, TX, TY, S = 0.2, VS, TS = 1; public bool Leaving; public double Age, Dim = 1;
  public Bubble(Bubbles b, string n) { all = b; Name0 = n; Cursor = Cursors.Hand; }
  public bool Held { get { return down; } }
  public int Size0 { get { return (int)(76 * all.K); } }
  public Rectangle Box { get { return new Rectangle((int)X, (int)Y, Size0, Size0); } }
  public void SetPic(string data) {
    try { int i = data == null ? -1 : data.IndexOf("base64,"); if (i < 0) return; using (MemoryStream m = new MemoryStream(Convert.FromBase64String(data.Substring(i + 7)))) using (Image x = Image.FromStream(m)) { if (pic != null) pic.Dispose(); pic = new Bitmap(x, 128, 128); } } catch { }
  }
  public void Redraw() {
    int n = Size0; float k = all.K; Bitmap b = new Bitmap(n, n, PixelFormat.Format32bppPArgb);
    using (Graphics g = Graphics.FromImage(b)) {
      g.SmoothingMode = SmoothingMode.AntiAlias; g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.TextRenderingHint = TextRenderingHint.AntiAlias;
      RectangleF c = new RectangleF(10 * k, 8 * k, 56 * k, 56 * k);
      for (int i = 5; i > 0; i--) using (Brush s = new SolidBrush(Color.FromArgb(11, 14, 50, 62))) g.FillEllipse(s, c.X - i * k, c.Y - i * k + 3 * k, c.Width + 2 * i * k, c.Height + 2 * i * k);
      using (Brush ring = new SolidBrush(Open ? Look.Clay : Look.Cream)) g.FillEllipse(ring, c);
      RectangleF f = RectangleF.Inflate(c, -3 * k, -3 * k);
      if (pic != null && !Hide0) { using (TextureBrush t = new TextureBrush(pic)) { t.TranslateTransform(f.X, f.Y); t.ScaleTransform(f.Width / 128f, f.Height / 128f); g.FillEllipse(t, f); } }
      else { using (Brush p = new SolidBrush(Look.Peach)) g.FillEllipse(p, f); using (Font o = Look.Text(24 * k, FontStyle.Bold)) using (Brush i = new SolidBrush(Look.ClayDark)) using (StringFormat m = new StringFormat()) { m.Alignment = m.LineAlignment = StringAlignment.Center; char q = Name0.FirstOrDefault(char.IsLetterOrDigit); g.DrawString(Hide0 || q == 0 ? "؟" : q.ToString(), o, i, new RectangleF(f.X, f.Y + 2 * k, f.Width, f.Height), m); } }
      if (Count > 0) {
        string s = Count > 99 ? "99" : Count.ToString(); float w = (s.Length > 1 ? 27 : 21) * k; RectangleF r = new RectangleF(c.Right - w + 5 * k, c.Y - 4 * k, w, 21 * k);
        using (GraphicsPath p = Pill(r, 20.9f * k)) using (Brush i = new SolidBrush(Look.Clay)) using (Pen e = new Pen(Look.Cream, 2 * k)) { g.FillPath(i, p); g.DrawPath(e, p); }
        using (Font o = new Font("Segoe UI", 12 * k, FontStyle.Bold, GraphicsUnit.Pixel)) using (StringFormat m = new StringFormat()) { m.Alignment = m.LineAlignment = StringAlignment.Center; g.DrawString(s, o, Brushes.White, r, m); }
      }
    }
    if (face != null) face.Dispose(); face = b; if (Program.Mock) b.Save(Path.Combine(Program.Data, "face" + all.List.IndexOf(this) + ".png")); Put();
  }
  public void Put() {
    if (face == null) return;
    byte a = (byte)Math.Max(0, Math.Min(255, (S * 300 - 45) * Dim));
    if (Math.Abs(S - 1) < 0.004) { Native.Paint(Handle, face, (int)X, (int)Y, a); return; }
    int n = Size0; using (Bitmap b = new Bitmap(n, n, PixelFormat.Format32bppPArgb)) { using (Graphics g = Graphics.FromImage(b)) { g.InterpolationMode = InterpolationMode.HighQualityBilinear; float w = (float)(n * S); g.DrawImage(face, (n - w) / 2, (n - w) / 2, w, w); } Native.Paint(Handle, b, (int)X, (int)Y, a); }
  }
  static void Spring(ref double x, ref double v, double t, double dt) { v += ((t - x) * 260 - v * 24) * dt; x += v * dt; }
  public bool Step(double dt) {
    if (!(down && moved)) { Spring(ref X, ref VX, TX, dt); Spring(ref Y, ref VY, TY, dt); }
    Spring(ref S, ref VS, TS, dt); Put();
    return Math.Abs(TX - X) + Math.Abs(TY - Y) + Math.Abs(VX) * 0.02 + Math.Abs(VY) * 0.02 > 0.6 || Math.Abs(TS - S) + Math.Abs(VS) * 0.05 > 0.006;
  }
  protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left && !Leaving) Grab(Cursor.Position); }
  protected override void OnMouseMove(MouseEventArgs e) {
    if (down) Drag(Cursor.Position);
  }
  public void Grab(Point p) { down = true; moved = false; grab = p; at0 = new Point((int)X, (int)Y); TS = 0.9; all.Run(); }
  public void Drag(Point p) {
    if (!moved && Math.Abs(p.X - grab.X) + Math.Abs(p.Y - grab.Y) < 6) return;
    if (!moved) all.BinShow(this); moved = true; X = at0.X + p.X - grab.X; Y = at0.Y + p.Y - grab.Y; all.BinNear(this); Put();
  }
  protected override void OnMouseUp(MouseEventArgs e) {
    if (e.Button == MouseButtons.Right) { all.Menu(this); return; }
    if (down) LetGo();
  }
  public void LetGo() {
    down = false; TS = 1; if (moved) { if (all.BinTake(this)) return; all.Dropped(this); } else all.Click(this); all.Run();
  }
  public void Poke() { Message m = Message.Create(Handle, 0x2A3, IntPtr.Zero, IntPtr.Zero); WndProc(ref m); } // checks only: "the mouse left", as Windows says it
  protected override void OnMouseEnter(EventArgs e) { if (Leaving) return; Age = 0; Dim = 1; TS = 1.07; all.Run(); all.Card(this, false); }
  protected override void OnMouseLeave(EventArgs e) { if (Leaving) return; TS = 1; all.Run(); all.CardOff(this); }
}

class Bubbles {
  readonly Shell sh; public readonly List<Bubble> List = new List<Bubble>(); public float K = 1;
  readonly Timer t = new Timer(); DateTime last; readonly Floating card = new Floating(); readonly Timer cardT = new Timer(); Bubble cardOf;
  public Bubbles(Shell s) { sh = s; t.Interval = 10; t.Tick += (a, b) => Tick(); older.Tick += (a, b) => Older(); cardT.Tick += (a, b) => { cardT.Stop(); card.Hide(); cardOf = null; }; }
  // a circle nobody touched for long gets paler, then leaves. Only time he is at the PC counts, so what came while he was away waits for him.
  readonly Timer older = new Timer { Interval = Program.Mock ? 500 : 10000 }; DateTime oldAt;
  void Older() {
    double gone = (DateTime.UtcNow - oldAt).TotalSeconds, life = sh.Num("bubbleLife") * 60; oldAt = DateTime.UtcNow; if (List.Count == 0) { older.Stop(); return; }
    if (gone > 60 || (!Program.Mock && Native.IdleSeconds() > 120)) return; // the PC slept, or he is not here
    foreach (Bubble b in List.ToArray()) {
      if (b.Leaving) continue; if (b.Open || life <= 0) { b.Age = 0; if (b.Dim != 1) { b.Dim = 1; b.Put(); } continue; }
      b.Age += gone; double q = b.Age / life, dim = q < 0.6 ? 1 : 1 - 0.55 * Math.Min(1, (q - 0.6) / 0.4);
      if (q >= 1 && !b.Held) { if (Program.Mock) Program.Log("circle left by itself after " + (int)b.Age + " s"); Drop(b); } else if (Math.Abs(dim - b.Dim) > 0.01) { b.Dim = dim; b.Put(); }
    }
  }
  public Bubble Find(string n) { return List.FirstOrDefault(b => b.Name0 == n && !b.Leaving); }
  // the side and height he dragged them to
  bool Right { get { return !"left".Equals(sh.Get("bubbleSide")); } }
  Rectangle Area() { return Screen.PrimaryScreen.WorkingArea; }
  public void Say(string name, string text, int count, string pic, bool hide, bool card) {
    Bubble b = Find(name); bool fresh = b == null; Rectangle a = Area();
    if (fresh) {
      while (List.Count(z => !z.Leaving) >= 6) { Bubble old = List.FirstOrDefault(z => !z.Leaving && !z.Open); if (old == null) break; Drop(old); }
      b = new Bubble(this, name); IntPtr h = b.Handle; K = Native.GetDpiForWindow(sh.Main.Handle) / 96f; List.Add(b);
    }
    b.Age = 0; b.Dim = 1; if (!older.Enabled) { oldAt = DateTime.UtcNow; older.Start(); }
    b.Said = text; b.Count = count; b.Hide0 = hide; b.SetPic(pic); Layout0();
    if (fresh) { b.X = Right ? a.Right + 10 : a.X - b.Size0 - 10; b.Y = b.TY; b.Redraw(); Native.ShowWindow(b.Handle, 4); b.Visible = true; } else { b.VS = 4; b.Redraw(); }
    if (card) Card(b, true); Run();
  }
  public void Read(string name) { Bubble b = Find(name); if (b != null && b.Count > 0) { b.Count = 0; b.Redraw(); if (cardOf == b) { card.Hide(); cardOf = null; } } }
  public void Drop(Bubble b) { if (b.Open) sh.PopClose(); b.Leaving = true; b.TS = 0; if (cardOf == b) { card.Hide(); cardOf = null; } Layout0(); Run(); }
  public void DropAll() { foreach (Bubble b in List.ToArray()) if (!b.Leaving) Drop(b); }
  public void Layout0() {
    Rectangle a = Area(); double top; if (!double.TryParse(Convert.ToString(sh.Get("bubbleTop"), System.Globalization.CultureInfo.InvariantCulture), System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out top)) top = 0.3;
    int n = List.Count(z => !z.Leaving), i = 0, step = (int)(72 * K), size = (int)(76 * K); double y = a.Y + Math.Max(0, Math.Min(a.Height - n * step - 8, top * a.Height));
    foreach (Bubble b in List) { if (b.Leaving) continue; b.TX = Right ? a.Right - size + 2 * K : a.X - 2 * K; b.TY = y + step * i++; }
  }
  public void Dropped(Bubble b) {
    Rectangle a = Area(); int i = List.Where(z => !z.Leaving).ToList().IndexOf(b);
    sh.Set("bubbleSide", b.X + b.Size0 / 2 < a.X + a.Width / 2 ? "left" : "right"); sh.Set("bubbleTop", Math.Max(0, (b.Y - a.Y - i * 72 * K) / a.Height));
    if (b.Open || List.Any(z => z.Open)) sh.PopClose(); Layout0();
  }
  public void Click(Bubble b) { card.Hide(); cardOf = null; if (b.Open) sh.PopClose(); else sh.PopOpen(b); }
  public void Menu(Bubble b) {
    ContextMenuStrip m = new ContextMenuStrip(); m.RightToLeft = Program.Arabic ? RightToLeft.Yes : RightToLeft.No;
    m.Items.Add(Program.T("شيل الفقاعة دي", "Remove this bubble"), null, (x, y) => Drop(b)); m.Items.Add(Program.T("شيل كل الفقاعات", "Remove all bubbles"), null, (x, y) => DropAll()); m.Items.Add(Program.T("افتح الشباك الكبير", "Open the big window"), null, (x, y) => sh.ShowMain());
    m.Show(Cursor.Position);
  }
  // ---- the bin: comes up while a circle is dragged; let go over it and the circle is gone
  readonly Floating bin = new Floating(); double binS, binV, binT; bool binHot; Rectangle binBox; Rectangle BinBox() { return binBox; }
  // right beside the circle he holds, on the side that has room: a circle on the right gets it on its left, a circle on the left gets it on its right
  void BinPlace(Bubble b) {
    Rectangle a = Area(); int w = (int)(230 * K), h = (int)(180 * K); double cx = b.X + b.Size0 / 2.0, cy = b.Y + 36 * K, x = cx + (cx > a.X + a.Width / 2.0 ? -135 : 135) * K;
    binBox = new Rectangle((int)Math.Max(a.X, Math.Min(a.Right - w, x - w / 2.0)), (int)Math.Max(a.Y, Math.Min(a.Bottom - h, cy - 74 * K)), w, h);
  }
  PointF BinAt() { Rectangle r = BinBox(); return new PointF(r.X + r.Width / 2f, r.Y + 74 * K); }
  public void BinShow(Bubble b) { BinPlace(b); card.Hide(); cardOf = null; binHot = false; binS = 0.3; binV = 0; binT = 1; BinDraw(); Native.ShowWindow(bin.Handle, 8); bin.Visible = true; Native.SetWindowPos(b.Handle, (IntPtr)(-1), 0, 0, 0, 0, 0x13); Run(); }
  public void BinNear(Bubble b) {
    PointF c = BinAt(); double dx = b.X + b.Size0 / 2 - c.X, dy = b.Y + 36 * K - c.Y; bool hot = Math.Sqrt(dx * dx + dy * dy) < 62 * K;
    if (hot) { b.X = c.X - b.Size0 / 2; b.Y = c.Y - 36 * K; } // it pulls the circle in
    if (hot != binHot) { binHot = hot; binT = hot ? 1.18 : 1; b.TS = hot ? 0.78 : 0.9; Run(); }
  }
  public bool BinTake(Bubble b) { bool take = binHot; binHot = false; binT = 0; if (take) { b.TX = b.X; b.TY = b.Y; b.VX = b.VY = 0; Drop(b); } Run(); return take; }
  void BinDraw() {
    Rectangle r = BinBox(); float k = K, s = (float)Math.Max(0, binS); byte al = (byte)Math.Max(0, Math.Min(255, binS * 280 - 25));
    using (Bitmap m = new Bitmap(r.Width, r.Height, PixelFormat.Format32bppPArgb)) {
      using (Graphics g = Graphics.FromImage(m)) using (Font f = Look.Text(15 * k, FontStyle.Bold)) using (StringFormat c = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center }) {
        g.SmoothingMode = SmoothingMode.AntiAlias; g.TextRenderingHint = TextRenderingHint.AntiAlias; float cx = r.Width / 2f, cy = 74 * k, q = 38 * k * s;
        for (int i = 6; i > 0; i--) using (Brush b = new SolidBrush(Color.FromArgb(14, 4, 14, 20))) g.FillEllipse(b, cx - q - i * k, cy - q - i * k + 3 * k, 2 * (q + i * k), 2 * (q + i * k));
        using (Brush b = new SolidBrush(binHot ? Color.FromArgb(0xd9, 0x48, 0x3b) : Look.Deep)) g.FillEllipse(b, cx - q, cy - q, 2 * q, 2 * q);
        using (Pen p = new Pen(binHot ? Color.White : Look.Wire, 2 * k)) g.DrawEllipse(p, cx - q, cy - q, 2 * q, 2 * q);
        if (!binHot) using (Pen p = new Pen(Look.Cream, 3.4f * k) { StartCap = LineCap.Round, EndCap = LineCap.Round }) { float z = 11 * k * s; g.DrawLine(p, cx - z, cy - z, cx + z, cy + z); g.DrawLine(p, cx + z, cy - z, cx - z, cy + z); }
        RectangleF tag = new RectangleF(14 * k, 134 * k, r.Width - 28 * k, 32 * k);
        using (GraphicsPath p = Floating.Pill(tag, 31 * k)) using (Brush b = new SolidBrush(Look.Deep)) g.FillPath(b, p);
        using (Brush b = new SolidBrush(Look.Cream)) g.DrawString(binHot ? Program.T("سيبها وهتتمسح", "Let go to remove it") : Program.T("اسحبها هنا عشان تتمسح", "Drag it here to remove it"), f, b, tag, c);
      }
      Native.Paint(bin.Handle, m, r.X, r.Y, al);
    }
  }
  bool BinStep(double dt) {
    if (!bin.Visible) return false; binV += ((binT - binS) * 320 - binV * 25) * dt; binS += binV * dt; BinDraw();
    if (binT == 0 && binS < 0.1) { bin.Hide(); return false; } return Math.Abs(binT - binS) + Math.Abs(binV) * 0.05 > 0.004;
  }
  public void Run() { if (!t.Enabled) { last = DateTime.UtcNow; t.Start(); } }
  void Tick() {
    double dt = Math.Min(0.03, (DateTime.UtcNow - last).TotalSeconds); last = DateTime.UtcNow; bool busy = false;
    foreach (Bubble b in List.ToArray()) { for (int i = 0; i < 2; i++) busy |= b.Step(dt / 2); if (b.Leaving && b.S < 0.12) { List.Remove(b); b.Dispose(); } }
    busy |= BinStep(dt / 2) | BinStep(dt / 2);
    if (!busy) t.Stop();
  }
  // what they wrote, beside the circle
  public void Card(Bubble b, bool timed) {
    if (b.Open || string.IsNullOrEmpty(b.Said)) return; if (!timed && b.Count == 0) return;
    float k = K; string name = b.Hide0 ? Program.T("رسالة جديدة", "New message") : b.Name0, said = b.Hide0 ? "" : b.Said; int w = (int)(270 * k), h = (int)(78 * k);
    using (Bitmap m = new Bitmap(w, h, PixelFormat.Format32bppPArgb)) {
      using (Graphics g = Graphics.FromImage(m)) using (Font f = Look.Text(14.5f * k, FontStyle.Bold)) using (Font o = Look.Text(13 * k, FontStyle.Regular)) using (Brush ink = new SolidBrush(Look.Ink)) using (Brush cl = new SolidBrush(Look.ClayDark)) using (Brush cr = new SolidBrush(Look.Cream)) using (Pen e = new Pen(Look.Wire, 1.6f * k)) {
        g.SmoothingMode = SmoothingMode.AntiAlias; g.TextRenderingHint = TextRenderingHint.AntiAlias;
        RectangleF r = new RectangleF(5 * k, 3 * k, w - 10 * k, h - 12 * k);
        for (int i = 4; i > 0; i--) using (Brush s = new SolidBrush(Color.FromArgb(9, 14, 50, 62))) using (GraphicsPath p = Floating.Pill(RectangleF.Inflate(new RectangleF(r.X, r.Y + 3 * k, r.Width, r.Height), i * k, i * k), 34 * k)) g.FillPath(s, p);
        using (GraphicsPath p = Floating.Pill(r, 30 * k)) { g.FillPath(cr, p); g.DrawPath(e, p); }
        bool rtl = (said + name).Any(c => c >= 0x590 && c <= 0x8FF);
        using (StringFormat s = new StringFormat(StringFormatFlags.NoWrap | (rtl ? StringFormatFlags.DirectionRightToLeft : 0))) { s.Trimming = StringTrimming.EllipsisCharacter; g.DrawString(name, f, cl, new RectangleF(r.X + 14 * k, r.Y + 5 * k, r.Width - 28 * k, 27 * k), s); g.DrawString(said, o, ink, new RectangleF(r.X + 14 * k, r.Y + 32 * k, r.Width - 28 * k, 25 * k), s); }
      }
      if (Program.Mock) m.Save(Path.Combine(Program.Data, "card.png"));
      Rectangle a = Area(); bool right = b.TX > a.X + a.Width / 2; IntPtr hh = card.Handle;
      Native.Paint(hh, m, (int)(right ? b.TX - w : b.TX + b.Size0), (int)(b.TY + 2 * k), 255);
    }
    Native.ShowWindow(card.Handle, 8); card.Visible = true; cardOf = b; cardT.Stop(); if (timed) { cardT.Interval = 5000; cardT.Start(); }
  }
  public void CardOff(Bubble b) { if (cardOf == b) { cardT.Stop(); cardT.Interval = 300; cardT.Start(); } }
}
