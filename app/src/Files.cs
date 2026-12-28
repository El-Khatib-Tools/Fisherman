using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

// The folders of this PC for the page's own "save as" window: what is inside one, where he has just been, small pictures.
// It only looks, and makes a new folder when he asks. Nothing here deletes, renames or replaces anything.
static class Files {
  static readonly DateTime Zero = new DateTime(1970, 1, 1);
  static long Ms(DateTime t) { return (long)(t - Zero).TotalMilliseconds; }
  static string Fake { get { return Path.Combine(Program.Data, "disk"); } } // tests see only this
  static string Known(string id) { try { return Environment.ExpandEnvironmentVariables(Convert.ToString(Microsoft.Win32.Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders", id, "")) ?? ""); } catch { return ""; } }
  static object Spot(string p, string kind) { return new { p = p, n = p.Length <= 3 ? p.Substring(0, 2) : Path.GetFileName(p), kind = kind }; }

  public static object Places(string[] favs, string downloads) {
    List<object> spots = new List<object>(), drives = new List<object>();
    if (Program.Mock) { foreach (string d in Directory.GetDirectories(Fake)) spots.Add(Spot(d, "folder")); drives.Add(new { p = Fake, n = "T:", label = "Test", free = 50L << 30, size = 200L << 30 }); }
    else {
      string dl = Known("{374DE290-123F-4565-9164-39C4925E467B}");
      HashSet<string> seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
      foreach (var x in new[] { new { p = Known("Desktop"), k = "desktop" }, new { p = dl, k = "downloads" }, new { p = downloads, k = "downloads" }, new { p = Known("Personal"), k = "documents" }, new { p = Known("My Pictures"), k = "pictures" }, new { p = Known("My Video"), k = "videos" } })
        if (!string.IsNullOrEmpty(x.p) && seen.Add(x.p.TrimEnd('\\')) && Directory.Exists(x.p)) spots.Add(Spot(x.p.TrimEnd('\\'), x.k));
      foreach (DriveInfo d in DriveInfo.GetDrives()) try { if (d.IsReady && d.DriveType != DriveType.CDRom) drives.Add(new { p = d.Name, n = d.Name.Substring(0, 2), label = d.VolumeLabel, free = d.AvailableFreeSpace, size = d.TotalSize }); } catch { }
    }
    return new { spots = spots, drives = drives, favs = favs.Where(f => f != "").Select(f => new { p = f, n = Name(f), up = Up(f), ok = Directory.Exists(f) }).ToArray() };
  }
  static string Name(string p) { string n = Path.GetFileName(p.TrimEnd('\\')); return n == "" ? p.TrimEnd('\\') : n; }
  static string Up(string p) { string d = Path.GetDirectoryName(p.TrimEnd('\\')); return d == null ? "" : Name(d); }

  public static object List(string dir) {
    if (!Path.IsPathRooted(dir)) return new { error = "gone" };
    try {
      DirectoryInfo d = new DirectoryInfo(dir); if (!d.Exists) return new { error = "gone" };
      List<object> dirs = new List<object>(), files = new List<object>(); int more = 0;
      foreach (FileSystemInfo x in d.EnumerateFileSystemInfos()) {
        int a = (int)x.Attributes; if ((a & 6) != 0 || x.Name.StartsWith("~$")) continue; // hidden and Windows' own
        if ((a & 16) != 0) { if (dirs.Count < 3000) dirs.Add(new { p = x.FullName, n = x.Name, t = Ms(x.LastWriteTimeUtc) }); else more++; }
        else if (files.Count < 1500) files.Add(new { p = x.FullName, n = x.Name, t = Ms(x.LastWriteTimeUtc), s = ((FileInfo)x).Length }); else more++;
      }
      return new { p = d.FullName, dirs = dirs, files = files, more = more, no = Closed(d.FullName) };
    } catch (UnauthorizedAccessException) { return new { error = "closed" }; } catch (Exception) { return new { error = "gone" }; }
  }
  // places Windows runs things from: nothing that came in a chat is ever put there
  public static bool Closed(string dir) {
    string f = Path.GetFullPath(dir).TrimEnd('\\') + "\\";
    foreach (Environment.SpecialFolder s in new[] { Environment.SpecialFolder.Windows, Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.CommonApplicationData, Environment.SpecialFolder.Startup, Environment.SpecialFolder.CommonStartup }) {
      string p = Environment.GetFolderPath(s); if (p != "" && f.StartsWith(p.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase)) return true;
    }
    return false;
  }
  static readonly Regex Odd = new Regex(@"^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$", RegexOptions.IgnoreCase);
  public static string Clean(string n) {
    n = new string((n ?? "").Where(c => c >= ' ' && "\\/:*?\"<>|".IndexOf(c) < 0 && !(c >= '\u202a' && c <= '\u202e') && !(c >= '\u2066' && c <= '\u2069')).ToArray()).Trim().TrimEnd('.', ' ');
    if (n.Length > 150) n = n.Substring(0, 150).Trim(); return Odd.IsMatch(n) ? "_" + n : n;
  }
  public static object Make(string dir, string name) {
    string n = Clean(name); if (n == "" || !Path.IsPathRooted(dir) || !Directory.Exists(dir) || Closed(dir)) return new { error = "name" };
    string p = Path.Combine(dir, n); try { bool was = Directory.Exists(p); if (File.Exists(p)) return new { error = "name" }; Directory.CreateDirectory(p); return new { p = p, was = was }; } catch (Exception) { return new { error = "closed" }; }
  }
  public static MatJob Job(string dir, string name) {
    if (Program.Mock && !Path.GetFullPath(dir).StartsWith(Program.Data, StringComparison.OrdinalIgnoreCase)) return null;
    return Path.IsPathRooted(dir) && Directory.Exists(dir) && !Closed(dir) ? new MatJob { Dir = Path.GetFullPath(dir), Name = Clean(name) } : null;
  }

  // ---- where he has just been: windows open now, folders Windows says he opened lately or opens a lot, and what he saved to from here
  public static Task<object> Recent(List<KeyValuePair<string, DateTime>> mine) {
    TaskCompletionSource<object> done = new TaskCompletionSource<object>();
    Thread t = new Thread(() => {
      List<string> open = new List<string>(), often = new List<string>(); List<KeyValuePair<string, DateTime>> late = new List<KeyValuePair<string, DateTime>>(mine);
      if (!Program.Mock) {
        try { dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
          try { foreach (dynamic w in sh.Windows()) try { open.Add((string)w.Document.Folder.Self.Path); } catch { } } catch { }
          try { foreach (dynamic i in sh.NameSpace("shell:::{3936E9E4-D92C-4EEE-A85A-BC16D5EA0819}").Items()) try { often.Add((string)i.Path); } catch { } } catch { }
        } catch { }
        try { dynamic ws = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
          foreach (FileInfo f in new DirectoryInfo(Environment.GetFolderPath(Environment.SpecialFolder.Recent)).GetFiles("*.lnk").OrderByDescending(f => f.LastWriteTimeUtc).Take(120))
            try { string p = (string)ws.CreateShortcut(f.FullName).TargetPath; if (!string.IsNullOrEmpty(p)) late.Add(new KeyValuePair<string, DateTime>(p, f.LastWriteTimeUtc)); } catch { }
        } catch { }
      }
      List<object> r = new List<object>(); HashSet<string> seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
      Action<string, string> add = (p, tag) => { // a folder on another machine is left out: asking for it can hang
        try { p = (p ?? "").TrimEnd('\\'); if (p.Length < 4 || p[1] != ':' || r.Count >= 30 || seen.Contains(p) || !Directory.Exists(p) || Closed(p)) return; seen.Add(p); r.Add(new { p = p, n = Name(p), up = Up(p), tag = tag }); } catch { }
      };
      foreach (string p in open) add(p, "open");
      foreach (var x in late.OrderByDescending(x => x.Value).Take(60)) { if (r.Count >= 18) break; add(x.Key, often.Contains(x.Key, StringComparer.OrdinalIgnoreCase) ? "often" : ""); }
      foreach (string p in often) add(p, "often");
      done.TrySetResult(r);
    }) { IsBackground = true };
    t.SetApartmentState(ApartmentState.STA); t.Start();
    Task.Delay(6000).ContinueWith(x => done.TrySetResult(new object[0])); return done.Task;
  }

  // ---- small pictures, the ones Windows itself shows. A file that is only in the cloud is never asked for: that would download it
  [StructLayout(LayoutKind.Sequential)] struct SIZE { public int W, H; }
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IFactory { [PreserveSig] int GetImage(SIZE s, int flags, out IntPtr bmp); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName(string p, IntPtr ctx, [MarshalAs(UnmanagedType.LPStruct)] Guid iid, [MarshalAs(UnmanagedType.Interface)] out IFactory f);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
  static readonly Regex Pics = new Regex(@"\.(jpe?g|png|webp|gif|bmp|tiff?|heic|avif|mp4|mov|m4v|mkv|avi|webm|psd|ai|pdf|svg)$", RegexOptions.IgnoreCase);
  public static string Thumb(string p) {
    IntPtr h = IntPtr.Zero;
    try {
      if (!Pics.IsMatch(p) || !File.Exists(p) || ((int)File.GetAttributes(p) & 0x441000) != 0) return "";
      IFactory f; SHCreateItemFromParsingName(p, IntPtr.Zero, typeof(IFactory).GUID, out f);
      int hr = f.GetImage(new SIZE { W = 256, H = 256 }, 8 | 1, out h); Marshal.ReleaseComObject(f); if (hr != 0 || h == IntPtr.Zero) return ""; // 8: a real picture or nothing, never the file's icon
      using (Bitmap b = Image.FromHbitmap(h)) using (MemoryStream m = new MemoryStream()) { b.Save(m, ImageFormat.Jpeg); return "data:image/jpeg;base64," + Convert.ToBase64String(m.ToArray()); }
    } catch { return ""; } finally { if (h != IntPtr.Zero) DeleteObject(h); }
  }
}
