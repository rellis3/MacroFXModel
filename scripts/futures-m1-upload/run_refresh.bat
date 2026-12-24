@echo off
REM Futures 1-minute bars for the OI Replay "Futures" candles: NinjaTrader -> laptop files -> R2 fut_m1/. Daily, Task Scheduler
REM task "MacroFX futures bars", started through scripts\run_hidden.vbs (no console window). Log: logs\refresh_<date>.log.
REM R2 credentials come from R2_ACCESS_KEY / R2_SECRET_KEY in the user environment, otherwise through `railway run` (as run_capture.bat).
REM Exit 2 = NinjaTrader closed and its stored files hold nothing new (this job never starts NinjaTrader). Exit 1 = stitch or upload failed.
REM Through `railway run` every failure comes back as exit 1, so read the VERDICT line in the log for which it was.
setlocal
cd /d "%~dp0..\.."
set PY=.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "scripts\futures-m1-upload\logs" mkdir "scripts\futures-m1-upload\logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set LOGFILE=scripts\futures-m1-upload\logs\refresh_%DSTAMP%.log
set PYTHONIOENCODING=utf-8
set R2RUN=
if not defined R2_ACCESS_KEY set R2RUN=call railway run
%R2RUN% "%PY%" scripts\futures-m1-upload\refresh.py %* >> "%LOGFILE%" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] exit %RC% >> "%LOGFILE%"
endlocal & exit /b %RC%
