# Builds dist\PressForge\PressForge.exe. SPDX-License-Identifier: AGPL-3.0-only
# Usage: powershell -ExecutionPolicy Bypass -File tools\build.ps1 [-ElectronZip path\to\electron-v45.8.2-win32-x64.zip] [-Iscc path\to\ISCC.exe]
# With -Iscc (from Inno Setup 7), it also makes dist\PressForge-Setup-<version>.exe.
param([string]$ElectronZip, [string]$Iscc)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$version = '45.8.2'; $sha = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
$root = Split-Path $PSScriptRoot; $dist = Join-Path $root 'dist'; $out = Join-Path $dist 'PressForge'
if (-not $ElectronZip) {
  $ElectronZip = Join-Path $dist "electron-v$version-win32-x64.zip"; New-Item -ItemType Directory -Force $dist | Out-Null
  if (-not (Test-Path $ElectronZip)) { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest "https://github.com/electron/electron/releases/download/v$version/electron-v$version-win32-x64.zip" -OutFile $ElectronZip -UseBasicParsing }
}
if ((Get-FileHash $ElectronZip -Algorithm SHA256).Hash -ne $sha) { throw 'The Electron download does not match its published checksum.' }
& (Join-Path $PSScriptRoot 'get-ai.ps1')
if (Test-Path $out) {
  if (-not (Test-Path (Join-Path $out 'PressForge.exe'))) { throw "$out exists but is not a PressForge build. Move it away first." }
  Remove-Item $out -Recurse -Force
}
New-Item -ItemType Directory -Force $out | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($ElectronZip, $out)
Rename-Item (Join-Path $out 'electron.exe') 'PressForge.exe'; Rename-Item (Join-Path $out 'LICENSE') 'LICENSE.electron.txt'
Remove-Item (Join-Path $out 'resources\default_app.asar')
$app = Join-Path $out 'resources\app'; New-Item -ItemType Directory $app, "$app\desktop" | Out-Null
Copy-Item (Join-Path $root 'app') $app -Recurse; Copy-Item (Join-Path $root 'package.json') $app
# Every program file, but not the tests: a list written by hand once missed a new file.
Get-ChildItem (Join-Path $root "desktop") -Filter *.cjs | Where-Object { $_.Name -notmatch "(^|-)(test|stub)\.cjs$" } | Copy-Item -Destination "$app\desktop"
foreach ($f in 'LICENSE', 'NOTICE.md', 'README.md') { Copy-Item (Join-Path $root $f) $app; Copy-Item (Join-Path $root $f) $out }

# Give the program its own icon, name and version, as shown by Windows.
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Text; using System.Runtime.InteropServices;
public static class Brand {
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr BeginUpdateResource(string f, bool del);
  [DllImport("kernel32", SetLastError = true)] static extern bool UpdateResource(IntPtr h, IntPtr type, IntPtr name, ushort lang, byte[] d, int n);
  [DllImport("kernel32", SetLastError = true)] static extern bool EndUpdateResource(IntPtr h, bool discard);
  static byte[] Block(string key, byte[] val, int valLen, short type, params byte[][] kids) {
    var m = new MemoryStream(); var w = new BinaryWriter(m); w.Write((short)0); w.Write((short)valLen); w.Write(type); w.Write(Encoding.Unicode.GetBytes(key + "\0"));
    while (m.Length % 4 != 0) w.Write((byte)0); if (val != null) w.Write(val); foreach (var k in kids) { while (m.Length % 4 != 0) w.Write((byte)0); w.Write(k); }
    w.Flush(); var r = m.ToArray(); r[0] = (byte)r.Length; r[1] = (byte)(r.Length >> 8); return r; }
  static byte[] Str(string k, string v) { return Block(k, Encoding.Unicode.GetBytes(v + "\0"), v.Length + 1, 1); }
  public static void Apply(string exe, string ico, int a, int b, int c) {
    var d = File.ReadAllBytes(ico); int n = BitConverter.ToUInt16(d, 4); var h = BeginUpdateResource(exe, false); if (h == IntPtr.Zero) throw new Exception("Could not open the program file: " + Marshal.GetLastWin32Error());
    var g = new MemoryStream(); var w = new BinaryWriter(g); w.Write((short)0); w.Write((short)1); w.Write((short)n); bool ok = true;
    for (int i = 0; i < n; i++) { int o = 6 + 16 * i, len = BitConverter.ToInt32(d, o + 8), at = BitConverter.ToInt32(d, o + 12); var img = new byte[len]; Array.Copy(d, at, img, 0, len); w.Write(d, o, 12); w.Write((short)(i + 1)); ok &= UpdateResource(h, (IntPtr)3, (IntPtr)(i + 1), 1033, img, len); }
    w.Flush(); var gb = g.ToArray(); ok &= UpdateResource(h, (IntPtr)14, (IntPtr)1, 1033, gb, gb.Length);
    var f = new MemoryStream(); var x = new BinaryWriter(f); x.Write(0xFEEF04BDu); x.Write(0x10000); for (int i = 0; i < 2; i++) { x.Write((a << 16) | b); x.Write(c << 16); } x.Write(0x3f); x.Write(0); x.Write(0x40004); x.Write(1); x.Write(0); x.Write(0L); x.Flush(); string v = a + "." + b + "." + c;
    var info = Block("VS_VERSION_INFO", f.ToArray(), 52, 0, Block("StringFileInfo", null, 0, 1, Block("040904b0", null, 0, 1, Str("CompanyName", "PressForge contributors"), Str("FileDescription", "PressForge"), Str("FileVersion", v), Str("InternalName", "PressForge"), Str("LegalCopyright", "PressForge contributors, AGPL-3.0"), Str("OriginalFilename", "PressForge.exe"), Str("ProductName", "PressForge"), Str("ProductVersion", v))), Block("VarFileInfo", null, 0, 1, Block("Translation", new byte[] { 9, 4, 0xb0, 4 }, 4, 0)));
    ok &= UpdateResource(h, (IntPtr)16, (IntPtr)1, 1033, info, info.Length); if (!EndUpdateResource(h, !ok) || !ok) throw new Exception("Could not write the icon and version: " + Marshal.GetLastWin32Error()); }
}
'@
$v = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version.Split('.')
[Brand]::Apply((Join-Path $out 'PressForge.exe'), (Join-Path $root 'app\icons\pressforge.ico'), [int]$v[0], [int]$v[1], [int]$v[2])
$mb = [math]::Round((Get-ChildItem $out -Recurse -File | Measure-Object Length -Sum).Sum / 1MB); "Built $out ($mb MB)"
if ($Iscc) { & $Iscc /Qp "/DPFVersion=$($v -join '.')" (Join-Path $PSScriptRoot 'pressforge.iss'); if ($LASTEXITCODE) { throw 'The setup program could not be made.' }; Get-ChildItem $dist -Filter 'PressForge-Setup-*.exe' | ForEach-Object { "Built $($_.FullName) ($([math]::Round($_.Length / 1MB)) MB)" } }
