@echo off
rem Builds Fisherman.exe with the C# compiler that ships with Windows. Nothing to install. Quit the running one first (tray icon, last item).
set N=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319
cd /d "%~dp0"
"%N%\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /utf8output /codepage:65001 /win32icon:fisherman.ico /win32manifest:app.manifest /out:Fisherman.exe /r:Microsoft.Web.WebView2.Core.dll /r:System.Windows.Forms.dll,System.Drawing.dll,System.Web.Extensions.dll,System.Core.dll,Microsoft.CSharp.dll src\Program.cs src\Shell.cs src\Windows.cs src\First.cs src\Bubbles.cs src\Exports.cs src\Link.cs src\Material.cs src\Files.cs src\Edits.cs src\Native.cs
