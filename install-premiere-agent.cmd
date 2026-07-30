@echo off
setlocal

set "SCRIPT_DIR=%~dp0"
set "INSTALL_SCRIPT=%SCRIPT_DIR%install-premiere-agent.ps1"
set "DEFAULT_INSTALL=0"

if not exist "%INSTALL_SCRIPT%" (
  echo TF agent installer script was not found:
  echo %INSTALL_SCRIPT%
  echo.
  pause
  exit /b 1
)

if "%~1"=="" (
  set "DEFAULT_INSTALL=1"
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%INSTALL_SCRIPT%" -Mode Copy -SkipTtsSetup
) else (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%INSTALL_SCRIPT%" %*
)
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if "%EXIT_CODE%"=="0" (
  echo TF agent install finished.
  if "%DEFAULT_INSTALL%"=="1" (
    echo Optional Python, WhisperX, and TTS engines were not installed.
    echo First-install guide: %SCRIPT_DIR%docs\INSTALL-MANUAL-KO.md
  )
) else (
  echo TF agent install failed with exit code %EXIT_CODE%.
)
echo Press any key to close.
pause >nul
exit /b %EXIT_CODE%
