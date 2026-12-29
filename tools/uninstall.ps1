# Removes PressForge for the current Windows user. Your documents stay. SPDX-License-Identifier: AGPL-3.0-only
$dst = Join-Path $env:LOCALAPPDATA 'Programs\PressForge'; $exe = Join-Path $dst 'PressForge.exe'
if (Get-Process PressForge -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) { throw 'PressForge is running. Close it first.' }
$c = 'HKCU:\Software\Classes'; foreach ($e in 'pforge', 'pub') { Remove-Item "$c\PressForge.$e" -Recurse -ErrorAction SilentlyContinue; Remove-ItemProperty "$c\.$e\OpenWithProgids" "PressForge.$e" -ErrorAction SilentlyContinue }
if ((Get-Item "$c\.pforge" -ErrorAction SilentlyContinue).GetValue('') -eq 'PressForge.pforge') { Remove-Item "$c\.pforge" -Recurse }
Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PressForge' -Recurse -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) 'PressForge.lnk') -ErrorAction SilentlyContinue
if (Test-Path $exe) { Remove-Item $dst -Recurse -Force }
"PressForge is removed. Recovery copies and settings are in $env:APPDATA\PressForge. Delete that folder too if you do not need them."
