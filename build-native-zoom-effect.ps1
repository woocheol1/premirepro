[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$PremiereSdkPath
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$nativeRoot = Join-Path $projectRoot "native\zoom-effect"
$sdkRoot = [System.IO.Path]::GetFullPath($PremiereSdkPath)
$headersRoot = Join-Path $sdkRoot "Examples\Headers"
$converterPath = Join-Path $sdkRoot "Examples\Resources\Win\Cnvtpipl.exe"
$vswherePath = "C:\Program Files (x86)\Microsoft Visual Studio\Installer\vswhere.exe"

if (-not (Test-Path -LiteralPath $headersRoot -PathType Container)) {
  throw "Premiere SDK headers were not found: $headersRoot"
}
if (-not (Test-Path -LiteralPath $converterPath -PathType Leaf)) {
  throw "Premiere PiPL converter was not found: $converterPath"
}
if (-not (Test-Path -LiteralPath $vswherePath -PathType Leaf)) {
  throw "Visual Studio Installer was not found. Install Visual Studio 2022 Build Tools with C++ tools."
}

$visualStudioRoot = & $vswherePath -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $visualStudioRoot) {
  throw "Visual Studio 2022 C++ Build Tools were not found."
}

$developerShell = Join-Path $visualStudioRoot "Common7\Tools\Launch-VsDevShell.ps1"
& $developerShell -Arch amd64 -HostArch amd64

$buildRoot = Join-Path $nativeRoot "build\x64\Release"
New-Item -ItemType Directory -Force -Path $buildRoot | Out-Null
$resourceSource = Join-Path $nativeRoot "TFZoomEffect.r"
$resourceIntermediate = Join-Path $buildRoot "TFZoomEffect.rr"
$resourceOutput = Join-Path $nativeRoot "TFZoomEffect.rcp"

& cl.exe /nologo /D PRWIN_ENV /I $headersRoot /EP $resourceSource | Set-Content -LiteralPath $resourceIntermediate -Encoding ascii
if ($LASTEXITCODE -ne 0) {
  throw "Premiere PiPL preprocessing failed with exit code $LASTEXITCODE."
}
& $converterPath $resourceIntermediate $resourceOutput
if ($LASTEXITCODE -ne 0) {
  throw "Premiere PiPL conversion failed with exit code $LASTEXITCODE."
}

$testExecutable = Join-Path $buildRoot "zoom_math_test.exe"
& cl.exe /nologo /std:c++20 /EHsc /W4 /WX (Join-Path $nativeRoot "tests\zoom_math_test.cpp") "/Fe:$testExecutable" "/Fo:$buildRoot\zoom_math_test.obj"
if ($LASTEXITCODE -ne 0) {
  throw "Native zoom math tests did not compile."
}
& $testExecutable
if ($LASTEXITCODE -ne 0) {
  throw "Native zoom math tests failed."
}

$projectPath = Join-Path $nativeRoot "TFZoomEffect.vcxproj"
& msbuild.exe $projectPath /m /t:Rebuild /p:Configuration=Release /p:Platform=x64 "/p:PremiereSdkPath=$sdkRoot" /v:minimal
if ($LASTEXITCODE -ne 0) {
  throw "TF Zoom native effect build failed with exit code $LASTEXITCODE."
}
