@echo off
setlocal

set "SCRIPT_DIR=%~dp0"
set "SCRIPT_DIR_NO_SLASH=%SCRIPT_DIR:~0,-1%"
set "INSTALL_DIR=%APPDATA%\Adobe\CEP\extensions\com.dnal.aeagent"
set "TEMP_PS1=%TEMP%\ae-agent-uninstall-%RANDOM%%RANDOM%.ps1"
copy /Y "%SCRIPT_DIR%uninstall-ae-agent.ps1" "%TEMP_PS1%" >nul
if errorlevel 1 (
  echo Failed to stage uninstall script in %%TEMP%%.
  exit /b 1
)

if /I "%SCRIPT_DIR_NO_SLASH%"=="%INSTALL_DIR%" (
  pushd "%TEMP%"
  start "" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TEMP_PS1%"
  popd
  echo [AE Agent] Uninstall has been scheduled in the background.
  echo [AE Agent] The installed folder will be removed after this window closes.
  exit /b 0
)

pushd "%TEMP%"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TEMP_PS1%" -Wait
set "EXIT_CODE=%ERRORLEVEL%"
popd
del "%TEMP_PS1%" >nul 2>nul

echo.
if "%EXIT_CODE%"=="0" (
  echo AE Agent uninstall finished.
) else (
  echo AE Agent uninstall failed with exit code %EXIT_CODE%.
)
echo Press any key to close.
pause >nul
exit /b %EXIT_CODE%
