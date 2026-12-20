@echo off
setlocal
cd /d %~dp0

echo ==============================================
echo   PULSE GYM - MOBILE / LAN DEVELOPMENT START

echo ==============================================
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do set IP=%%a
set IP=%IP: =%
if "%IP%"=="" set IP=YOUR-PC-IP

echo PC LAN IP detected: %IP%
echo Phone URL will be: http://%IP%:3000
echo.
echo IMPORTANT: Phone and PC must be on the same Wi-Fi network.
echo If Windows Firewall asks, allow Node.js on Private networks.
echo.

start "Pulse Gym Backend" cmd /k "cd /d %~dp0server && if not exist node_modules\express npm install && npm start"
start "Pulse Gym Frontend" cmd /k "cd /d %~dp0client && if not exist node_modules\.bin\vite.cmd npm install && npm run dev -- --host 0.0.0.0"

timeout /t 4 >nul
echo.
echo Open on PC:    http://localhost:3000
echo Open on phone: http://%IP%:3000
echo.
echo Note: Most mobile features work over LAN HTTP. Browser camera access on a phone may require HTTPS because of browser security rules.
pause
