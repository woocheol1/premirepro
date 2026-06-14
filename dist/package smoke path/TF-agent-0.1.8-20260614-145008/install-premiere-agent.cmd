@echo off
setlocal

set "SCRIPT_DIR=%~dp0"
if "%~1"=="" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%install-premiere-agent.ps1" -Mode Copy
) else (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%install-premiere-agent.ps1" %*
)
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if "%EXIT_CODE%"=="0" (
  echo TF agent install finished.
) else (
  echo TF agent install failed with exit code %EXIT_CODE%.
)
echo Press any key to close.
pause >nul
exit /b %EXIT_CODE%
