# Installs PressForge for the current Windows user. No administrator rights needed. SPDX-License-Identifier: AGPL-3.0-only
$ErrorActionPreference = 'Stop'; $src = $PSScriptRoot; $dst = Join-Path $env:LOCALAPPDATA 'Programs\PressForge'; $exe = Join-Path $dst 'PressForge.exe'
if (-not (Test-Path "$src\PressForge.exe")) { throw 'Run this from the PressForge folder that holds PressForge.exe.' }
if (Get-Process PressForge -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) { throw 'PressForge is running. Close it first.' }
if ($src -ne $dst) {
  if (Test-Path $dst) { if (-not (Test-Path $exe)) { throw "$dst exists but is not PressForge." }; Remove-Item $dst -Recurse -Force }
  New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null; Copy-Item $src $dst -Recurse
}
$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) 'PressForge.lnk')); $s.TargetPath = $exe; $s.Description = 'Page layout, opens Publisher files'; $s.Save()
$c = 'HKCU:\Software\Classes'
foreach ($t in @(@('PressForge.pforge', 'PressForge design'), @('PressForge.pub', 'Publisher file'))) { New-Item "$c\$($t[0])\shell\open\command" -Force | Out-Null; Set-Item "$c\$($t[0])" $t[1]; New-Item "$c\$($t[0])\DefaultIcon" -Force | Out-Null; Set-Item "$c\$($t[0])\DefaultIcon" "`"$exe`",0"; Set-Item "$c\$($t[0])\shell\open\command" "`"$exe`" `"%1`"" }
# .pforge belongs to PressForge. For .pub it is only added to "Open with", so the current choice stays.
foreach ($e in 'pforge', 'pub') { New-Item "$c\.$e\OpenWithProgids" -Force | Out-Null; New-ItemProperty "$c\.$e\OpenWithProgids" "PressForge.$e" -Value '' -Force | Out-Null }
Set-Item "$c\.pforge" 'PressForge.pforge'
$u = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PressForge'; New-Item $u -Force | Out-Null
$p = @{ DisplayName = 'PressForge'; DisplayIcon = $exe; DisplayVersion = (Get-Item $exe).VersionInfo.ProductVersion; Publisher = 'PressForge contributors'; InstallLocation = $dst; UninstallString = "powershell -NoProfile -ExecutionPolicy Bypass -File `"$dst\uninstall.ps1`"" }
foreach ($k in $p.Keys) { New-ItemProperty $u $k -Value $p[$k] -Force | Out-Null }
Add-Type -Name N -Namespace W -MemberDefinition '[DllImport("shell32")] public static extern void SHChangeNotify(int e, int f, IntPtr a, IntPtr b);'; [W.N]::SHChangeNotify(0x8000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
"PressForge is installed. Find it in the Start menu, or right-click a .pub file and choose Open with."
