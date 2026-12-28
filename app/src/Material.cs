using System;
using System.Collections.Generic;
using System.IO;

// A file from a chat, on its way to the folder the user chose in the "save as" window.
class MatJob { public string Dir, Name; }

static class Material {
  static string Free(string p) { string d = Path.GetDirectoryName(p), n = Path.GetFileNameWithoutExtension(p), e = Path.GetExtension(p); for (int i = 2; File.Exists(p) || Directory.Exists(p); i++) p = Path.Combine(d, n + " (" + i + ")" + e); return p; }
  // it may get a new name; the kind of file always stays the one that came, and nothing is ever written over
  public static Dictionary<string, object> Put(MatJob j, string file) {
    string to = Free(Path.Combine(j.Dir, string.IsNullOrEmpty(j.Name) ? Path.GetFileName(file) : j.Name + Path.GetExtension(file))); File.Move(file, to);
    return new Dictionary<string, object> { { "path", to }, { "name", Path.GetFileName(to) }, { "size", new FileInfo(to).Length } };
  }
}
