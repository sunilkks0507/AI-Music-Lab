@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo The lab needs Node.js. Install the LTS version from https://nodejs.org and run this again.
  pause
  exit /b 1
)
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:4321"
node server\index.js
pause
