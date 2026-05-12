@echo off
title ZEARN SUPERINTELLIGENT AI — INSTALLER
color 0A

echo.
echo  =====================================================
echo    ZEARN SUPERINTELLIGENT AI v3.0
echo    Creator: Mugumya Zeal, Kampala Uganda
echo  =====================================================
echo.

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed!
    echo Please download it from: https://nodejs.org
    echo Install the LTS version, then run this script again.
    pause
    exit /b 1
)

echo [OK] Node.js found:
node --version
echo.

:: Navigate to server folder
cd /d "%~dp0server"
echo [INFO] Working in: %CD%
echo.

:: Install dependencies
echo [STEP 1/3] Installing dependencies...
call npm install
if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection.
    pause
    exit /b 1
)
echo [OK] Dependencies installed!
echo.

:: Seed knowledge base
echo [STEP 2/3] Loading knowledge base into database...
echo           (87 files, 1295+ facts — this takes ~2 minutes)
call npm run seed
if errorlevel 1 (
    echo [WARN] Seeding had issues — server will still start
)
echo [OK] Knowledge base loaded!
echo.

:: Start server
echo [STEP 3/3] Starting ZEARN Superintelligent AI...
echo.
echo  =====================================================
echo    ZEARN IS ONLINE at: http://localhost:3001
echo    Open your browser and go to: http://localhost:3001
echo    Chat API: POST http://localhost:3001/api/chat
echo    Status:   GET  http://localhost:3001/api/status
echo.
echo    Press Ctrl+C to stop the server
echo  =====================================================
echo.
call npm start

pause
