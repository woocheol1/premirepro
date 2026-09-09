[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../../../..')).Path
$tokens = $null
$parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $repo 'setup-tf-agent.ps1'), [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw ($parseErrors | Out-String) }
foreach ($name in @('Write-Setup', 'Invoke-RequiredSetupStep', 'Get-CodexAuthenticationNotice', 'Show-StatusTable')) {
  $function = $ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name }.GetNewClosure(), $true)
  if ($function) { Invoke-Expression $function.Extent.Text }
}
$OfflineOnly = $true
$NoInstall = $false
foreach ($case in @(
  @{ Name = 'auth-required'; Status = @{ Ready = $false; AuthRequired = $true; Detail = 'login required' }; Expected = 0 },
  @{ Name = 'missing'; Status = @{ Ready = $false; InstallNeeded = $true; Detail = 'synthetic missing binary' }; Expected = 1 },
  @{ Name = 'auth-unknown'; Status = @{ Ready = $false; AuthUnknown = $true; Detail = 'synthetic access denied' }; Expected = 1 },
  @{ Name = 'ready'; Status = @{ Ready = $true; Detail = 'synthetic ready' }; Expected = 0 }
)) {
  $failures = [System.Collections.Generic.List[string]]::new()
  $state = $case.Status
  $output = @(Invoke-RequiredSetupStep -Name 'Codex CLI' -Status { $state } -Install { throw 'INSTALL MUST NOT RUN' } -Failures $failures 6>&1) | Out-String
  Write-Host "CASE $($case.Name): failures=$($failures.Count)"
  Write-Host $output
  if ($failures.Count -ne $case.Expected) { throw "Unexpected failures for $($case.Name): expected $($case.Expected), got $($failures.Count)" }
  if ($case.Expected -eq 1 -and !$failures[0].Contains($state.Detail)) { throw 'Underlying diagnostic lost' }
  if ($case.Name -eq 'auth-required' -and $output -notmatch 'USER_ACTION_REQUIRED') { throw 'Missing explicit auth notice' }
}
Write-Host 'PASS: offline auth classification and failure diagnostics'

foreach ($locale in @('ko-KR', 'ja-JP', 'en-US')) {
  function Get-UICulture { [Globalization.CultureInfo]::GetCultureInfo($locale) }
  $notice = Get-CodexAuthenticationNotice
  Write-Host "LOCALE $locale : $notice"
  if (!$notice.Contains('Codex') -or !$notice.Contains('AI')) { throw "Invalid notice for $locale" }
}
function Get-SetupStatus { [ordered]@{ 'Codex CLI' = @{ Ready = $false; AuthRequired = $true; Detail = 'synthetic login required' } } }
$table = @(Show-StatusTable 6>&1) | Out-String
Write-Host $table
if ($table -notmatch 'USER_ACTION_REQUIRED' -or $table -notmatch 'Before using AI') { throw 'Final status lost actionable auth notice' }
Write-Host 'PASS: locale notices and final status'
