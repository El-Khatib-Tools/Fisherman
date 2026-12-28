using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Windows.Forms;

static class Look {
  public static readonly Color Ink = Color.FromArgb(0x1F, 0x3A, 0x44), Clay = Color.FromArgb(0x1F, 0x8F, 0xA0), ClayDark = Color.FromArgb(0x14, 0x60, 0x6D),
    Peach = Color.FromArgb(0xD9, 0xEF, 0xF1), Cream = Color.FromArgb(0xF6, 0xFB, 0xFA), Wire = Color.FromArgb(0x86, 0xC3, 0xCB), Deep = Color.FromArgb(235, 0x0E, 0x22, 0x2C);
  // nicer Arabic letters where they are installed, Windows' own everywhere else
  static readonly System.Collections.Generic.Dictionary<string, string> have = new System.Collections.Generic.Dictionary<string, string>();
  static string Face(string n) { string f; if (!have.TryGetValue(n, out f)) { try { using (FontFamily x = new FontFamily(n)) f = n; } catch { f = "Segoe UI"; } have[n] = f; } return f; }
  public static Font Text(float px, FontStyle st) { return new Font(Face(st == FontStyle.Bold ? "Cairo" : "Dubai"), px, st, GraphicsUnit.Pixel); }
}

// the big window: glass behind, no title bar (the page draws the bar and the buttons)
class MainWin : Form {
  readonly Shell sh; public First First; public bool Away; // Away = the chat is inside a bubble now
  public MainWin(Shell s) {
    sh = s; Text = Program.Name; ControlBox = false; BackColor = Color.Black; AutoScaleMode = AutoScaleMode.None;
    SetStyle(ControlStyles.ResizeRedraw | ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint, true);
    MinimumSize = new Size(380, 480); StartPosition = FormStartPosition.Manual;
  }
  protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.Style |= 0x20000 | 0x10000 | 0x40000 | 0xC00000; return p; } }
  protected override bool ShowWithoutActivation { get { return Program.Mock; } }
  float Dpi { get { return IsHandleCreated ? Native.GetDpiForWindow(Handle) / 96f : 1; } }
  public Rectangle PageRect() { int t = WindowState == FormWindowState.Maximized ? 0 : (int)(4 * Dpi); Size c = ClientSize; return new Rectangle(0, t, c.Width, Math.Max(0, c.Height - t)); }
  protected override void WndProc(ref Message m) {
    if (m.Msg == 0x83 && m.WParam != IntPtr.Zero) { // no title bar, normal borders on the other sides
      Native.RECT before = (Native.RECT)System.Runtime.InteropServices.Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
      base.WndProc(ref m);
      Native.RECT r = (Native.RECT)System.Runtime.InteropServices.Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
      r.T = before.T;
      if (Native.IsZoomed(Handle)) { uint d = Native.GetDpiForWindow(Handle); r.T += Native.GetSystemMetricsForDpi(33, d) + Native.GetSystemMetricsForDpi(92, d); }
      System.Runtime.InteropServices.Marshal.StructureToPtr(r, m.LParam, false); return;
    }
    if (m.Msg == 0x86) m.WParam = (IntPtr)1; // stay "active" for Windows, so the glass does not turn solid behind other windows
    base.WndProc(ref m);
    if (m.Msg == 0x84 && (int)m.Result == 1 && WindowState != FormWindowState.Maximized) { int y = PointToClient(new Point(unchecked((short)(long)m.LParam), unchecked((short)((long)m.LParam >> 16)))).Y; if (y < 6 * Dpi) m.Result = (IntPtr)12; }
    if (m.Msg == 0x312) sh.Toggle();
    if (m.Msg == 0x2E0) { Native.RECT r = (Native.RECT)System.Runtime.InteropServices.Marshal.PtrToStructure(m.LParam, typeof(Native.RECT)); SetBounds(r.L, r.T, r.R - r.L, r.B - r.T); }
  }
  protected override void OnPaintBackground(PaintEventArgs e) { }
  protected override void OnPaint(PaintEventArgs e) {
    if (!Away && First != null) { First.Draw(e.Graphics, e.ClipRectangle); return; }
    if (!Away) { e.Graphics.Clear(sh.Glass ? Color.Black : sh.Solid()); return; }
    e.Graphics.Clear(sh.Glass ? Color.Black : sh.Solid()); e.Graphics.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
    using (Font f = Look.Text(20 * Dpi, FontStyle.Bold)) using (Font g = Look.Text(15 * Dpi, FontStyle.Regular)) using (Brush b = new SolidBrush(Look.Cream)) using (Brush c = new SolidBrush(Look.Wire))
    using (StringFormat s = new StringFormat(Program.Arabic ? StringFormatFlags.DirectionRightToLeft : 0)) {
      s.Alignment = StringAlignment.Center; float y = ClientSize.Height / 2f - 40 * Dpi;
      e.Graphics.DrawString(Program.T("الشات مفتوح في الفقاعة", "The chat is open in the bubble"), f, b, new RectangleF(0, y, ClientSize.Width, 40 * Dpi), s);
      e.Graphics.DrawString(Program.T("دوس هنا عشان ترجّعه", "Press here to bring it back"), g, c, new RectangleF(0, y + 42 * Dpi, ClientSize.Width, 30 * Dpi), s);
    }
  }
  protected override void OnMouseClick(MouseEventArgs e) { if (Away) sh.PopBig(); base.OnMouseClick(e); }
  protected override void OnResize(EventArgs e) { base.OnResize(e); sh.Resized(); }
  protected override void OnMove(EventArgs e) { base.OnMove(e); sh.Moved(); }
  protected override void OnActivated(EventArgs e) { base.OnActivated(e); sh.Focused(); }
  protected override void OnFormClosing(FormClosingEventArgs e) {
    if ((e.CloseReason == CloseReason.UserClosing || e.CloseReason == CloseReason.TaskManagerClosing) && !sh.Quitting) { e.Cancel = true; if (sh.Bool("closeToTray")) sh.HideMain(); else sh.Quit(); }
    base.OnFormClosing(e);
  }
}

// the chat that grows out of a bubble: glass, like the big window
class PopWin : Form {
  readonly Shell sh; readonly Timer t = new Timer(); DateTime t0; bool opening; Action after; Point from; public bool IsOpen;
  public Rectangle Full; // where it stands when it is all open; the page always has this size
  public Point Off { get { return new Point(Left - Full.X, Top - Full.Y); } }
  public PopWin(Shell s) {
    sh = s; Text = Program.Name; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true; BackColor = Color.Black; StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None;
    SetStyle(ControlStyles.ResizeRedraw | ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint, true);
    t.Interval = 10; t.Tick += (a, b) => Step(); CreateHandle(); Native.Round(Handle, Color.FromArgb(0x8a, 0x5a, 0x47)); Native.Still(Handle);
  }
  // Windows gives glass only to a window with a frame, so it has one and hides it
  protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.Style |= 0xC00000 | 0x40000; p.ExStyle |= 0x80; return p; } }
  protected override bool ShowWithoutActivation { get { return Program.Mock; } }
  protected override void WndProc(ref Message m) {
    if (m.Msg == 0x83 && m.WParam != IntPtr.Zero) { m.Result = IntPtr.Zero; return; }
    if (m.Msg == 0x86) { m.WParam = (IntPtr)1; m.LParam = (IntPtr)(-1); }
    base.WndProc(ref m);
    if (m.Msg == 0x24) { System.Runtime.InteropServices.Marshal.WriteInt32(m.LParam, 24, 1); System.Runtime.InteropServices.Marshal.WriteInt32(m.LParam, 28, 1); }
    if (m.Msg == 0x84 && (int)m.Result > 9 && (int)m.Result < 18) m.Result = (IntPtr)1; // no stretching by the edges
  }
  // bubble = where the circle is on the screen
  public void Place(Rectangle bubble) {
    Rectangle a = Screen.FromRectangle(bubble).WorkingArea; float k = bubble.Width / 76f;
    int w = Math.Min((int)(410 * k), a.Width - 120), h = Math.Min((int)(640 * k), a.Height - 40), gap = (int)(4 * k);
    bool left = bubble.X + bubble.Width / 2 > a.X + a.Width / 2;
    int x = left ? bubble.X - w - gap : bubble.Right + gap, y = Math.Max(a.Y + 16, Math.Min(bubble.Y - (int)(20 * k), a.Bottom - h - 16));
    Full = new Rectangle(x, y, w, h); from = new Point(left ? w : 0, bubble.Y + bubble.Height / 2 - y);
  }
  public void Open() { IsOpen = true; Go(true, null); }
  public void Shut(Action done) { IsOpen = false; Go(false, done); }
  void Go(bool open, Action done) { opening = open; after = done; t0 = DateTime.UtcNow; Step(); if (open) { Show(); if (!Program.Mock) { Activate(); Native.SetForegroundWindow(Handle); } } t.Start(); }
  void Step() {
    double p = Math.Min(1, (DateTime.UtcNow - t0).TotalMilliseconds / (opening ? 280 : 170));
    double e = opening ? 1 - Math.Pow(1 - p, 3.2) : Math.Pow(1 - p, 2);
    int w = Full.Width, h = Full.Height; double ww = 60 + (w - 60) * e, hh = 60 + (h - 60) * e;
    double x = from.X == 0 ? 0 : w - ww, y = Math.Max(0, Math.Min(h - hh, from.Y - hh * (from.Y / (double)h)));
    bool end = p >= 1; if (end && !opening) { t.Stop(); Hide(); } else SetBounds(Full.X + (int)x, Full.Y + (int)y, end ? w : (int)ww, end ? h : (int)hh);
    if (end) { t.Stop(); Action a = after; after = null; if (a != null) a(); }
  }
  // the same picture the page shows while it opens a chat, so the window says who it is from its first moment
  public string Who = "";
  protected override void OnPaintBackground(PaintEventArgs e) { }
  protected override void OnPaint(PaintEventArgs e) {
    Graphics g = e.Graphics; g.Clear(sh.Glass ? Color.Black : sh.Solid()); g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit; float k = Full.Width / 410f; int bar = (int)(34 * k); g.TranslateTransform(-Off.X, -Off.Y);
    using (StringFormat c = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center, Trimming = StringTrimming.EllipsisCharacter }) using (Brush ink = new SolidBrush(Look.Cream))
    using (Font f = Look.Text(19 * k, FontStyle.Bold)) using (Font o = Look.Text(15 * k, FontStyle.Regular)) {
      int mid = bar + (Full.Height - bar) / 2;
      g.DrawString(Who, f, ink, new RectangleF(24 * k, mid - 64 * k, Full.Width - 48 * k, 60 * k), c); g.DrawString(Program.T("بفتح الشات…", "Opening the chat…"), o, ink, new RectangleF(24 * k, mid + 2 * k, Full.Width - 48 * k, 28 * k), c);
    }
  }
  protected override void OnResize(EventArgs e) { base.OnResize(e); sh.Resized(); }
  protected override void OnMove(EventArgs e) { base.OnMove(e); if (IsOpen && !t.Enabled && Size == Full.Size) Full.Location = Location; sh.Moved(); }
  protected override void OnFormClosing(FormClosingEventArgs e) { if (!sh.Quitting) { e.Cancel = true; sh.PopClose(); } base.OnFormClosing(e); }
}
