using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

class Shell {
  const string Site = "https://web.whatsapp.com", TestSite = "https://light.test";
  public readonly MainWin Main; public bool Quitting;
  readonly PopWin pop; readonly Bubbles bubbles; readonly NotifyIcon tray = new NotifyIcon();
  CoreWebView2Environment env; CoreWebView2Controller ctl; CoreWebView2 web;
  Dictionary<string, object> set; readonly JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
  bool ready, locked, lockedOnce, mini, startHidden; int unread; Rectangle beforeMini; Bubble popBubble; string popName;
  int fails; DateTime lockUntil; readonly HashSet<string> downloaded = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  readonly List<Tuple<string[], string, bool>> waiting = new List<Tuple<string[], string, bool>>(); bool wantExports;
  readonly Timer save = new Timer(), idle = new Timer();
  string Url { get { return Program.Mock ? TestSite : Site; } }

  // ------------------------------------------------------------------ settings
  static Dictionary<string, object> Defaults() {
    return new Dictionary<string, object> {
      { "theme", "fisher" }, { "material", "acrylic" }, { "glass", true }, { "panelOpacity", 0.62 }, { "blur", 18 }, { "accent", "" }, { "radius", 14 }, { "font", "dubai" }, { "msgSize", 0 },
      { "wallpaper", "" }, { "wallpaperDim", 0.35 }, { "doodle", 0.04 }, { "scrollSpeed", 2 }, { "lineChat", true }, { "sendCount", new Dictionary<string, object>() }, { "bubbleIn", "" }, { "bubbleOut", "" }, { "chatFontMe", "" }, { "chatFontYou", "" }, { "dropMode", "ask" }, { "pasteMode", "ask" }, { "snipMode", "ask" }, { "autoSend", false }, { "sendToMenu", false },
      { "privacyBlur", false }, { "focusMode", false }, { "wideChat", false }, { "compact", false }, { "hideAvatars", false }, { "hidePreviews", false }, { "squircle", false }, { "animations", false }, { "hideMetaAI", true }, { "hideUpdates", true }, { "hideCommunities", true }, { "hidePromos", true }, { "formatting", true },
      { "dnd", false }, { "quietHours", false }, { "quietFrom", "22:00" }, { "quietTo", "07:00" }, { "dndMute", false }, { "hideNotifText", false }, { "lockEnabled", false }, { "lockAfter", 10 }, { "lockOnMinimize", false }, { "pinHash", "" }, { "pinSalt", "" },
      { "alwaysOnTop", false }, { "closeToTray", true }, { "startWithWindows", false }, { "startMinimized", false }, { "hotkey", "" }, { "marksKey", "Ctrl+KeyQ" }, { "downloadDir", "" }, { "zoom", 1.0 },
      { "snippets", new object[0] },
      { "notes", new Dictionary<string, object>() }, { "customCSS", "" }, { "extensions", new Dictionary<string, object>() }, { "bounds", "" }, { "maximized", false },
      { "lang", System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ar" ? "ar" : "en" }, { "welcomed", false }, { "bubbles", true }, { "liveEdge", true }, { "quiet", new object[0] }, { "chatIds", new Dictionary<string, object>() }, { "groupOrder", new object[0] }, { "tone", "whatsapp" }, { "toneVol", 100 }, { "toneOn", true }, { "toneName", "" }, { "bubbleLife", 15 }, { "saveFavs", new object[0] }, { "saveRecents", new object[0] }, { "saveLast", new Dictionary<string, object>() }, { "saveSort", "new" }, { "openLast", "" }, { "emojiPins", new object[0] }, { "emojiCount", new Dictionary<string, object>() }, { "bubblesAlways", false }, { "bubbleSide", "right" }, { "bubbleTop", 0.3 }, { "exportKind", "document" }, { "sendRecent", new object[0] }, { "motion", true }, { "layout", "groups" }, { "groupKind", "people" }, { "groupOpen", "" },
      { "groups", new object[] { Group("work", T("الشغل", "Work")), Group("pals", T("الصحاب", "Friends")), Group("home", T("العيلة", "Family")) } },
      { "videoFolders", new object[0] }, { "downFolders", new object[0] } };
  }
  static Dictionary<string, object> Group(string id, string name) { return new Dictionary<string, object> { { "id", id }, { "name", name }, { "icon", id }, { "people", new object[0] } }; }
  // what the page may never change by itself. Folders come only from Windows' own window
  static readonly string[] Private = { "pinHash", "pinSalt", "bounds", "maximized", "videoFolders", "downFolders", "account", "accounts", "editsOf" };
  string SetFile { get { return Path.Combine(Program.Data, "settings.json"); } }
  void LoadSet() {
    set = Defaults();
    try { if (File.Exists(SetFile)) foreach (KeyValuePair<string, object> k in js.Deserialize<Dictionary<string, object>>(File.ReadAllText(SetFile, Encoding.UTF8))) set[k.Key] = k.Value; }
    catch (Exception e) { Program.Log("settings " + e.Message); try { File.Copy(SetFile, SetFile + ".bad", true); } catch { } }
    Program.Arabic = Str("lang") == "ar";
  }
  void SaveNow() { save.Stop(); try { string t = SetFile + ".tmp"; File.WriteAllText(t, js.Serialize(set), Encoding.UTF8); if (File.Exists(SetFile)) File.Replace(t, SetFile, null); else File.Move(t, SetFile); } catch (Exception e) { Program.Log("save " + e.Message); } }
  public object Get(string k) { object v; return set.TryGetValue(k, out v) ? v : null; }
  public void Set(string k, object v) { set[k] = v; save.Stop(); save.Start(); }
  public bool Bool(string k) { object v = Get(k); return v is bool && (bool)v; }
  string Str(string k) { return Convert.ToString(Get(k)) ?? ""; }
  public double Num(string k) { try { return Convert.ToDouble(Get(k), System.Globalization.CultureInfo.InvariantCulture); } catch { return 0; } }
  Dictionary<string, object> Public() { Dictionary<string, object> d = set.Where(k => !Private.Contains(k.Key)).ToDictionary(k => k.Key, k => k.Value); d["hasPin"] = Str("pinHash") != ""; d["account"] = Str("account"); d["videoFolders"] = Dirs("videoFolders"); d["downFolders"] = Dirs("downFolders"); return d; }
  string[] Dirs(string k) { return Listed(k).Select(Convert.ToString).Where(x => x != "").ToArray(); }
  static string T(string ar, string en) { return Program.T(ar, en); }
  // see-through panels need the backdrop Windows 11 has since 22H2; on an older Windows the window would be black behind them, so it stays solid there
  static readonly bool CanGlass = Native.Build >= 22621;
  public bool Glass { get { return CanGlass && Bool("glass") && Str("material") != "none"; } }
  bool dark = true;
  void Glassy() { foreach (IntPtr w in new[] { Main.Handle, pop.Handle }) Native.Backdrop(w, Glass ? Str("material") : "none", dark); pop.Invalidate(); }
  public Color Solid() { return Str("theme") == "fisher" ? (dark ? Color.FromArgb(0x0e, 0x22, 0x2c) : Look.Cream) : dark ? Color.FromArgb(0x0b, 0x14, 0x1a) : Color.FromArgb(0xf0, 0xf2, 0xf5); }

  // ------------------------------------------------------------------ start
  public Shell(string[] args) {
    LoadSet(); save.Interval = 300; save.Tick += (a, b) => SaveNow(); unpark.Tick += (a, b) => Unpark();
    Main = new MainWin(this); Main.Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
    IntPtr h = Main.Handle; float k = Native.GetDpiForWindow(h) / 96f; Rectangle wa = Screen.PrimaryScreen.WorkingArea;
    int[] bo = Str("bounds").Split(',').Select(x => { int v; return int.TryParse(x, out v) ? v : 0; }).ToArray();
    Rectangle r = bo.Length == 4 && bo[2] > 200 ? new Rectangle(bo[0], bo[1], bo[2], bo[3]) : new Rectangle(wa.X + (wa.Width - (int)(1240 * k)) / 2, wa.Y + (wa.Height - (int)(800 * k)) / 2, (int)(1240 * k), (int)(800 * k));
    if (!Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(Rectangle.Inflate(r, -80, -80)))) r.Location = wa.Location;
    r.Width = Math.Min(r.Width, wa.Width); r.Height = Math.Min(r.Height, wa.Height); Main.Bounds = r;
    pop = new PopWin(this); bubbles = new Bubbles(this) { K = k };
    Glassy(); Main.First = First.Make(Main, () => Native.ScreenScale(Main.Handle) * (float)Math.Max(0.5, Num("zoom")), LoadColors()); parked = true; // the page comes in when its own fisherman is drawn
    startHidden = args.Contains("--hidden") || Bool("startMinimized");
    if (Program.Mock && args.Contains("--away")) { Main.StartPosition = FormStartPosition.Manual; Main.ShowInTaskbar = false; Main.Location = new Point(-6000, 100); } // tests stay off his screen
    if (!startHidden) { if (Bool("maximized")) Main.WindowState = FormWindowState.Maximized; Main.Show(); }
    Main.TopMost = Bool("alwaysOnTop"); Tray(); Hotkey(); if (!Program.Mock) { SendToLink(); Startup(); }
    idle.Interval = 20000; idle.Tick += (a, c) => Idle(); idle.Start(); look.Tick += (a, c) => Looking(); look.Start();
    Microsoft.Win32.SystemEvents.SessionSwitch += (a, c) => { if (c.Reason == Microsoft.Win32.SessionSwitchReason.SessionLock && Bool("lockEnabled")) Main.BeginInvoke((Action)LockNow); };
    Args(args, false); Begin();
  }
  void Tray() {
    tray.Icon = Main.Icon; tray.Text = Program.Name; tray.Visible = true; tray.MouseClick += (a, b) => { if (b.Button == MouseButtons.Left) Toggle(); };
    Menu();
  }
  void Menu() {
    ContextMenuStrip m = new ContextMenuStrip(); m.RightToLeft = Str("lang") == "ar" ? RightToLeft.Yes : RightToLeft.No;
    m.Items.Add(T("افتح البرنامج", "Open"), null, (a, b) => ShowMain()); m.Items.Add(T("آخر التصديرات", "Newest exports"), null, (a, b) => OpenExports());
    ToolStripMenuItem d = new ToolStripMenuItem(T("ممنوع الإزعاج", "Do not disturb")); d.Click += (a, b) => Patch(new Dictionary<string, object> { { "dnd", !Bool("dnd") } }); m.Items.Add(d);
    m.Items.Add(T("شيل كل الفقاعات", "Remove all bubbles"), null, (a, b) => bubbles.DropAll()); m.Items.Add(T("اقفل برقم سري", "Lock"), null, (a, b) => LockNow()); m.Items.Add(new ToolStripSeparator()); m.Items.Add(T("اقفل البرنامج خالص", "Quit"), null, (a, b) => Quit());
    m.Opening += (a, b) => { d.Checked = Bool("dnd"); }; ContextMenuStrip old = tray.ContextMenuStrip; tray.ContextMenuStrip = m; if (old != null) old.Dispose();
  }
  readonly string key = Guid.NewGuid().ToString("N"); // only our own part of the page knows it: the program answers nobody else in the page
  static string Web(string f) { return File.ReadAllText(Path.Combine(Program.Home, "web", f), Encoding.UTF8); }
  int pageErrs;
  string PageCode() {
    StringBuilder s = new StringBuilder("(function(){'use strict';if(window.top!==window||" + js.Serialize(Url) + "!==location.origin)return;");
    s.Append("try{"); s.Append("const SHELL_KEY=" + js.Serialize(key) + ",CAN_GLASS=" + (CanGlass ? "true" : "false") + ";\n"); s.Append("const CSS_GLASS=" + js.Serialize(Web("glass.css")) + ",CSS_UI=" + js.Serialize(Web("ui.css")) + ",CSS_EXTRA=" + js.Serialize(Web("extra.css") + Web("groups.css") + Web("material.css") + Web("line.css") + Web("library.css") + Web("voice.css") + Web("msgmenu.css") + Web("sound.css") + Web("saveas.css") + Web("tray.css") + Web("edits.css") + Web("plus.css") + Web("hold.css") + Web("link.css") + Web("welcome.css")) + ";\n");
    foreach (string f in new[] { "shim.js", "lang.js", "extra.js", "glass.js", "motion.js", "groups.js", "material.js", "line.js", "library.js", "voice.js", "msgmenu.js", "sound.js", "saveas.js", "tray.js", "edits.js", "plus.js", "hold.js", "marks.js", "live.js", "rec.js", "account.js", "link.js", "welcome.js", "fisher.js", "load.js" }) s.Append(Web(f)).Append('\n');
    return s.Append("}catch(e){try{window.chrome.webview.postMessage({id:0,ch:'gx:err',a:['start: '+(e&&e.stack||e)],k:" + js.Serialize(key) + "})}catch(_){}}})();").ToString();
  }
  async void Begin() {
    try {
      CoreWebView2EnvironmentOptions o = new CoreWebView2EnvironmentOptions();
      // the page must go on hearing about messages while it is hidden
      o.AdditionalBrowserArguments = "--disable-features=IntensiveWakeUpThrottling,CalculateNativeWinOcclusion,SpareRendererForSitePerProcess --js-flags=--optimize-for-size --autoplay-policy=no-user-gesture-required" + (Program.Mock ? " --remote-debugging-port=9355" : "");
      env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Data, "profile"), o);
      ctl = await env.CreateCoreWebView2ControllerAsync(Main.Handle); web = ctl.CoreWebView2;
      ctl.DefaultBackgroundColor = Color.Transparent; ctl.ZoomFactor = Math.Max(0.5, Num("zoom"));
      CoreWebView2Settings s = web.Settings; try { s.IsNonClientRegionSupportEnabled = true; } catch (Exception x) { Program.Log("old WebView2: " + x.Message); } s.IsStatusBarEnabled = false; s.AreBrowserAcceleratorKeysEnabled = false; s.IsPasswordAutosaveEnabled = false; s.IsGeneralAutofillEnabled = false; s.IsSwipeNavigationEnabled = false; s.IsPinchZoomEnabled = false; s.AreHostObjectsAllowed = false;
      if (Program.Mock) web.SetVirtualHostNameToFolderMapping("light.test", Path.Combine(Program.Home, "test"), CoreWebView2HostResourceAccessKind.Deny);
      web.WebMessageReceived += OnMessage; web.DocumentTitleChanged += (a, b) => { Match m = Regex.Match(web.DocumentTitle ?? "", @"^\((\d+)\)"); titleCount = m.Success ? int.Parse(m.Groups[1].Value) : 0; Count(); };
      web.NewWindowRequested += (a, e) => { e.Handled = true; Browser(e.Uri); };
      web.NavigationStarting += (a, e) => { ready = false; if (!leaving && !e.Uri.StartsWith(Url + "/") && e.Uri != Url) { e.Cancel = true; Browser(e.Uri); } };
      web.PermissionRequested += (a, e) => { bool ok = e.Uri.StartsWith(Url + "/") && (e.PermissionKind == CoreWebView2PermissionKind.Notifications || e.PermissionKind == CoreWebView2PermissionKind.Microphone || e.PermissionKind == CoreWebView2PermissionKind.Camera || e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead || ((matJob != null || DateTime.Now < libUntil) && e.PermissionKind == CoreWebView2PermissionKind.MultipleAutomaticDownloads)); e.State = ok ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny; };
      web.NavigationCompleted += (a, e) => { if (Main.First == null) return; if (e.IsSuccess) unpark.Start(); else Unpark(); }; // no internet, or a fault in the page: he never stays for ever
      web.DownloadStarting += OnDownload;
      web.ProcessFailed += (a, e) => { Program.Log("page stopped: " + e.ProcessFailedKind); if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) web.Reload(); };
      await web.AddScriptToExecuteOnDocumentCreatedAsync(PageCode());
      Fit(); web.Navigate(Url + (Program.Mock ? "/mock.html" : "/")); Program.Log("started");
    } catch (WebView2RuntimeNotFoundException) { // Windows 11 always has it, an old Windows 10 may not
      Program.Log("no WebView2 on this PC");
      if (MessageBox.Show(T("البرنامج محتاج جزء مجاني من مايكروسوفت بيعرض الصفحات، ومش موجود على جهازك.\n\nأفتحلك صفحة تنزيله؟", "This program needs a free part from Microsoft that shows web pages, and this PC does not have it.\n\nOpen its download page?"), Program.Name, MessageBoxButtons.YesNo) == DialogResult.Yes) Browser("https://developer.microsoft.com/microsoft-edge/webview2/#download");
      Quit();
    } catch (Exception e) { FirstEnd(); Main.Invalidate(); Program.Log("start failed " + e); MessageBox.Show(T("البرنامج ماعرفش يفتح صفحة واتساب.", "The WhatsApp page could not be opened.") + "\n\n" + e.Message, Program.Name); }
  }
  static void Browser(string u) { if (Regex.IsMatch(u ?? "", "^https?://", RegexOptions.IgnoreCase)) try { Process.Start(u); } catch { } }

  // ------------------------------------------------------------------ the page's place and size
  bool PageSeen { get { return pop.IsOpen || (Main.Visible && Main.WindowState != FormWindowState.Minimized); } }
  void Fit() {
    if (ctl == null || Quitting) return;
    Rectangle at = Main.Away ? new Rectangle(new Point(-pop.Off.X, -pop.Off.Y), pop.Full.Size) : Main.PageRect(); if (parked) at.X += at.Width + 40; ctl.Bounds = at;
    bool v = PageSeen; if (ctl.IsVisible != v) { ctl.IsVisible = v; web.MemoryUsageTargetLevel = v ? CoreWebView2MemoryUsageTargetLevel.Normal : CoreWebView2MemoryUsageTargetLevel.Low; }
  }
  bool wasMin;
  public void Resized() { if (pop == null) return; Fit(); Remember(); bool m = Main.WindowState == FormWindowState.Minimized; if (m && !wasMin && Bool("lockEnabled") && Bool("lockOnMinimize")) LockNow(); wasMin = m; }
  public void Moved() { if (pop == null) return; if (ctl != null && !Quitting) ctl.NotifyParentWindowPositionChanged(); Remember(); }
  void Remember() { if (mini || !Main.Visible) return; if (Main.WindowState == FormWindowState.Normal) { Rectangle r = Main.Bounds; Set("bounds", r.X + "," + r.Y + "," + r.Width + "," + r.Height); } if (Main.WindowState != FormWindowState.Minimized) Set("maximized", Main.WindowState == FormWindowState.Maximized); }
  public void Focused() { if (ctl != null && !Quitting && !Main.Away) ctl.MoveFocus(CoreWebView2MoveFocusReason.Programmatic); }
  public void ShowMain() {
    if (pop.IsOpen) { PopBig(); return; }
    if (!Main.Visible) Glassy(); if (Main.WindowState == FormWindowState.Minimized) { Main.Show(); Native.ShowWindow(Main.Handle, 9); }
    Main.Show(); if (startHidden && Bool("maximized")) Main.WindowState = FormWindowState.Maximized; startHidden = false; Main.Activate(); Native.SetForegroundWindow(Main.Handle); Fit();
  }
  public void HideMain() { Main.Hide(); Fit(); if (Bool("lockEnabled") && Bool("lockOnMinimize")) LockNow(); }
  public void Toggle() { if (Main.Visible && Main.WindowState != FormWindowState.Minimized && Native.GetForegroundWindow() == Main.Handle) HideMain(); else ShowMain(); }
  // WhatsApp keeps its login keys in two stores. Cut off between the two they no longer fit and he must scan the code again: so it leaves the page first, finishes writing, and only then the program ends
  bool leaving;
  public async void Quit() {
    if (leaving) return; leaving = true; Quitting = true; SaveNow(); tray.Visible = false; Main.Hide();
    try {
      if (ctl != null) {
        TaskCompletionSource<bool> left = new TaskCompletionSource<bool>(), gone = new TaskCompletionSource<bool>(); web.NavigationCompleted += (a, e) => left.TrySetResult(true); env.BrowserProcessExited += (a, e) => gone.TrySetResult(true);
        web.Navigate("about:blank"); await Task.WhenAny(left.Task, Task.Delay(3000)); await Task.Delay(1500); ctl.Close(); await Task.WhenAny(gone.Task, Task.Delay(6000));
        Program.Log("closed" + (gone.Task.IsCompleted ? "" : ", the browser part was still busy"));
      }
    } catch (Exception e) { Program.Log("close " + e.Message); }
    Application.Exit();
  }

  // ------------------------------------------------------------------ the chat inside a bubble
  // the page changes window: it waits beside the window, already in its new size, until it says it has put on the right look
  bool parked; readonly Timer unpark = new Timer { Interval = 2000 };
  void Unpark() { unpark.Stop(); if (!parked) return; parked = false; Fit(); FirstEnd(); }
  // the page now covers the window: our own picture is wiped from under it, because the page has glass parts
  void FirstEnd() { if (Main.First == null) return; Program.Log("first picture: ours until " + (int)(DateTime.Now - Process.GetCurrentProcess().StartTime).TotalMilliseconds + " ms, then the page"); Main.First.Dispose(); Main.First = null; Native.Wipe(Main.Handle, Main.ClientSize, Glass ? Color.Black : Solid()); }
  string[] LoadColors() { string[] c = Str("loadColors").Split('|'); return c.Length == 3 && c[1] != "" ? c : new[] { "#1f8fa0", "#0e222c", "#eef7f6" }; }
  void MovePage(Form to, bool away) { parked = true; unpark.Stop(); unpark.Start(); Main.Away = away; if (ctl != null) { ctl.ParentWindow = to.Handle; ctl.NotifyParentWindowPositionChanged(); } Main.Invalidate(); Fit(); }
  public void PopOpen(Bubble b) {
    if (ctl == null || !ready) { ShowMain(); return; }
    if (popBubble != null) { popBubble.Open = false; popBubble.Redraw(); }
    b.Age = 0; popBubble = b; popName = b.Name0; b.Open = true; b.Count = 0; b.Redraw();
    pop.Place(new Rectangle((int)b.TX, (int)b.TY, b.Size0, b.Size0));
    pop.Who = popName; pop.Invalidate(); pop.Open(); MovePage(pop, true);
    Send("x:pop", new Dictionary<string, object> { { "on", true }, { "name", popName } });
    ctl.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
  }
  public void PopClose() { PopEnd(null); }
  void PopEnd(Action then) {
    if (!pop.IsOpen) { if (then != null) then(); return; }
    if (popBubble != null) { popBubble.Open = false; popBubble.Age = 0; popBubble.Redraw(); popBubble = null; }
    pop.Shut(() => { if (pop.IsOpen) return; MovePage(Main, false); Send("x:pop", new Dictionary<string, object> { { "on", false } }); if (then != null) then(); });
  }
  public void PopBig() { PopEnd(ShowMain); }

  // ------------------------------------------------------------------ talking to the page
  void Send(string ev, params object[] a) { if (web != null) web.PostWebMessageAsJson(js.Serialize(new { ev = ev, a = a })); }
  bool SendFiles(string ev, string[] paths, object p) {
    if (web == null) return false;
    try {
      List<object> h = paths.Where(File.Exists).Select(f => (object)env.CreateWebFileSystemFileHandle(f, CoreWebView2FileSystemHandlePermission.ReadOnly)).ToList();
      if (h.Count == 0) return false; web.PostWebMessageAsJson(js.Serialize(new { ev = ev, a = new[] { p } }), h); return true;
    } catch (Exception e) { Program.Log("files " + e.Message); return false; }
  }
  async void OnMessage(object s, CoreWebView2WebMessageReceivedEventArgs e) {
    if (!e.Source.StartsWith(Url + "/")) return;
    Dictionary<string, object> m; try { m = js.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson); } catch { return; }
    if (m == null || !m.ContainsKey("id") || !m.ContainsKey("ch") || D(m, "k") != key) return;
    ArrayList l = m["a"] as ArrayList; object[] a = l != null ? l.ToArray() : new object[0]; object v = null;
    try { v = await Do(Convert.ToString(m["ch"]), a); } catch (Exception x) { Program.Log(m["ch"] + " " + x.Message); }
    if (web != null && !Quitting) web.PostWebMessageAsJson(js.Serialize(new { re = m["id"], v = v }));
  }
  static string S(object[] a, int i) { return a.Length > i && a[i] != null ? Convert.ToString(a[i]) : ""; }
  static string D(Dictionary<string, object> d, string k) { object v; return d != null && d.TryGetValue(k, out v) && v != null ? Convert.ToString(v) : ""; }
  async Task<object> Do(string ch, object[] a) {
    Dictionary<string, object> d = a.Length > 0 ? a[0] as Dictionary<string, object> : null;
    switch (ch) {
      case "gx:get-settings": return new { settings = Public(), version = Program.Version, unread = unread, mini = mini, locked = locked, dnd = Dnd() };
      case "gx:ready":
        ready = true; if (Bool("lockEnabled") && Str("pinHash") != "" && !lockedOnce) { lockedOnce = true; LockNow(); }
        if (pop.IsOpen) Send("x:pop", new Dictionary<string, object> { { "on", true }, { "name", popName } });
        Extras(); await Task.Delay(300); Flush(); return true;
      case "gx:set": Patch(d); return Public();
      case "gx:set-pin":
        string pin = S(a, 0); if (pin == "") { Patch0("pinHash", ""); Patch0("pinSalt", ""); Patch0("lockEnabled", false); Tell(); return true; }
        if (!Regex.IsMatch(pin, @"^\d{4,12}$")) return false;
        byte[] salt = new byte[16]; using (RNGCryptoServiceProvider g = new RNGCryptoServiceProvider()) g.GetBytes(salt);
        Patch0("pinSalt", Convert.ToBase64String(salt)); Patch0("pinHash", Hash(pin, salt)); Patch0("lockEnabled", true); Tell(); return true;
      case "gx:unlock":
        if (DateTime.UtcNow < lockUntil) return new { ok = false, wait = (int)Math.Ceiling((lockUntil - DateTime.UtcNow).TotalSeconds) };
        if (Str("pinHash") != "" && Hash(S(a, 0), Convert.FromBase64String(Str("pinSalt"))) == Str("pinHash")) { fails = 0; locked = false; Send("gx:lock", false); if (pop.IsOpen) Send("x:pop", new Dictionary<string, object> { { "on", true }, { "name", popName } }); return new { ok = true }; }
        if (++fails >= 5) { lockUntil = DateTime.UtcNow.AddSeconds(30); fails = 0; } return new { ok = false };
      case "gx:err": { string w = S(a, 0).Replace('\n', ' '); if (pageErrs++ < 60) Program.Log("page: " + (w.Length > 400 ? w.Substring(0, 400) : w)); return null; } // our own mistakes stay in our own file
      case "gx:lock-now": LockNow(); return null;
      case "gx:snip": Snip(); return null;
      case "gx:pick-send": Main.BeginInvoke((Action)(() => PickSend(S(a, 0)))); return null;
      case "gx:reset": { Dictionary<string, object> n = Defaults(); foreach (string k in new[] { "snippets", "notes", "pinHash", "pinSalt", "lockEnabled", "bounds", "maximized", "videoFolders", "downFolders", "welcomed", "sendRecent", "lang", "groups", "groupOrder", "chatIds", "quiet", "sendCount", "saveFavs", "saveRecents", "saveLast", "openLast", "emojiPins", "emojiCount", "account", "accounts", "editsOf" }) n.Remove(k); Patch(n); return Public(); }
      case "gx:pick-wallpaper": return await Dialog(PickWall);
      case "gx:get-wallpaper": {
        if (Str("wallpaper") == "") return ""; string f = Path.Combine(Program.Data, Path.GetFileName(Str("wallpaper").Split('?')[0]));
        return File.Exists(f) ? "data:image/" + Path.GetExtension(f).Substring(1).ToLower().Replace("jpg", "jpeg") + ";base64," + Convert.ToBase64String(File.ReadAllBytes(f)) : ""; }
      case "gx:pick-folder": return await Dialog(() => { using (FolderBrowserDialog f = new FolderBrowserDialog()) return f.ShowDialog(Main) == DialogResult.OK ? f.SelectedPath : null; });
      case "gx:open": { string w = S(a, 0), p = w == "downloads" ? (Str("downloadDir") != "" ? Str("downloadDir") : web.Profile.DefaultDownloadFolderPath) : w == "extensions" ? Ext() : w == "data" ? Program.Data : null; if (p != null && Directory.Exists(p)) Process.Start("explorer.exe", "\"" + p + "\""); return null; }
      case "gx:show-item": if (downloaded.Contains(S(a, 0))) Process.Start("explorer.exe", "/select,\"" + S(a, 0) + "\""); return null;
      case "gx:list-extensions": { Dictionary<string, object> on = Get("extensions") as Dictionary<string, object>; return Directory.GetFiles(Ext()).Select(Path.GetFileName).Where(f => Regex.IsMatch(f, @"\.(css|js)$", RegexOptions.IgnoreCase)).Select(f => new { file = f, type = f.ToLower().EndsWith(".css") ? "css" : "js", enabled = on != null && on.ContainsKey(f) && true.Equals(on[f]) }).ToArray(); }
      case "gx:reload-extensions": Extras(); return null;
      case "gx:notify": tray.ShowBalloonTip(6000, D(d, "title"), D(d, "body") == "" ? " " : D(d, "body"), ToolTipIcon.Info); return null;
      case "gx:dark": dark = true.Equals(a[0]); Glassy(); Main.Invalidate(); return null;
      case "gx:win": return Win(S(a, 0));
      // ours
      case "x:save-arm": matJob = Files.Job(D(d, "dir"), D(d, "name")); return matJob != null;
      case "x:fs-list": { string p = S(a, 0); return await Task.Run(() => Files.List(p)); }
      case "x:fs-thumb": { string p = S(a, 0); return await Task.Run(() => Files.Thumb(p)); }
      case "x:fs-send": { IList l = a.Length > 0 ? a[0] as IList : null; if (l == null) return false; string[] f = l.Cast<object>().Select(Convert.ToString).Where(p => Path.IsPathRooted(p) && File.Exists(p)).Take(30).ToArray(); return f.Length > 0 && SendFiles("gx:files", f, new { kind = S(a, 1), pick = false }); }
      case "x:fs-make": { string p = S(a, 0), n = S(a, 1); return await Task.Run(() => Files.Make(p, n)); }
      case "x:fs-places": { string[] f = Listed("saveFavs").Select(Convert.ToString).ToArray(); string dl = Str("downloadDir"); return await Task.Run(() => Files.Places(f, dl)); }
      case "x:ed-load": return Edits.Load();
      case "x:account": { IList l = a.Length > 1 ? a[1] as IList : null; bool changed = Account(S(a, 0), l == null ? new string[0] : l.Cast<object>().Select(Convert.ToString).ToArray()); return new { changed = changed, settings = Public() }; }
      case "x:ed-save": { string s = S(a, 0); return await Task.Run(() => Edits.Save(s)); }
      case "x:ed-voice-keep": { string id = S(a, 0), b = S(a, 1); return await Task.Run(() => Edits.Keep(id, b)); }
      case "x:ed-voice": { string id = S(a, 0); return await Task.Run(() => Edits.Voice(id)); }
      case "x:ed-sweep": { IList l = a.Length > 0 ? a[0] as IList : null; if (l == null) return 0; string[] ids = l.Cast<object>().Select(Convert.ToString).ToArray(); return await Task.Run(() => Edits.Sweep(ids)); }
      case "x:pick-pic": return await Dialog(PickPic);
      case "x:fs-recent": return await Files.Recent(Listed("saveRecents").OfType<Dictionary<string, object>>().Select(x => new KeyValuePair<string, DateTime>(D(x, "p"), new DateTime(1970, 1, 1).AddMilliseconds(Ms(x)))).ToList());
      case "x:mat-end": matJob = null; return null;
      case "x:lib-arm": libOpen = true.Equals(a[0]); libUntil = DateTime.Now.AddSeconds(20); return null; // the library is about to hand over one file
      case "x:lib-link": Browser(S(a, 0)); return null;
      case "x:copy": { string t = S(a, 0); return t != "" && (bool)Main.Invoke((Func<bool>)(() => { try { Clipboard.SetDataObject(t, true, 5, 80); return true; } catch { return false; } })); }
      case "x:exports": { string[] deep = Dirs("videoFolders"); return await Task.Run(() => { List<Link.Note> n = Link.Read(); return Exports.Latest(deep, n.SelectMany(x => x.Folders).ToArray(), 30); }); }
      case "x:downs": { string[] f = DownDirs(); return await Task.Run(() => Exports.Downloads(f, 40)); }
      case "x:thumb": { string p = Exports.PathOf(S(a, 0)); return p == null ? "" : await Task.Run(() => Files.Thumb(p)); }
      case "x:link": return await Task.Run(() => { List<Link.Note> n = Link.Read(); return new { apps = Link.Apps(), installed = Link.Installed, notes = n.Select(x => new { app = x.App, project = x.Project, alive = x.Alive, folder = x.Folders.Length > 0 ? x.Folders[0] : "" }).ToArray() }; });
      case "x:link-on": return await Task.Run(() => Link.Install());
      case "x:link-off": return await Task.Run(() => Link.Remove());
      case "x:folder-add": { string k = S(a, 0); if (k != "videoFolders" && k != "downFolders") return null; string p = Program.Mock ? S(a, 1) : Convert.ToString(await Dialog(() => PickDir(k == "videoFolders" ? T("اختار الفولدر اللي بتصدّر فيه فيديوهاتك", "Choose the folder your videos are exported to") : T("اختار فولدر تنزيلات", "Choose a downloads folder"))));
        if (string.IsNullOrEmpty(p) || !Directory.Exists(p)) return null; List<string> l = Dirs(k).ToList(); if (!l.Contains(p, StringComparer.OrdinalIgnoreCase)) l.Add(p); Set(k, l.Take(12).Cast<object>().ToArray()); Tell(); return Dirs(k); }
      case "x:folder-drop": { string k = S(a, 0), p = S(a, 1); if (k != "videoFolders" && k != "downFolders") return null; Set(k, Dirs(k).Where(x => !x.Equals(p, StringComparison.OrdinalIgnoreCase)).Cast<object>().ToArray()); Tell(); return Dirs(k); }
      case "x:file": { string p = Exports.PathOf(S(a, 0)); return p != null && SendFiles("x:file-here", new[] { p }, new { }); }
      case "x:pic": { string u = S(a, 0); return Regex.IsMatch(u, @"^https://[\w.-]+\.whatsapp\.net/") ? await Task.Run(() => Pic(u)) : ""; }
      case "x:bubble": {
        bool front = Native.GetForegroundWindow() == Main.Handle && !Main.Away;
        if (!Bool("bubbles") || Dnd() || (front && !Bool("bubblesAlways"))) return false;
        int n; int.TryParse(D(d, "count"), out n); bubbles.Say(D(d, "name"), D(d, "text"), Math.Max(1, n), D(d, "pic"), D(d, "hide") == "True", true); return true; }
      case "x:bubble-this": { string n = D(d, "name"); if (n == "") return false; bubbles.Say(n, "", 0, D(d, "pic"), false, false); Main.BeginInvoke((Action)(() => { Bubble b = bubbles.Find(n); if (b != null && !b.Open) PopOpen(b); })); return true; }
      case "x:bubble-pic": { Bubble b = bubbles.Find(D(d, "name")); if (b != null) { b.SetPic(D(d, "pic")); b.Redraw(); } return null; }
      case "x:count": Unread(Math.Max(0, Convert.ToInt32(a[0]))); return null;
      case "x:bubble-off": { Bubble b = bubbles.Find(S(a, 0)); if (b != null) bubbles.Drop(b); return null; }
      case "x:tone": { string t = S(a, 0), f = t == "own" ? OwnTone() : Regex.IsMatch(t, "^[a-z]+$") ? Path.Combine(Program.Home, "web", "sounds", t + ".mp3") : null; return f != null && File.Exists(f) ? Convert.ToBase64String(File.ReadAllBytes(f)) : ""; }
      case "x:tone-pick": return await Dialog(PickTone);
      // read inside: the circle outside leaves by itself. The one whose chat is open in the small window stays
      case "x:read": { Bubble b = bubbles.Find(S(a, 0)); if (b != null && !b.Open) { if (Program.Mock) Program.Log("circle left: read inside"); bubbles.Drop(b); } else bubbles.Read(S(a, 0)); return null; }
      case "x:seen": { Bubble b = bubbles.Find(S(a, 0)); if (b == null) return true; if (b.Open || (!Program.Mock && (Main.Away || Native.GetForegroundWindow() != Main.Handle))) return false; if (Program.Mock) Program.Log("circle left: seen inside"); bubbles.Drop(b); return true; }
      case "x:pop-ready": Unpark(); return null;
      case "x:load-up": Set("loadColors", S(a, 0) + "|" + S(a, 1) + "|" + S(a, 2)); if (Main.First != null) Unpark(); return null;
      case "x:load-end": Program.Log("opened after " + S(a, 1) + " ms: " + S(a, 0)); return null;
      case "x:pop-close": PopClose(); return null;
      case "x:pop-big": PopBig(); return null;
    }
    return null;
  }
  // ---- what belongs to one WhatsApp account. Another one that signs in gets its own, empty at first
  static readonly string[] Own = { "groups", "groupOrder", "groupOpen", "chatIds", "quiet", "sendCount", "sendRecent", "notes", "saveLast" };
  static int Fits(Dictionary<string, object> bag, HashSet<string> ids) { object v; Dictionary<string, object> c = bag != null && bag.TryGetValue("chatIds", out v) ? v as Dictionary<string, object> : null; return c == null || c.Count == 0 ? 0 : 100 * c.Values.Count(x => ids.Contains(Convert.ToString(x))) / c.Count; }
  static bool Empty(Dictionary<string, object> bag) { foreach (string k in new[] { "chatIds", "quiet", "notes", "sendCount" }) { object v; ICollection c = bag.TryGetValue(k, out v) ? v as ICollection : null; if (c != null && c.Count > 0) return false; } return true; }
  bool Account(string mark, string[] ids) { // true: what is shown changed
    if (!Regex.IsMatch(mark, "^[0-9a-f]{24}$")) return false; string was = Str("account"); Edits.Of(mark, Str("editsOf"));
    if (was == mark) { // the chats may have come late the first time: what was kept from before is looked at once more
      Dictionary<string, object> kept = Get("accounts") as Dictionary<string, object>; object bf; if (kept == null || !kept.TryGetValue("before", out bf) || !Empty(Own.Where(k => Get(k) != null).ToDictionary(k => k, k => Get(k))) || Fits(bf as Dictionary<string, object>, new HashSet<string>(ids)) < 50) return false;
      kept.Remove("before"); Set("accounts", kept); foreach (KeyValuePair<string, object> k in (Dictionary<string, object>)bf) set[k.Key] = k.Value; Set("editsOf", mark); Edits.Of(mark, mark); SaveNow(); Program.Log("account: its own things were found"); return true;
    }
    HashSet<string> here = new HashSet<string>(ids); Dictionary<string, object> now = Own.Where(k => Get(k) != null).ToDictionary(k => k, k => Get(k)), bags = Get("accounts") as Dictionary<string, object> ?? new Dictionary<string, object>();
    Set("account", mark);
    if (was == "" && (Empty(now) || Fits(now, here) >= 50)) { Set("editsOf", mark); Edits.Of(mark, mark); Program.Log("account: the first one"); return false; } // everything here was made with this account
    bags[was == "" ? "before" : was] = now; object b; Dictionary<string, object> mine = bags.TryGetValue(mark, out b) ? b as Dictionary<string, object> : null;
    if (mine == null && bags.TryGetValue("before", out b) && Fits(b as Dictionary<string, object>, here) >= 50) { mine = (Dictionary<string, object>)b; bags.Remove("before"); Set("editsOf", mark); }
    bags.Remove(mark); Set("accounts", bags); Dictionary<string, object> def = Defaults(); foreach (string k in Own) { object v; if (mine == null || !mine.TryGetValue(k, out v)) def.TryGetValue(k, out v); set[k] = v; }
    Edits.Of(mark, Str("editsOf")); bubbles.DropAll(); SaveNow(); Program.Log("account: another one, " + (mine == null ? "starts empty" : "its own things are back")); return true;
  }
  IEnumerable<object> Listed(string k) { IEnumerable v = Get(k) as IEnumerable; return v == null || v is string ? new object[0] : v.Cast<object>(); }
  static double Ms(Dictionary<string, object> x) { double t; object v; return x.TryGetValue("t", out v) && double.TryParse(Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture), System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out t) ? Math.Max(0, Math.Min(4e12, t)) : 0; }
  MatJob matJob; // while it is set, what WhatsApp downloads goes to the folder chosen in "save as"
  string[] DownDirs() { string[] l = Dirs("downFolders"); return l.Length > 0 ? l : Program.Mock ? new[] { Path.Combine(Program.Data, "Downloads") } : new[] { Str("downloadDir"), web.Profile.DefaultDownloadFolderPath }.Where(x => !string.IsNullOrEmpty(x)).Distinct(StringComparer.OrdinalIgnoreCase).ToArray(); }
  // every few seconds: is a video being exported, and is it whole now? Only the newest folders are looked at, on another thread
  readonly Timer look = new Timer { Interval = 3000 }; bool looking;
  async void Looking() {
    if (looking || !ready || Quitting) return; looking = true; string[] mine = Dirs("videoFolders");
    try { Link.Step s = await Task.Run(() => Link.Look(Link.Read().SelectMany(x => x.Folders).Concat(mine).Concat(Exports.Near()).Distinct(StringComparer.OrdinalIgnoreCase).Take(40).ToArray())); if (s.Started.Count + s.Done.Count > 0) Send("x:exported", new { started = s.Started, done = s.Done }); }
    catch (Exception e) { Program.Log("look " + e.Message); } finally { looking = false; }
  }
  static string Hash(string pin, byte[] salt) { using (Rfc2898DeriveBytes k = new Rfc2898DeriveBytes(pin, salt, 100000, HashAlgorithmName.SHA256)) return Convert.ToBase64String(k.GetBytes(32)); }
  static string Pic(string u) { try { using (WebClient c = new WebClient()) { byte[] b = c.DownloadData(u); string t = c.ResponseHeaders["Content-Type"] ?? "image/jpeg"; return b.Length < 3000000 && t.StartsWith("image/") ? "data:" + t + ";base64," + Convert.ToBase64String(b) : ""; } } catch { return ""; } }
  Task<object> Dialog(Func<object> f) { TaskCompletionSource<object> t = new TaskCompletionSource<object>(); Main.BeginInvoke((Action)(() => { try { t.SetResult(f()); } catch (Exception e) { Program.Log("dialog " + e.Message); t.SetResult(null); } })); return t.Task; }

  // ------------------------------------------------------------------ settings that change the window
  void Patch0(string k, object v) { Set(k, v); }
  void Tell() { Send("gx:settings", Public()); }
  void Patch(Dictionary<string, object> p) {
    if (p == null) return; Dictionary<string, object> def = Defaults();
    foreach (KeyValuePair<string, object> k in p) if (def.ContainsKey(k.Key) && !Private.Contains(k.Key)) Set(k.Key, k.Value);
    if (p.ContainsKey("material") || p.ContainsKey("glass") || p.ContainsKey("theme")) { Glassy(); Main.Invalidate(); }
    if (p.ContainsKey("alwaysOnTop") && !mini) Main.TopMost = Bool("alwaysOnTop");
    if (p.ContainsKey("zoom") && ctl != null) ctl.ZoomFactor = Math.Max(0.5, Num("zoom"));
    if (p.ContainsKey("startWithWindows")) Startup(); if (p.ContainsKey("hotkey")) Hotkey(); if (p.ContainsKey("lang")) { Program.Arabic = Str("lang") == "ar"; Menu(); Main.Invalidate(); } if (p.ContainsKey("sendToMenu")) SendToLink();
    if (p.ContainsKey("customCSS") || p.ContainsKey("extensions")) Extras();
    if (p.ContainsKey("quiet")) Count();
    if (p.ContainsKey("bubbles") && !Bool("bubbles")) bubbles.DropAll();
    if (web != null) web.IsMuted = Bool("dndMute") && Dnd(); Send("gx:dnd", Dnd()); Tell();
  }
  object Win(string w) {
    switch (w) {
      case "show": ShowMain(); break;
      case "min": Main.WindowState = FormWindowState.Minimized; break;
      case "max": Main.WindowState = Main.WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized; break;
      case "close": Main.Close(); break;
      case "top": Patch(new Dictionary<string, object> { { "alwaysOnTop", !Bool("alwaysOnTop") } }); break;
      case "mini": {
        if (!mini) { if (Main.WindowState == FormWindowState.Maximized) Main.WindowState = FormWindowState.Normal; beforeMini = Main.Bounds; mini = true; float k = Native.GetDpiForWindow(Main.Handle) / 96f; Rectangle r = Screen.FromControl(Main).WorkingArea; int x = (int)(460 * k), y = Math.Min((int)(760 * k), r.Height - 40); Main.Bounds = new Rectangle(r.Right - x - 20, r.Bottom - y - 20, x, y); Main.TopMost = true; }
        else { Main.Bounds = beforeMini; Main.TopMost = Bool("alwaysOnTop"); mini = false; }
        Send("gx:mini", mini); break; }
      case "zoom-in": case "zoom-out": case "zoom-reset": { double z = w == "zoom-reset" ? 1 : Math.Round(Math.Min(2, Math.Max(0.6, Num("zoom") + (w == "zoom-in" ? 0.1 : -0.1))), 1); Patch(new Dictionary<string, object> { { "zoom", z } }); return z; }
      case "reload": web.Reload(); break;
      case "hard-reload": HardReload(); break;
      case "devtools": web.OpenDevToolsWindow(); break;
      case "quit": Main.BeginInvoke((Action)Quit); break;
    }
    return null;
  }
  async void HardReload() { await web.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache); web.Reload(); }
  void Hotkey() {
    Native.UnregisterHotKey(Main.Handle, 1); string h = Str("hotkey"); if (h == "" || Program.Mock) return;
    uint mod = 0x4000, vk = 0; foreach (string p in h.Split('+').Select(x => x.Trim())) { string l = p.ToLower(); if (l == "ctrl" || l == "commandorcontrol") mod |= 2; else if (l == "alt") mod |= 1; else if (l == "shift") mod |= 4; else if (l == "win") mod |= 8; else { Keys k; if (Enum.TryParse(p, true, out k)) vk = (uint)k; } }
    if (vk != 0 && !Native.RegisterHotKey(Main.Handle, 1, mod, vk)) Program.Log("hotkey taken: " + h);
  }
  static string Exe { get { return Assembly.GetExecutingAssembly().Location; } }
  void Startup() {
    if (Program.Mock) return;
    try { using (Microsoft.Win32.RegistryKey k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run")) { if (Bool("startWithWindows")) k.SetValue(Program.Name, "\"" + Exe + "\" --hidden"); else k.DeleteValue(Program.Name, false); } } catch (Exception e) { Program.Log("startup " + e.Message); }
  }
  void SendToLink() {
    if (Program.Mock) return;
    try {
      string f = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.SendTo), Program.Name + ".lnk");
      if (!Bool("sendToMenu")) { if (File.Exists(f)) File.Delete(f); return; }
      Type t = Type.GetTypeFromProgID("WScript.Shell"); object sh = Activator.CreateInstance(t);
      object l = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { f }); Type lt = l.GetType();
      lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, l, new object[] { Exe }); lt.InvokeMember("Arguments", BindingFlags.SetProperty, null, l, new object[] { "--send" }); lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, l, null);
    } catch (Exception e) { Program.Log("sendto " + e.Message); }
  }
  string Ext() { string p = Path.Combine(Program.Data, "extensions"); Directory.CreateDirectory(p); return p; }
  void Extras() {
    if (web == null) return; Dictionary<string, object> on = Get("extensions") as Dictionary<string, object>; string css = Str("customCSS");
    if (on != null) foreach (KeyValuePair<string, object> k in on) {
      string f = Path.Combine(Ext(), Path.GetFileName(k.Key)); if (!true.Equals(k.Value) || !File.Exists(f)) continue; string t = File.ReadAllText(f, Encoding.UTF8);
      if (f.ToLower().EndsWith(".css")) css += "\n" + t; else web.ExecuteScriptAsync("try{(function(){" + t + "\n})()}catch(e){console.error(e)}");
    }
    Send("x:css", css);
  }

  // ------------------------------------------------------------------ unread, quiet, lock
  int titleCount; // chats he silenced are left out of what shows outside; the page knows which of them are unread
  void Count() { System.Collections.IList q = Get("quiet") as System.Collections.IList; if (q == null || q.Count == 0) Unread(titleCount); else Send("x:count", titleCount); }
  void Unread(int n) {
    bool more = n > unread; unread = n; Main.Text = n > 0 ? "(" + n + ") " + Program.Name : Program.Name; tray.Text = n > 0 ? Program.Name + ": " + n : Program.Name;
    if (more && !Dnd() && Main.Visible && Native.GetForegroundWindow() != Main.Handle) Native.FlashWindow(Main.Handle, true); Send("gx:unread", n);
  }
  static int Mins(string t) { TimeSpan s; return TimeSpan.TryParse(t, out s) ? (int)s.TotalMinutes : 0; }
  bool Dnd() { if (Bool("dnd")) return true; if (!Bool("quietHours")) return false; int c = (int)DateTime.Now.TimeOfDay.TotalMinutes, a = Mins(Str("quietFrom")), b = Mins(Str("quietTo")); return a <= b ? c >= a && c < b : c >= a || c < b; }
  void LockNow() { if (Str("pinHash") == "") return; locked = true; Send("gx:lock", true); foreach (Bubble b in bubbles.List) { b.Hide0 = true; b.Redraw(); } }
  void Idle() { if (!locked && Bool("lockEnabled") && Num("lockAfter") > 0 && Native.IdleSeconds() >= Num("lockAfter") * 60) LockNow(); if (web != null) { Send("gx:dnd", Dnd()); web.IsMuted = Bool("dndMute") && Dnd(); } }

  // ------------------------------------------------------------------ files coming in
  public void Args(string[] a, bool second) {
    if (leaving) { if (!a.Any(x => x.StartsWith("--") && x != "--mock" && x != "--away")) Program.Again = a; return; }
    if (a.Contains("--quit")) { Quit(); return; }
    if (a.Contains("--exports")) { OpenExports(); return; }
    string[] f = a.Where(x => !x.StartsWith("--") && File.Exists(x)).Select(Path.GetFullPath).ToArray();
    if (Program.Mock) foreach (string x in a.Where(z => z.StartsWith("--open="))) { Bubble b = bubbles.Find(x.Substring(7)); if (b != null) bubbles.Click(b); return; }
    if (f.Length > 0) { waiting.Add(Tuple.Create(f, "", true)); ShowMain(); Flush(); } else if (second && a.Length == 0) ShowMain();
  }
  void OpenExports() { wantExports = true; ShowMain(); Flush(); }
  void Flush() {
    if (!ready) return; foreach (Tuple<string[], string, bool> w in waiting.ToArray()) SendFiles("gx:files", w.Item1, new { kind = w.Item2, pick = w.Item3 }); waiting.Clear();
    if (wantExports) { wantExports = false; Send("x:exports-open"); }
  }
  void PickSend(string kind) { using (OpenFileDialog o = new OpenFileDialog { Multiselect = true, Title = T("اختار اللي هتبعته", "Choose what to send") }) if (o.ShowDialog(Main) == DialogResult.OK) { waiting.Add(Tuple.Create(o.FileNames, kind, false)); Flush(); } }
  object PickWall() {
    using (OpenFileDialog o = new OpenFileDialog { Title = T("اختار خلفية", "Choose a background"), Filter = "Images|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp" }) {
      if (o.ShowDialog(Main) != DialogResult.OK) return null; if (new FileInfo(o.FileName).Length > 25 * 1024 * 1024) return new { error = T("الصورة أكبر من 25 ميجا.", "The picture is over 25 MB.") };
      string n = "wallpaper" + Path.GetExtension(o.FileName).ToLower(), to = Path.Combine(Program.Data, n); if (!string.Equals(to, o.FileName, StringComparison.OrdinalIgnoreCase)) File.Copy(o.FileName, to, true); return new { name = n + "?" + DateTime.Now.Ticks };
    }
  }
  object PickDir(string say) { using (FolderBrowserDialog f = new FolderBrowserDialog { Description = say }) return f.ShowDialog(Main) == DialogResult.OK ? f.SelectedPath : null; }
  object PickPic() {
    using (OpenFileDialog o = new OpenFileDialog { Title = T("اختار صورة", "Choose a picture"), Filter = "Images|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp" }) {
      if (o.ShowDialog(Main) != DialogResult.OK) return null; if (new FileInfo(o.FileName).Length > 25 * 1024 * 1024) return new { error = "size" };
      return new { pic = "data:image/" + Path.GetExtension(o.FileName).Substring(1).ToLower().Replace("jpg", "jpeg") + ";base64," + Convert.ToBase64String(File.ReadAllBytes(o.FileName)) };
    }
  }
  // his own sound: a copy is kept with the settings, so it plays even if the file moves
  static string OwnTone() { return Directory.GetFiles(Program.Data, "tone.*").FirstOrDefault(); }
  object PickTone() {
    using (OpenFileDialog o = new OpenFileDialog { Title = T("اختار صوت الإشعار", "Choose the sound"), Filter = "Sound|*.mp3;*.wav;*.m4a;*.aac;*.ogg;*.opus;*.flac" }) {
      if (o.ShowDialog(Main) != DialogResult.OK) return null; if (new FileInfo(o.FileName).Length > 15 * 1024 * 1024) return new { error = "size" };
      byte[] b = File.ReadAllBytes(o.FileName); foreach (string f in Directory.GetFiles(Program.Data, "tone.*")) File.Delete(f);
      File.WriteAllBytes(Path.Combine(Program.Data, "tone" + Path.GetExtension(o.FileName).ToLower()), b); return new { name = Path.GetFileNameWithoutExtension(o.FileName) };
    }
  }
  void Snip() {
    uint seq0 = 0; bool had = Clipboard.ContainsImage(); string was = had ? Sig() : ""; seq0++; Process.Start("ms-screenclip:"); DateTime t0 = DateTime.UtcNow; Timer t = new Timer { Interval = 400 };
    t.Tick += (a, b) => {
      if ((DateTime.UtcNow - t0).TotalSeconds > 120) { t.Dispose(); return; }
      try {
        if (!Clipboard.ContainsImage() || Sig() == was) return; t.Dispose();
        string d = Path.Combine(Program.Data, "snips"); Directory.CreateDirectory(d); foreach (string o in Directory.GetFiles(d)) if (File.GetLastWriteTime(o) < DateTime.Now.AddDays(-2)) File.Delete(o);
        string f = Path.Combine(d, "Screenshot " + DateTime.Now.ToString("yyyy-MM-dd HH-mm-ss") + ".png"); using (Image i = Clipboard.GetImage()) i.Save(f, System.Drawing.Imaging.ImageFormat.Png);
        waiting.Add(Tuple.Create(new[] { f }, Str("snipMode"), false)); ShowMain(); Flush();
      } catch { }
    }; t.Start();
  }
  static string Sig() { try { using (Image i = Clipboard.GetImage()) using (MemoryStream m = new MemoryStream()) using (MD5 h = MD5.Create()) { i.Save(m, System.Drawing.Imaging.ImageFormat.Bmp); return Convert.ToBase64String(h.ComputeHash(m.ToArray())); } } catch { return ""; } }
  // a file he pressed in the library: kept in our own folder for a week, opened when it is a plain document, only shown when it is anything else
  bool libOpen; DateTime libUntil;
  static readonly HashSet<string> plain = new HashSet<string>(".pdf .txt .csv .rtf .srt .doc .docx .xls .xlsx .ppt .pptx .jpg .jpeg .png .webp .gif .heic .tif .tiff .bmp .mp4 .mov .m4v .mkv .avi .webm .mp3 .wav .m4a .aac .ogg .opus .flac .zip .rar .7z .psd .ai .eps .svg".Split(' '), StringComparer.OrdinalIgnoreCase);
  void OpenNow(CoreWebView2DownloadStartingEventArgs e) {
    string all = Path.Combine(Program.Data, "opened"), box = Path.Combine(all, Guid.NewGuid().ToString("N").Substring(0, 8)); Directory.CreateDirectory(box);
    foreach (string d in Directory.GetDirectories(all)) try { if (Directory.GetCreationTime(d) < DateTime.Now.AddDays(-7)) Directory.Delete(d, true); } catch { }
    e.ResultFilePath = Path.Combine(box, Path.GetFileName(e.ResultFilePath)); e.Handled = true; CoreWebView2DownloadOperation o = e.DownloadOperation;
    o.StateChanged += (a, b) => { if (o.State != CoreWebView2DownloadState.Completed) return; string f = o.ResultFilePath; Program.Log("library opened a " + Path.GetExtension(f)); if (Program.Mock) return; try { if (plain.Contains(Path.GetExtension(f))) Process.Start(f); else Process.Start("explorer.exe", "/select,\"" + f + "\""); } catch { Process.Start("explorer.exe", "/select,\"" + f + "\""); } };
  }
  void OnDownload(object s, CoreWebView2DownloadStartingEventArgs e) {
    if (matJob != null) { OnMaterial(matJob, e); return; }
    if (libOpen && DateTime.Now < libUntil) { libOpen = false; OpenNow(e); return; }
    string dir = Str("downloadDir"), n = Path.GetFileName(e.ResultFilePath);
    if (dir != "" && Directory.Exists(dir)) { string p = Path.Combine(dir, n); for (int i = 1; File.Exists(p); i++) p = Path.Combine(dir, Path.GetFileNameWithoutExtension(n) + " (" + i + ")" + Path.GetExtension(n)); e.ResultFilePath = p; }
    e.Handled = true; CoreWebView2DownloadOperation o = e.DownloadOperation;
    o.StateChanged += (a, b) => { if (o.State == CoreWebView2DownloadState.Completed) { downloaded.Add(o.ResultFilePath); Send("gx:downloaded", new { path = o.ResultFilePath, name = Path.GetFileName(o.ResultFilePath) }); } };
  }
  // lands in our own folder first, so anything that watches the chosen folder only ever sees a finished file
  void OnMaterial(MatJob j, CoreWebView2DownloadStartingEventArgs e) {
    string box = Path.Combine(Program.Data, "incoming", Guid.NewGuid().ToString("N").Substring(0, 8)); Directory.CreateDirectory(box);
    e.ResultFilePath = Path.Combine(box, Path.GetFileName(e.ResultFilePath)); e.Handled = true; CoreWebView2DownloadOperation o = e.DownloadOperation; DateTime said = DateTime.MinValue;
    Send("x:mat", new { k = "start" });
    o.BytesReceivedChanged += (a, b) => { if ((DateTime.UtcNow - said).TotalMilliseconds < 150) return; said = DateTime.UtcNow; double t = o.TotalBytesToReceive.HasValue ? (double)o.TotalBytesToReceive.Value : 0; Send("x:mat", new { k = "prog", p = t > 0 ? Math.Min(1, o.BytesReceived / t) : 0.5 }); };
    o.StateChanged += async (a, b) => {
      if (o.State == CoreWebView2DownloadState.InProgress) return;
      try {
        if (o.State != CoreWebView2DownloadState.Completed) throw new IOException("download " + o.InterruptReason);
        string f = o.ResultFilePath; Dictionary<string, object> r = await Task.Run(() => Material.Put(j, f)); r["k"] = "done"; downloaded.Add(Convert.ToString(r["path"])); Send("x:mat", r); try { Directory.Delete(box); } catch { }
      } catch (Exception x) { Program.Log("material " + x.Message); Send("x:mat", new { k = "fail", why = x is UnauthorizedAccessException ? "closed" : x is IOException && (x.HResult & 0xffff) == 112 ? "full" : "" }); try { Directory.Delete(box, true); } catch { } }
    };
  }
}
