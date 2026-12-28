using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// The link with Premiere Pro and After Effects. A tiny add-on with no window runs inside them and writes one small note on this PC:
// which project is open and which folder it exports to. Nothing is sent anywhere and no port is opened. The program reads the note,
// watches that folder, and says "ready" only when the file itself is finished.
static class Link {
  public const string Id = "app.fisherman.exportlink";
  static readonly JavaScriptSerializer js = new JavaScriptSerializer();
  static string Notes { get { return Path.Combine(Program.Data, "link"); } }
  static string Source { get { return Path.Combine(Program.Home, "adobe"); } }
  static string Target { get { return Program.Mock ? Path.Combine(Program.Data, "cep", Id) : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Adobe", "CEP", "extensions", Id); } }
  const string Debug = "PlayerDebugMode";

  // ---- are the Adobe programs on this PC, whatever drive they are on
  public static List<object> Apps() {
    if (Program.Mock) return new List<object> { new { kind = "ppro", name = "Adobe Premiere Pro 2027" }, new { kind = "ae", name = "Adobe After Effects 2027" } };
    List<object> r = new List<object>(); HashSet<string> seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    foreach (string root in new[] { @"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", @"HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall", @"HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall" }) try {
      using (Microsoft.Win32.RegistryKey k = (root.StartsWith("HKLM") ? Microsoft.Win32.Registry.LocalMachine : Microsoft.Win32.Registry.CurrentUser).OpenSubKey(root.Substring(5))) if (k != null) foreach (string s in k.GetSubKeyNames()) using (Microsoft.Win32.RegistryKey x = k.OpenSubKey(s)) {
        string n = x == null ? "" : Convert.ToString(x.GetValue("DisplayName")); Match m = Regex.Match(n, @"^Adobe (Premiere Pro|After Effects)\b"); if (m.Success && seen.Add(n)) r.Add(new { kind = m.Groups[1].Value == "Premiere Pro" ? "ppro" : "ae", name = n });
      }
    } catch { }
    return r;
  }
  public static bool Installed { get { return File.Exists(Path.Combine(Target, "CSXS", "manifest.xml")); } }

  // puts the add-on in the folder Adobe keeps for them (this user only) and allows add-ons without a paid signature
  public static object Install() {
    try {
      foreach (string f in Directory.GetFiles(Source, "*", SearchOption.AllDirectories)) { string to = Path.Combine(Target, f.Substring(Source.Length + 1)); Directory.CreateDirectory(Path.GetDirectoryName(to)); File.Copy(f, to, true); }
      Directory.CreateDirectory(Notes); File.WriteAllText(Path.Combine(Target, "where.json"), js.Serialize(new { folder = Notes }), new UTF8Encoding(false));
      if (!Program.Mock) for (int v = 9; v <= 14; v++) using (Microsoft.Win32.RegistryKey k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Adobe\CSXS." + v)) {
        if (Convert.ToString(k.GetValue(Debug)) == "1") continue; string mark = Path.Combine(Notes, "csxs-" + v); File.WriteAllText(mark, Convert.ToString(k.GetValue(Debug)) ?? ""); k.SetValue(Debug, "1", Microsoft.Win32.RegistryValueKind.String); // written down, so taking the add-on out puts it back
      }
      Program.Log("link installed"); return new { ok = true };
    } catch (Exception e) { Program.Log("link install " + e.Message); return new { ok = false, why = e is UnauthorizedAccessException || e is IOException ? "closed" : "" }; }
  }
  public static object Remove() {
    try {
      if (Directory.Exists(Target) && File.Exists(Path.Combine(Target, "where.json"))) Directory.Delete(Target, true); // only a folder this program made
      if (!Program.Mock && Directory.Exists(Notes)) foreach (string m in Directory.GetFiles(Notes, "csxs-*")) { using (Microsoft.Win32.RegistryKey k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Adobe\CSXS." + Path.GetFileName(m).Substring(5), true)) if (k != null) { string was = File.ReadAllText(m); if (was == "") k.DeleteValue(Debug, false); else k.SetValue(Debug, was, Microsoft.Win32.RegistryValueKind.String); } File.Delete(m); }
      Program.Log("link removed"); return new { ok = true };
    } catch (Exception e) { Program.Log("link remove " + e.Message); return new { ok = false, why = "closed" }; }
  }

  // ---- the notes
  public class Note { public string App, Project; public string[] Folders; public bool Alive; }
  public static List<Note> Read() {
    List<Note> r = new List<Note>(); if (!Directory.Exists(Notes)) return r;
    foreach (string f in new[] { "ppro.json", "ae.json" }) try {
      FileInfo i = new FileInfo(Path.Combine(Notes, f)); if (!i.Exists || i.Length > 200000) continue; string s; using (StreamReader t = new StreamReader(new FileStream(i.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete), Encoding.UTF8)) s = t.ReadToEnd();
      Dictionary<string, object> d = js.Deserialize<Dictionary<string, object>>(s); object v; if (d == null) continue;
      string[] dirs = d.TryGetValue("folders", out v) && v is System.Collections.IList ? ((System.Collections.IList)v).Cast<object>().Select(Convert.ToString).Where(Good).Distinct(StringComparer.OrdinalIgnoreCase).Take(12).ToArray() : new string[0];
      r.Add(new Note { App = f == "ppro.json" ? "ppro" : "ae", Project = d.TryGetValue("project", out v) ? Convert.ToString(v) : "", Folders = dirs, Alive = (DateTime.UtcNow - i.LastWriteTimeUtc).TotalSeconds < 25 });
    } catch { }
    return r;
  }
  static bool Good(string p) { try { return p.Length > 3 && p[1] == ':' && Path.IsPathRooted(p) && Directory.Exists(p); } catch { return false; } }

  // ---- called every few seconds: tells about a video that was being written and is whole now
  static readonly Dictionary<string, bool> growing = new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase); static bool first = true; static DateTime born = DateTime.UtcNow;
  static readonly HashSet<string> told = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  public class Step { public List<object> Started = new List<object>(), Done = new List<object>(); }
  public static Step Look(IEnumerable<string> folders) {
    Step s = new Step(); Dictionary<string, FileInfo> all = Exports.Find(new string[0], folders);
    foreach (FileInfo f in all.Values) {
      if ((DateTime.UtcNow - f.LastWriteTimeUtc).TotalMinutes > 10 && !growing.ContainsKey(f.FullName)) continue; f.Refresh(); if (!f.Exists) { growing.Remove(f.FullName); continue; }
      bool whole = Exports.Whole(f); object row = new { id = Exports.Id(f.FullName), name = f.Name, project = f.Directory.Name };
      if (!whole) { if (!growing.ContainsKey(f.FullName)) { growing[f.FullName] = true; told.Remove(f.FullName); if (!first) s.Started.Add(row); } }
      else if (growing.Remove(f.FullName) || (!first && f.LastWriteTimeUtc > born && !told.Contains(f.FullName))) { if (told.Add(f.FullName)) s.Done.Add(row); }
      else told.Add(f.FullName);
    }
    first = false; return s;
  }
}
