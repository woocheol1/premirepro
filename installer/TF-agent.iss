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
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SetupLogging=yes
UninstallDisplayName=TF agent Premiere extension
CloseApplications=yes
InfoAfterFile={#SourceDir}\docs\INSTALL-MANUAL-KO.md

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}\payload"; Excludes: "native\*"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#SourceDir}\native\TFZoomEffect.prm"; DestDir: "{commonpf64}\Adobe\Common\Plug-ins\7.0\MediaCore\TF Agent"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\TF agent\TF agent Automatic Setup and Repair"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\payload\setup-tf-agent.ps1"" -Mode SetupAll"; WorkingDir: "{app}\payload"

[UninstallRun]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -Command ""$p = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.dnal.premiereagent'; if (Test-Path -LiteralPath $p) {{ Remove-Item -LiteralPath $p -Recurse -Force }}"""; Flags: runhidden waituntilterminated

[UninstallDelete]
; Runtime CEP target resolves under AppData\Roaming\Adobe\CEP\extensions\com.dnal.premiereagent.
Type: filesandordirs; Name: "{userappdata}\Adobe\CEP\extensions\com.dnal.premiereagent"
Type: files; Name: "{commonpf64}\Adobe\Common\Plug-ins\7.0\MediaCore\TF Agent\TFZoomEffect.prm"
Type: dirifempty; Name: "{commonpf64}\Adobe\Common\Plug-ins\7.0\MediaCore\TF Agent"
Type: filesandordirs; Name: "{app}\payload"

[Code]
procedure CurStepChanged(CurStep: TSetupStep);
var
  ResultCode: Integer;
  PowerShellPath: String;
  InstallScript: String;
  SetupScript: String;
  Parameters: String;
begin
  if CurStep <> ssPostInstall then
    Exit;

  PowerShellPath := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
  InstallScript := ExpandConstant('{app}\payload\install-premiere-agent.ps1');
  Parameters := '-NoProfile -ExecutionPolicy Bypass -File "' + InstallScript + '" -Mode Copy -SkipTtsSetup';

  if not Exec(PowerShellPath, Parameters, ExpandConstant('{app}\payload'), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    RaiseException('Unable to start the TF agent panel installer. Windows error: ' + SysErrorMessage(ResultCode));

  if ResultCode <> 0 then
    RaiseException(Format('TF agent panel installation failed with exit code %d. Run TF agent Setup Center for the detailed failing step.', [ResultCode]));

  SetupScript := ExpandConstant('{app}\payload\setup-tf-agent.ps1');
  Parameters := '-NoProfile -ExecutionPolicy Bypass -File "' + SetupScript + '" -Mode SetupAll';

  if not Exec(PowerShellPath, Parameters, ExpandConstant('{app}\payload'), SW_SHOW, ewWaitUntilTerminated, ResultCode) then
    RaiseException('Unable to start automatic TF agent runtime setup. Windows error: ' + SysErrorMessage(ResultCode));

  if ResultCode <> 0 then
    RaiseException(Format('TF agent automatic runtime setup failed with exit code %d. Run TF agent Setup Center to retry the exact failing step.', [ResultCode]));
end;
