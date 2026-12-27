@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js first from https://nodejs.org & pause & exit /b)
if not exist node_modules call npm install
if not exist dist call npm run build
start "" http://localhost:3000
call npm start
pause
