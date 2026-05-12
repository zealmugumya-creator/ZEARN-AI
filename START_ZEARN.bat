@echo off
title ZEARN SUPERINTELLIGENT AI — RUNNING
color 0A

echo.
echo  =====================================================
echo    ZEARN SUPERINTELLIGENT AI v3.0 — STARTING...
echo    Creator: Mugumya Zeal, Kampala Uganda
echo  =====================================================
echo.

cd /d "%~dp0server"

:: Quick check that node_modules exist
if not exist "node_modules" (
    echo [ERROR] Dependencies not installed yet!
    echo Please run INSTALL_AND_START.bat first.
    pause
    exit /b 1
)

:: Check .env exists
if not exist ".env" (
    echo [ERROR] .env file missing!
    echo The .env file should already be set up with your API keys.
    pause
    exit /b 1
)

echo [OK] All checks passed. Starting ZEARN...
echo.
echo  ┌─────────────────────────────────────────┐
echo  │  ZEARN is ONLINE at:                    │
echo  │  http://localhost:3001                  │
echo  │                                         │
echo  │  API Endpoints:                         │
echo  │  POST /api/chat    ← Talk to ZEARN      │
echo  │  GET  /api/status  ← System status      │
echo  │  GET  /api/knowledge/stats ← Knowledge  │
echo  │                                         │
echo  │  Ctrl+C to stop                         │
echo  └─────────────────────────────────────────┘
echo.

node index.js

pause
