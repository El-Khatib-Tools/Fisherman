using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

// The newest finished videos in the folders the user chose (and the ones Premiere / After Effects are exporting to), and the newest downloads.
// A video counts only when it is whole: nobody is writing to it any more and it has stopped growing.
static class Exports {
  static readonly Regex Video = new Regex(@"\.(mp4|mov|m4v|mxf|webm|mkv|avi)$", RegexOptions.IgnoreCase);
  static readonly Regex Half = new Regex(@"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.\w+$|^[~.]|\._\d+_\.", RegexOptions.IgnoreCase); // pieces an encoder keeps beside the real file
  static readonly Dictionary<string, string> ids = new Dictionary<string, string>();
  static readonly DateTime Zero = new DateTime(1970, 1, 1);
  public static string Id(string path) {
    using (MD5 m = MD5.Create()) { string id = BitConverter.ToString(m.ComputeHash(Encoding.UTF8.GetBytes(path.ToLowerInvariant()))).Replace("-", ""); lock (ids) ids[id] = path; return id; }
  }
  public static string PathOf(string id) { string p; lock (ids) return id != null && ids.TryGetValue(id, out p) ? p : null; }
  public static bool IsVideo(string p) { return Video.IsMatch(p); }
  // a file or folder that only lives in the cloud is never touched: reading it would download it
  static bool Here(FileSystemInfo f) { int a = (int)f.Attributes; return (a & 0x1000) == 0 && (a & 0x400000) == 0 && (a & 0x40000) == 0; }

  // ---- is it whole?
  class Seen { public long Size; public DateTime Since; }
  static readonly Dictionary<string, Seen> sizes = new Dictionary<string, Seen>(StringComparer.OrdinalIgnoreCase);
  public static bool Whole(FileInfo f) {
    if (f.Length == 0) return false; DateTime now = DateTime.UtcNow; if ((now - f.LastWriteTimeUtc).TotalMinutes > 10) return true;
    Seen s; lock (sizes) { if (sizes.Count > 2000) sizes.Clear(); if (!sizes.TryGetValue(f.FullName, out s) || s.Size != f.Length) { sizes[f.FullName] = s = new Seen { Size = f.Length, Since = now }; } }
    if ((now - s.Since).TotalSeconds < 3 && (now - f.LastWriteTimeUtc).TotalSeconds < 20) return false;
    try { using (new FileStream(f.FullName, FileMode.Open, FileAccess.Read, FileShare.Read)) return true; } catch (IOException) { return false; } catch { return true; } // while someone writes, this door is closed
  }

  static object Row(FileInfo f, string project, DateTime t) { return new Dictionary<string, object> { { "id", Id(f.FullName) }, { "name", f.Name }, { "project", project }, { "size", f.Length }, { "t", (long)(t - Zero).TotalMilliseconds } }; }
  static readonly HashSet<string> dull = new HashSet<string>("export exports output outputs render renders video videos premiere after effects".Split(' '), StringComparer.OrdinalIgnoreCase);
  static string Project(FileInfo f) { DirectoryInfo d = f.Directory; for (int i = 0; i < 3 && d.Parent != null && d.Parent.Parent != null && (dull.Contains(d.Name) || d.Name.Equals("After Effects", StringComparison.OrdinalIgnoreCase)); i++) d = d.Parent; return d.Name; }

  // every video under a folder: a few levels down, with a limit, so a whole drive chosen by mistake does not hang anything
  static void Walk(DirectoryInfo d, int deep, ref int left, Dictionary<string, FileInfo> all) {
    if (left <= 0) return; FileSystemInfo[] l; try { l = d.GetFileSystemInfos(); } catch { return; }
    foreach (FileSystemInfo x in l) {
      if (--left <= 0) return; int a = (int)x.Attributes; if ((a & 6) != 0 || !Here(x)) continue;
      if ((a & 16) == 0) { if (Video.IsMatch(x.Name) && !Half.IsMatch(x.Name)) all[x.FullName] = (FileInfo)x; }
      else if (deep > 0 && (a & 0x400) == 0 && !x.Name.EndsWith(".PRV", StringComparison.OrdinalIgnoreCase) && !x.Name.StartsWith("Adobe ") && x.Name != "node_modules") Walk((DirectoryInfo)x, deep - 1, ref left, all);
    }
  }
  public static Dictionary<string, FileInfo> Find(IEnumerable<string> deep, IEnumerable<string> flat) {
    Dictionary<string, FileInfo> all = new Dictionary<string, FileInfo>(StringComparer.OrdinalIgnoreCase);
    foreach (string f in deep) try { DirectoryInfo d = new DirectoryInfo(f); int left = 30000; if (d.Exists && Here(d)) Walk(d, 5, ref left, all); } catch { }
    foreach (string f in flat) try { DirectoryInfo d = new DirectoryInfo(f); int left = 4000; if (d.Exists && Here(d)) Walk(d, 0, ref left, all); } catch { }
    return all;
  }
  static string[] near = new string[0]; // the folders the newest videos were found in: the next export most likely lands there
  public static string[] Near() { return near; }
  // list: whole videos, the newest first. busy: the ones being written right now
  public static object Latest(string[] deep, string[] flat, int max) {
    List<object> list = new List<object>(), busy = new List<object>();
    List<FileInfo> found = Find(deep, flat).Values.ToList();
    foreach (FileInfo f in found.OrderByDescending(f => f.LastWriteTimeUtc)) {
      if (list.Count >= max) break; f.Refresh(); if (!f.Exists) continue;
      if (Whole(f)) list.Add(Row(f, Project(f), f.LastWriteTimeUtc)); else if ((DateTime.UtcNow - f.LastWriteTimeUtc).TotalMinutes < 10) busy.Add(Row(f, Project(f), f.LastWriteTimeUtc));
    }
    near = found.OrderByDescending(f => f.LastWriteTimeUtc).Select(f => f.DirectoryName).Distinct(StringComparer.OrdinalIgnoreCase).Take(12).ToArray();
    return new { list = list, busy = busy, any = deep.Length + flat.Length > 0 };
  }

  // ---- what came down lately, from one folder or more
  static readonly Regex Part = new Regex(@"\.(crdownload|part|tmp|download|partial|opdownload)$|^~|^\.|^desktop\.ini$", RegexOptions.IgnoreCase);
  static DateTime Came(FileInfo f) { return f.CreationTimeUtc > f.LastWriteTimeUtc ? f.CreationTimeUtc : f.LastWriteTimeUtc; } // a browser may keep the site's own date on the file
  public static List<object> Downloads(string[] dirs, int max) {
    Dictionary<string, FileInfo> all = new Dictionary<string, FileInfo>(StringComparer.OrdinalIgnoreCase);
    foreach (string dir in dirs) try {
      DirectoryInfo d = new DirectoryInfo(dir); if (!d.Exists) continue;
      foreach (FileInfo f in d.GetFiles()) if (!Part.IsMatch(f.Name) && f.Length > 0 && Here(f) && (f.Attributes & FileAttributes.Hidden) == 0 && !File.Exists(f.FullName + ".part")) all[f.FullName] = f;
    } catch { }
    return all.Values.OrderByDescending(Came).Take(max).Select(f => Row(f, Path.GetFileName(f.DirectoryName), Came(f))).ToList();
  }
}
