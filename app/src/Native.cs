using System;
using System.Drawing;
using System.Runtime.InteropServices;

static class Native {
  // --old-windows: a test that acts like Windows 10
  public static readonly int Build = Array.IndexOf(Environment.GetCommandLineArgs(), "--old-windows") > 0 ? 19045 : Environment.OSVersion.Version.Build;
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; public POINT(int x, int y) { X = x; Y = y; } }
  [StructLayout(LayoutKind.Sequential)] public struct SIZE { public int W, H; public SIZE(int w, int h) { W = w; H = h; } }
  [StructLayout(LayoutKind.Sequential, Pack = 1)] public struct BLEND { public byte Op, Flags, Alpha, Format; }
  [StructLayout(LayoutKind.Sequential)] struct MARGINS { public int L, R, T, B; }
  [StructLayout(LayoutKind.Sequential)] struct LASTINPUT { public uint Size, Time; }
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int size);
  [DllImport("dwmapi.dll")] static extern int DwmExtendFrameIntoClientArea(IntPtr h, ref MARGINS m);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetSystemMetricsForDpi(int i, uint dpi);
  [DllImport("user32.dll")] public static extern int SetWindowRgn(IntPtr h, IntPtr rgn, bool redraw);
  [DllImport("gdi32.dll")] public static extern IntPtr CreateRoundRectRgn(int l, int t, int r, int b, int w, int h);
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr m, int t, out uint x, out uint y);
  // the scale of the screen the window is on: the page takes its size from the screen too
  public static float ScreenScale(IntPtr h) { uint x, y; return GetDpiForMonitor(MonitorFromWindow(h, 2), 0, out x, out y) == 0 && x > 0 ? x / 96f : GetDpiForWindow(h) / 96f; }
  [DllImport("user32.dll")] static extern IntPtr GetDCEx(IntPtr h, IntPtr rgn, uint flags);
  // paints the window's own surface also where the page lies over it
  public static void Wipe(IntPtr h, System.Drawing.Size s, System.Drawing.Color c) { IntPtr dc = GetDCEx(h, IntPtr.Zero, 2); if (dc == IntPtr.Zero) return; using (System.Drawing.Graphics g = System.Drawing.Graphics.FromHdc(dc)) g.Clear(c); ReleaseDC(h, dc); }
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
  [DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr h, IntPtr dst, ref POINT pd, ref SIZE s, IntPtr src, ref POINT ps, int key, ref BLEND b, int flags);
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUT l);
  [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint vk);
  [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr h, int id);
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern int SetCurrentProcessExplicitAppUserModelID(string id);
  [DllImport("user32.dll")] public static extern bool FlashWindow(IntPtr h, bool invert);

  static void Dwm(IntPtr h, int a, int v) { if (a > 32 && Build < 22000) return; try { DwmSetWindowAttribute(h, a, ref v, 4); } catch { } }
  // material: acrylic | mica | tabbed | none
  public static void Backdrop(IntPtr h, string material, bool dark) {
    int m = material == "none" ? 0 : -1;
    MARGINS g = new MARGINS { L = m, R = m, T = m, B = m };
    if (m == 0) g.T = 1;
    try { DwmExtendFrameIntoClientArea(h, ref g); } catch { }
    Dwm(h, 20, dark ? 1 : 0);
    Dwm(h, 38, material == "acrylic" ? 3 : material == "mica" ? 2 : material == "tabbed" ? 4 : 1);
  }
  public static void Round(IntPtr h, Color border) { Dwm(h, 33, 2); Dwm(h, 34, border.R | border.G << 8 | border.B << 16); }
  public static void Still(IntPtr h) { Dwm(h, 3, 1); } // no fade of Windows' own over ours
  public static double IdleSeconds() {
    LASTINPUT l = new LASTINPUT(); l.Size = 8;
    return GetLastInputInfo(ref l) ? unchecked((uint)Environment.TickCount - l.Time) / 1000.0 : 0;
  }
  // paints a picture with see-through parts straight onto a layered window
  public static void Paint(IntPtr h, Bitmap b, int x, int y, byte alpha) {
    IntPtr screen = GetDC(IntPtr.Zero), mem = CreateCompatibleDC(screen), hb = IntPtr.Zero, old = IntPtr.Zero;
    try {
      hb = b.GetHbitmap(Color.FromArgb(0)); old = SelectObject(mem, hb);
      POINT pd = new POINT(x, y), ps = new POINT(0, 0); SIZE s = new SIZE(b.Width, b.Height);
      BLEND f = new BLEND { Op = 0, Flags = 0, Alpha = alpha, Format = 1 };
      UpdateLayeredWindow(h, screen, ref pd, ref s, mem, ref ps, 0, ref f, 2);
    } finally {
      if (hb != IntPtr.Zero) { SelectObject(mem, old); DeleteObject(hb); }
      DeleteDC(mem); ReleaseDC(IntPtr.Zero, screen);
    }
  }
}
