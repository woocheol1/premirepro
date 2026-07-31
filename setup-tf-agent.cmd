@echo off
setlocal

set "SCRIPT_DIR=%~dp0"
set "SCRIPT_PATH=%SCRIPT_DIR%setup-tf-agent.ps1"

if not exist "%SCRIPT_PATH%" (
  echo TF agent setup center script was not found:
  echo %SCRIPT_PATH%
  pause
  exit /b 1
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_PATH%" %*
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo TF agent setup center failed with exit code %EXIT_CODE%.
  pause
)

exit /b %EXIT_CODE%
