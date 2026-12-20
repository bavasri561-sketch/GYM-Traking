@echo off
setlocal
cd /d %~dp0
echo WARNING: This removes ALL registered users, payments, attendance, workouts, appointments, equipment and logs.
set /p CONFIRM=Type RESET to continue: 
if /I not "%CONFIRM%"=="RESET" (echo Cancelled.& pause & exit /b 0)
if exist server\data\gym_system.db del /f /q server\data\gym_system.db
echo Database cleared. Start the system to create a fresh database.
pause
