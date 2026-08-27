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

#ifndef DiskSliceSize
#define DiskSliceSize 2100000000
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
#ifdef EnableDiskSpanning
DiskSpanning=yes
DiskSliceSize={#DiskSliceSize}
SlicesPerDisk=1
#endif

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}\payload"; Excludes: "native\*"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#SourceDir}\native\TFZoomEffect.prm"; DestDir: "{commonpf64}\Adobe\Common\Plug-ins\7.0\MediaCore\TF Agent"; Flags: ignoreversion
#ifdef BundledRuntimeDir
Source: "{#BundledRuntimeDir}\*"; DestDir: "{tmp}\TF-agent-offline-runtime"; Flags: ignoreversion recursesubdirs createallsubdirs deleteafterinstall
#endif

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
  BundledRuntimeScript: String;
  SetupScript: String;
  RuntimePackRoot: String;
  Parameters: String;
begin
  if CurStep <> ssPostInstall then
    Exit;

  PowerShellPath := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
  InstallScript := ExpandConstant('{app}\payload\install-premiere-agent.ps1');
  Parameters := '-NoProfile -ExecutionPolicy Bypass -File "' + InstallScript + '" -Mode Copy -SkipTtsSetup';

  if not ExecAsOriginalUser(PowerShellPath, Parameters, ExpandConstant('{app}\payload'), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    RaiseException('Unable to start the TF agent panel installer. Windows error: ' + SysErrorMessage(ResultCode));

  if ResultCode <> 0 then
    RaiseException(Format('TF agent panel installation failed with exit code %d. Run TF agent Setup Center for the detailed failing step.', [ResultCode]));

  RuntimePackRoot := ExpandConstant('{param:RUNTIMEPACK|}');
#ifdef BundledRuntimeDir
  if RuntimePackRoot = '' then
    RuntimePackRoot := ExpandConstant('{tmp}\TF-agent-offline-runtime');
#endif
  if RuntimePackRoot <> '' then
  begin
    if not FileExists(AddBackslash(RuntimePackRoot) + 'manifest.json') then
      RaiseException('The bundled offline runtime manifest is missing: ' + RuntimePackRoot);
    BundledRuntimeScript := ExpandConstant('{app}\payload\install-bundled-runtime.ps1');
    Parameters := '-NoProfile -ExecutionPolicy Bypass -File "' + BundledRuntimeScript + '" -PackRoot "' + RuntimePackRoot + '"';
    WizardForm.StatusLabel.Caption := 'Installing the bundled offline runtime. The setup window shows the current file group.';
    WizardForm.Update;
    if not ExecAsOriginalUser(PowerShellPath, Parameters, ExpandConstant('{app}\payload'), SW_SHOWNORMAL, ewWaitUntilTerminated, ResultCode) then
      RaiseException('Unable to start the bundled runtime installer. Windows error: ' + SysErrorMessage(ResultCode));
    if ResultCode <> 0 then
      RaiseException(Format('Bundled runtime installation failed with exit code %d.', [ResultCode]));
  end;

  SetupScript := ExpandConstant('{app}\payload\setup-tf-agent.ps1');
  Parameters := '-NoProfile -ExecutionPolicy Bypass -File "' + SetupScript + '" -Mode SetupAll';
  if RuntimePackRoot <> '' then
    Parameters := Parameters + ' -OfflineOnly';

  WizardForm.StatusLabel.Caption := 'Preparing TF agent runtimes. The setup window will show each current step.';
  WizardForm.Update;
  WizardForm.Hide;
  try
    if not ExecAsOriginalUser(PowerShellPath, Parameters, ExpandConstant('{app}\payload'), SW_SHOWNORMAL, ewWaitUntilTerminated, ResultCode) then
      RaiseException('Unable to start automatic TF agent runtime setup. Windows error: ' + SysErrorMessage(ResultCode));
  finally
    WizardForm.Show;
    WizardForm.BringToFront;
  end;

  if ResultCode <> 0 then
    RaiseException(Format('TF agent automatic runtime setup failed with exit code %d. Run TF agent Setup Center to retry the exact failing step.', [ResultCode]));
end;
