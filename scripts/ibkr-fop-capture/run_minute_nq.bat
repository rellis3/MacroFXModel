@echo off
REM One-minute Nasdaq options capture, for Task Scheduler task "MacroFX FOP minute NQ". Everything else is run_minute.bat.
set MINUTE_ROOT=NQ
call "%~dp0run_minute.bat" %*
exit /b %ERRORLEVEL%
