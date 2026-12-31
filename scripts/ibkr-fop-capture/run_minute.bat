@echo off
REM One-minute S&P options capture through the New York session, for Task Scheduler task "MacroFX FOP minute".
REM The task starts it through scripts\run_hidden.vbs, so no console window appears. Log: logs\fop_minute_<date>.log.
REM R2 credentials come from R2_ACCESS_KEY / R2_SECRET_KEY in the user environment, otherwise through `railway run` (as run_cog_legs.bat).
REM Exit 0 = session done, outside the session or already running; 2 Gateway closed or lost, 3 no quotes (railway run may show these as 1).
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set LOGFILE=logs\fop_minute%MINUTE_ROOT%_%DSTAMP%.log
REM If a running session still holds the log, cmd skips the capture line and the old result stays 0: that hid the 2026-12-23 outage. Use a second log instead.
( (call ) >>"%LOGFILE%" ) 2>nul || set LOGFILE=logs\fop_minute%MINUTE_ROOT%_%DSTAMP%_%RANDOM%.log
set PYTHONIOENCODING=utf-8
set R2RUN=
if not defined R2_ACCESS_KEY set R2RUN=call railway run
%R2RUN% "%PY%" minute.py %* >> "%LOGFILE%" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] exit %RC% >> "%LOGFILE%"
endlocal & exit /b %RC%
