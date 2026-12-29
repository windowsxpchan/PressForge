; The PressForge setup program, for Inno Setup 7. Built by tools\build.ps1 -Iscc. SPDX-License-Identifier: AGPL-3.0-only
#define Src "..\dist\PressForge"
#ifndef PFVersion
  #error Build this with tools\build.ps1 -Iscc, which passes the version.
#endif

[Setup]
AppId=PressForge
AppName=PressForge
AppVersion={#PFVersion}
AppVerName=PressForge {#PFVersion}
AppPublisher=PressForge contributors
AppPublisherURL=https://github.com/windowsxpchan/PressForge
AppSupportURL=https://github.com/windowsxpchan/PressForge/issues
AppUpdatesURL=https://github.com/windowsxpchan/PressForge/releases
VersionInfoVersion={#PFVersion}
DefaultDirName={localappdata}\Programs\PressForge
DisableDirPage=no
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\dist
OutputBaseFilename=PressForge-Setup-{#PFVersion}
Compression=lzma2/max
SolidCompression=yes
LZMAUseSeparateProcess=yes
WizardStyle=modern dynamic
WizardImageFile=setup\side.png
WizardSmallImageFile=setup\small.png
SetupIconFile=..\app\icons\pressforge.ico
UninstallDisplayIcon={app}\PressForge.exe
UninstallDisplayName=PressForge
ChangesAssociations=yes
CloseApplications=no
RestartIfNeededByRun=no

[Messages]
WelcomeLabel2=This will install [name/ver] for your Windows account. No administrator rights are needed.%n%nPressForge makes flyers, cards, calendars and more, and opens Microsoft Publisher files.
FinishedLabel=PressForge is installed. To open a Publisher file with it, right-click the file and choose Open with.

[Tasks]
Name: desktopicon; Description: "Put a shortcut on the desktop"; Flags: unchecked
Name: pubfiles; Description: "Offer PressForge in ""Open with"" for Publisher (.pub), PDF and Illustrator (.ai) files"

[InstallDelete]
; Only what belongs to an earlier PressForge.
Type: filesandordirs; Name: "{app}\resources\app"
Type: files; Name: "{app}\install.ps1"
Type: files; Name: "{app}\uninstall.ps1"

[Files]
Source: "{#Src}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[UninstallDelete]
; The picture models that PressForge downloaded.
Type: filesandordirs; Name: "{localappdata}\PressForge\ai"
Type: dirifempty; Name: "{localappdata}\PressForge"

[Icons]
Name: "{autoprograms}\PressForge"; Filename: "{app}\PressForge.exe"; Comment: "Page layout, opens Publisher files"
Name: "{autodesktop}\PressForge"; Filename: "{app}\PressForge.exe"; Tasks: desktopicon

[Registry]
#define Cls "Software\Classes"
Root: HKCU; Subkey: "{#Cls}\PressForge.pforge"; ValueType: string; ValueData: "PressForge design"; Flags: uninsdeletekey
Root: HKCU; Subkey: "{#Cls}\PressForge.pforge\DefaultIcon"; ValueType: string; ValueData: """{app}\PressForge.exe"",0"
Root: HKCU; Subkey: "{#Cls}\PressForge.pforge\shell\open\command"; ValueType: string; ValueData: """{app}\PressForge.exe"" ""%1"""
Root: HKCU; Subkey: "{#Cls}\.pforge"; ValueType: string; ValueData: "PressForge.pforge"; Flags: uninsdeletevalue uninsdeletekeyifempty
Root: HKCU; Subkey: "{#Cls}\.pforge\OpenWithProgids"; ValueType: string; ValueName: "PressForge.pforge"; ValueData: ""; Flags: uninsdeletevalue uninsdeletekeyifempty
; For .pub it is only added to "Open with", so the current choice stays.
Root: HKCU; Subkey: "{#Cls}\PressForge.pub"; ValueType: string; ValueData: "Publisher file"; Flags: uninsdeletekey; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pub\DefaultIcon"; ValueType: string; ValueData: """{app}\PressForge.exe"",0"; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pub\shell\open\command"; ValueType: string; ValueData: """{app}\PressForge.exe"" ""%1"""; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\.pub\OpenWithProgids"; ValueType: string; ValueName: "PressForge.pub"; ValueData: ""; Flags: uninsdeletevalue; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.ai"; ValueType: string; ValueData: "Illustrator file"; Flags: uninsdeletekey; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.ai\DefaultIcon"; ValueType: string; ValueData: """{app}\PressForge.exe"",0"; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.ai\shell\open\command"; ValueType: string; ValueData: """{app}\PressForge.exe"" ""%1"""; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\.ai\OpenWithProgids"; ValueType: string; ValueName: "PressForge.ai"; ValueData: ""; Flags: uninsdeletevalue uninsdeletekeyifempty; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pdf"; ValueType: string; ValueData: "PDF"; Flags: uninsdeletekey; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pdf\DefaultIcon"; ValueType: string; ValueData: """{app}\PressForge.exe"",0"; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pdf\shell\open\command"; ValueType: string; ValueData: """{app}\PressForge.exe"" ""%1"""; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\.pdf\OpenWithProgids"; ValueType: string; ValueName: "PressForge.pdf"; ValueData: ""; Flags: uninsdeletevalue uninsdeletekeyifempty; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pptx"; ValueType: string; ValueData: "PowerPoint slideshow"; Flags: uninsdeletekey; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pptx\DefaultIcon"; ValueType: string; ValueData: """{app}\PressForge.exe"",0"; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.pptx\shell\open\command"; ValueType: string; ValueData: """{app}\PressForge.exe"" ""%1"""; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\.pptx\OpenWithProgids"; ValueType: string; ValueName: "PressForge.pptx"; ValueData: ""; Flags: uninsdeletevalue uninsdeletekeyifempty; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.ppt"; ValueType: string; ValueData: "PowerPoint 97-2003 slideshow"; Flags: uninsdeletekey; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.ppt\DefaultIcon"; ValueType: string; ValueData: """{app}\PressForge.exe"",0"; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\PressForge.ppt\shell\open\command"; ValueType: string; ValueData: """{app}\PressForge.exe"" ""%1"""; Tasks: pubfiles
Root: HKCU; Subkey: "{#Cls}\.ppt\OpenWithProgids"; ValueType: string; ValueName: "PressForge.ppt"; ValueData: ""; Flags: uninsdeletevalue uninsdeletekeyifempty; Tasks: pubfiles
; The entry that the older install script made. This setup makes its own.
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\PressForge"; ValueType: none; Flags: deletekey

[Run]
Filename: "{app}\PressForge.exe"; Description: "Open PressForge"; Flags: nowait postinstall skipifsilent
; After an update from inside the program, open it again.
Filename: "{app}\PressForge.exe"; Flags: nowait; Check: IsUpdate

[Code]
function IsUpdate: Boolean;
begin
  Result := ExpandConstant('{param:UPDATE|0}') = '1';
end;

{ Windows does not let a running program's file be opened for writing. }
function InUse(const F: String): Boolean;
var S: TFileStream;
begin
  Result := False;
  if FileExists(F) then
    try
      S := TFileStream.Create(F, fmOpenReadWrite);
      S.Free;
    except
      Result := True;
    end;
end;

{ Never closes PressForge itself, so unsaved work is safe. }
function WaitUntilClosed(const F: String; Quiet: Boolean): Boolean;
var I: Integer;
begin
  for I := 1 to 60 do begin
    if not InUse(F) then Break;
    if not Quiet then Break;
    Sleep(500);
  end;
  while InUse(F) and not Quiet do
    if MsgBox('PressForge is open. Save your work and close it, then choose Retry.', mbInformation, MB_RETRYCANCEL) <> IDRETRY then Break;
  Result := not InUse(F);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if not WaitUntilClosed(ExpandConstant('{app}\PressForge.exe'), WizardSilent) then
    Result := 'PressForge is still open. Close it, then run this setup again.';
end;

function InitializeUninstall: Boolean;
begin
  Result := WaitUntilClosed(ExpandConstant('{app}\PressForge.exe'), UninstallSilent);
end;
