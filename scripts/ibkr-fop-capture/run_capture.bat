@echo off
REM IBKR futures-options capture (gold, NQ, ES) every 15 min, for Task Scheduler task "MacroFX FOP capture".
REM The task starts it through scripts\run_hidden.vbs, so no console window appears. Log: logs\fop_capture_<date>.log.
REM R2 credentials come from R2_ACCESS_KEY / R2_SECRET_KEY in the user environment, otherwise through `railway run` (as run_cog_legs.bat).
REM Exit 2 = Gateway closed (nothing changed). Outside 07:00-21:30 London weekdays it only uploads anything left over.
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set LOGFILE=logs\fop_capture_%DSTAMP%.log
set PYTHONIOENCODING=utf-8
set R2RUN=
if not defined R2_ACCESS_KEY set R2RUN=call railway run
%R2RUN% "%PY%" capture.py %* >> "%LOGFILE%" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] exit %RC% >> "%LOGFILE%"
endlocal & exit /b %RC%
