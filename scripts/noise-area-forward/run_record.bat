@echo off
REM Forward paper record of noise-area momentum V3 (forge/NOISE_AREA_FORWARD_PREREG.md). Daily from Task Scheduler
REM "MacroFX noise-area forward" through scripts\run_hidden.vbs. Paper only, no orders. Log: logs\forward_<date>.log.
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set PYTHONIOENCODING=utf-8
"%PY%" record.py %* >> "logs\forward_%DSTAMP%.log" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] exit %RC% >> "logs\forward_%DSTAMP%.log"
endlocal & exit /b %RC%
