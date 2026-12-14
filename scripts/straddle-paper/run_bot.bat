@echo off
REM Paper straddle bot (forge/STRADDLE_PAPER_PREREG.md), every 15 min from Task Scheduler "MacroFX straddle paper" through
REM scripts\run_hidden.vbs. Paper account only (bot.py refuses anything else). Log: logs\straddle_<date>.log.
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set PYTHONIOENCODING=utf-8
"%PY%" bot.py %* >> "logs\straddle_%DSTAMP%.log" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] exit %RC% >> "logs\straddle_%DSTAMP%.log"
endlocal & exit /b %RC%
