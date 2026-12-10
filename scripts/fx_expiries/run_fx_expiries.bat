@echo off
REM FX option expiries from DTCC public data, daily at 06:15 London, Task Scheduler task "MacroFX FX expiries" (started through scripts\run_hidden.vbs, no console window).
REM Reads any new DTCC daily files, rebuilds the open book and pushes the next 10 weekdays to KV fx_expiries_v1 (/api/fx-expiries). Log: logs\fx_expiries_<date>.log.
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set LOGFILE=logs\fx_expiries_%DSTAMP%.log
set PYTHONIOENCODING=utf-8
"%PY%" fx_expiries.py %* >> "%LOGFILE%" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] exit %RC% >> "%LOGFILE%"
endlocal & exit /b %RC%
