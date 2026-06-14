#ifndef SourceDir
#define SourceDir "..\dist\windows-installer-staging\TF-agent"
#endif

#ifndef AppVersion
#define AppVersion "0.0.0"
#endif

#ifndef OutputDir
#define OutputDir "..\dist\installer"
#endif

#ifndef OutputBaseFilename
#define OutputBaseFilename "TF-agent-setup"
#endif

[Setup]
AppId={{6F4E6D37-9B6E-48F4-9A6F-1F1AB12F3C5A}
AppName=TF agent
AppVersion={#AppVersion}
AppPublisher=DNAL
DefaultDirName={localappdata}\TFAgent\installer
DisableDirPage=yes
DisableProgramGroupPage=yes
OutputDir={#OutputDir}
OutputBaseFilename={#OutputBaseFilename}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
SetupLogging=yes
UninstallDisplayName=TF agent Premiere extension
CloseApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "runSetupCenter"; Description: "Open TF agent setup center after install"; Flags: checkedonce
Name: "runTtsSetup"; Description: "Run optional TTS engine setup after installing"; Flags: unchecked

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}\payload"; Flags: ignoreversion recursesubdirs createallsubdirs

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\payload\install-premiere-agent.ps1"" -Mode Copy -SkipTtsSetup"; WorkingDir: "{app}\payload"; StatusMsg: "Installing TF agent Premiere extension..."; Flags: waituntilterminated; Check: not WizardIsTaskSelected('runTtsSetup')
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\payload\install-premiere-agent.ps1"" -Mode Copy"; WorkingDir: "{app}\payload"; StatusMsg: "Installing TF agent Premiere extension and optional TTS engine..."; Flags: waituntilterminated; Check: WizardIsTaskSelected('runTtsSetup')
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\payload\setup-tf-agent.ps1"" -Mode Menu"; WorkingDir: "{app}\payload"; Description: "Open TF agent setup center"; Flags: postinstall skipifsilent; Tasks: runSetupCenter

[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -Command ""$p = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.dnal.premiereagent'; if (Test-Path -LiteralPath $p) {{ Remove-Item -LiteralPath $p -Recurse -Force }}"""; Flags: runhidden waituntilterminated

[UninstallDelete]
; Runtime CEP target resolves under AppData\Roaming\Adobe\CEP\extensions\com.dnal.premiereagent.
Type: filesandordirs; Name: "{userappdata}\Adobe\CEP\extensions\com.dnal.premiereagent"
Type: filesandordirs; Name: "{app}\payload"
