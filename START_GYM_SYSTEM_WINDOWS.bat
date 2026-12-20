@echo off
setlocal
cd /d %~dp0

echo ==============================================
echo   PULSE GYM - FRESH PROFESSIONAL SYSTEM
echo ==============================================
echo.

where node >nul 2>nul || (echo [ERROR] Node.js is not installed. Install Node.js 22 or 24 first.& pause & exit /b 1)
where npm >nul 2>nul || (echo [ERROR] npm is not available.& pause & exit /b 1)

echo Installing/verifying clean dependencies...
start "Pulse Gym Backend" cmd /k "cd /d %~dp0server && npm install --no-audit --no-fund && npm run dev"
start "Pulse Gym Frontend" cmd /k "cd /d %~dp0client && npm install --no-audit --no-fund && npm run dev -- --host 0.0.0.0"

timeout /t 5 >nul
echo.
echo Open in browser: http://localhost:3000
echo.
echo Fresh data behavior:
echo - Member and trainer accounts start empty.
echo - Register new Member/Trainer accounts from the UI.
echo - Admin bootstrap credentials are configured in server\.env.
echo.
pause
