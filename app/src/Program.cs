using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Reflection;
using System.Runtime.Versioning;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle(Program.Name)]
[assembly: AssemblyProduct(Program.Name)]
[assembly: AssemblyVersion("1.0.1.0")]
[assembly: TargetFramework(".NETFramework,Version=v4.7.2")]

static class Program {
  public const string Name = "Fisherman", Version = "1.0.1"; // the name everywhere: windows, tray, folders, the start-up entry
  public static string Home, Data; public static bool Mock, Arabic; public static string T(string ar, string en) { return Arabic ? ar : en; } public static string[] Again; // opened once more while it was still closing
  public static void Log(string s) {
    try { string f = Path.Combine(Data, "log.txt"); if (File.Exists(f) && new FileInfo(f).Length > 500000) File.Delete(f); File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + s + "\r\n"); } catch { }
  }
  [STAThread] static void Main(string[] args) {
    Home = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
    Mock = args.Contains("--mock");
    Data = Mock ? Path.Combine(Path.GetDirectoryName(Home), "data-test") : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Name);
    Directory.CreateDirectory(Data);
    string pipe = Name + (Mock ? "Test" : "") + Environment.UserName;
    bool first; using (Mutex m = new Mutex(true, "Local\\" + pipe, out first)) {
      if (!first) { Tell(pipe, args); return; }
      if (args.Contains("--quit")) return; // nothing is running: nothing to do
      AppDomain.CurrentDomain.UnhandledException += (s, e) => Log("CRASH " + e.ExceptionObject);
      Application.ThreadException += (s, e) => Log("ERROR " + e.Exception);
      Native.SetCurrentProcessExplicitAppUserModelID(Name + ".App" + (Mock ? ".Test" : ""));
      Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
      Shell shell = new Shell(args);
      Thread t = new Thread(() => Listen(pipe, shell)); t.IsBackground = true; t.Start();
      Application.Run();
      GC.KeepAlive(m); m.ReleaseMutex();
    }
    if (Again != null) System.Diagnostics.Process.Start(Assembly.GetExecutingAssembly().Location, string.Join(" ", Again.Select(x => "\"" + x + "\"").ToArray()));
  }
  static void Tell(string pipe, string[] args) {
    try { using (NamedPipeClientStream c = new NamedPipeClientStream(".", pipe, PipeDirection.Out)) { c.Connect(4000); byte[] b = Encoding.UTF8.GetBytes(string.Join("\n", args)); c.Write(b, 0, b.Length); } } catch (Exception e) { Log("tell " + e.Message); }
  }
  static void Listen(string pipe, Shell shell) {
    // only this Windows user may talk to the program
    PipeSecurity sec = new PipeSecurity();
    sec.AddAccessRule(new PipeAccessRule(System.Security.Principal.WindowsIdentity.GetCurrent().User, PipeAccessRights.FullControl, System.Security.AccessControl.AccessControlType.Allow));
    while (true) try {
      using (NamedPipeServerStream s = new NamedPipeServerStream(pipe, PipeDirection.In, 1, PipeTransmissionMode.Byte, PipeOptions.None, 4096, 4096, sec)) {
        s.WaitForConnection();
        using (StreamReader r = new StreamReader(s, Encoding.UTF8)) { string[] a = r.ReadToEnd().Split(new[] { '\n' }, StringSplitOptions.RemoveEmptyEntries); shell.Main.BeginInvoke((Action)(() => shell.Args(a, true))); }
      }
    } catch (Exception e) { Log("pipe " + e.Message); Thread.Sleep(500); }
  }
}
