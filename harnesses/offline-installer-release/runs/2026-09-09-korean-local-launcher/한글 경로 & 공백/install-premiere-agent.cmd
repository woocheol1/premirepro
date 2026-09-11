@echo off
setlocal
chcp 65001 >nul
title TF agent 설치 및 업데이트

echo.
echo ========================================
echo   TF agent 패널 설치 및 업데이트
echo ========================================
echo.
echo Premiere Pro에서 작업을 저장하고 프로그램을 닫아 주세요.
echo 현재 폴더의 최신 패널을 복사하여 설치합니다.
echo 음성 합성 엔진 설치는 건너뜁니다.
echo.
echo 준비되면 아무 키나 눌러 설치를 시작하세요.
pause >nul

if not exist "%~dp0install-premiere-agent.ps1" goto missing
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-premiere-agent.ps1" -Mode Copy -SkipTtsSetup
set "installExitCode=%ERRORLEVEL%"
if not "%installExitCode%"=="0" goto failed

echo.
echo [완료] TF agent 패널 설치가 끝났습니다.
echo Premiere Pro를 다시 열고 창 - 확장 프로그램 레거시 - TF agent를 선택하세요.
goto finish

:missing
set "installExitCode=1"
echo.
echo [오류] 같은 폴더에서 install-premiere-agent.ps1 파일을 찾지 못했습니다.
echo 이 실행 파일만 따로 옮기지 말고 원래 프로젝트 폴더에서 실행해 주세요.
goto finish

:failed
echo.
echo [오류] 설치에 실패했습니다. 오류 코드: %installExitCode%
echo 위에 표시된 설치 단계와 오류 내용을 확인해 주세요.

:finish
echo.
echo 아무 키나 누르면 창을 닫습니다.
pause >nul
exit /b %installExitCode%
