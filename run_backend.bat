@echo off
cd /d "C:\Users\sheeyh\Desktop\fayllar\foydalanishni boshqarish\oriftech-ad-manager\backend"

set APP_ENV=demo
set APP_SECRET_KEY=0123456789abcdef0123456789abcdef
set DATABASE_URL=

echo ========================================
echo ORIFTECH AD Manager - Backend ishga chilyapti...
echo ========================================

python -m uvicorn app.main:app --reload --port 8000
pause