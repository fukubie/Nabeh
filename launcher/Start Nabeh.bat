@echo off
setlocal
cd /d "%~dp0"
set "HOSTNAME=127.0.0.1"
set "PORT=3000"
set "URL=http://%HOSTNAME%:%PORT%"
if "%~1"=="wait" goto wait

set "MAJOR=0"
for /f "delims=v." %%v in ('node -v 2^>nul') do set "MAJOR=%%v"
if %MAJOR% LSS 22 goto no_node

call :answers 1 && goto open

rem The server runs in this window, so closing the window stops it.
rem A second copy of this script waits for it and opens the browser.
start "" /b cmd /c call ".\%~nx0" wait
node server.js
echo.
echo Nabeh has stopped. If it never opened, unzip the whole folder and try again.
pause
exit /b 1

:wait
call :answers 20 || goto no_answer
title Nabeh
echo.
echo Nabeh is running. Close this window to stop it.
goto open

:no_answer
echo.
echo Nabeh did not start within 20 seconds. Close this window and try again.
exit /b 1

:no_node
echo Nabeh needs Node.js 22 or newer. Opening the download page...
echo Install it, then open Nabeh again.
start "" https://nodejs.org
pause
exit /b 1

rem Succeeds as soon as something answers, fails after %1 seconds.
:answers
node -e "setTimeout(()=>process.exit(1),process.argv[1]*1000);(function ask(){require('http').get(process.env.URL,()=>process.exit(0)).on('error',()=>setTimeout(ask,250))})()" %1
exit /b

rem Speech recognition needs Chrome or Edge.
:open
for %%b in (chrome msedge) do for %%h in (HKLM HKCU) do (
  reg query "%%h\Software\Microsoft\Windows\CurrentVersion\App Paths\%%b.exe" >nul 2>&1 && start "" %%b %URL% && exit /b 0
)
start "" %URL%
exit /b 0
