using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

// The clients' edits: one file on this PC for each WhatsApp account, with the voice messages that belong to them beside it.
static class Edits {
  static string own = ""; // "" = the first file, the one that belongs to the first account
  public static void Of(string mark, string first) { lock (gate) own = mark == first ? "" : mark; }
  static string FileOf { get { return Path.Combine(Program.Data, own == "" ? "edits.json" : "edits-" + own + ".json"); } }
  static string Voices { get { return Path.Combine(Program.Data, "voices", own == "" ? "first" : own); } }
  static readonly object gate = new object();

  public static string Load() {
    lock (gate) foreach (string f in new[] { FileOf, FileOf + ".old" }) try { if (File.Exists(f)) { string s = File.ReadAllText(f, Encoding.UTF8); if (s.TrimStart().StartsWith("{") && s.TrimEnd().EndsWith("}")) return s; File.Copy(f, FileOf + ".bad-" + DateTime.Now.ToString("yyyyMMdd-HHmmss")); } } catch (Exception e) { Program.Log("edits load " + e.Message); return null; }
    return "";
  }
  // written beside it first, then put in its place: a cut in the middle never loses the list
  public static bool Save(string s) {
    if (s == null || !s.StartsWith("{") || !s.EndsWith("}")) return false;
    lock (gate) {
      string t = FileOf + ".new"; File.WriteAllText(t, s, new UTF8Encoding(false));
      for (int i = 0; ; i++) try { if (File.Exists(FileOf)) File.Replace(t, FileOf, FileOf + ".old"); else File.Move(t, FileOf); return true; } catch (IOException) { if (i > 14) throw; Thread.Sleep(100); }
    }
  }

  // ---- a voice message kept inside an edit
  static string VoiceOf(string id) { if (!Regex.IsMatch(id ?? "", "^[a-z0-9]{6,30}$")) throw new ArgumentException("voice id"); return Path.Combine(Voices, id + ".ogg"); }
  public static bool Keep(string id, string b64) { byte[] b = Convert.FromBase64String(b64); if (b.Length == 0 || b.Length > 60 << 20) return false; lock (gate) { string f = VoiceOf(id); Directory.CreateDirectory(Voices); File.WriteAllBytes(f, b); } return true; }
  public static string Voice(string id) { lock (gate) { string f = VoiceOf(id); return File.Exists(f) ? Convert.ToBase64String(File.ReadAllBytes(f)) : ""; } }
  // voices whose edit was deleted go with it, at the next start
  public static int Sweep(string[] ids) {
    lock (gate) { if (!Directory.Exists(Voices)) return 0; string[] gone = Directory.GetFiles(Voices, "*.ogg").Where(f => !ids.Contains(Path.GetFileNameWithoutExtension(f))).ToArray(); foreach (string f in gone) try { File.Delete(f); } catch { } return gone.Length; }
  }
}
