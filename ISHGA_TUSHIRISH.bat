@echo off
title ORIFTECH AD Manager - Demo Launcher
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-demo.ps1"
if errorlevel 1 (
    echo.
    echo Ishga tushirish to'xtatildi. Yuqoridagi xabarni o'qing.
    pause
)
