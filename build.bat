@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
call npm run build
if errorlevel 1 (echo BUILD FAILED & pause & exit /b 1)
echo Build ready in dist\
pause
