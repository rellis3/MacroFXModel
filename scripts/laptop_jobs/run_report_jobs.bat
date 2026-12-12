@echo off
REM The laptop job report (core dataset laptop-jobs): every 15 minutes, read only. Task "MacroFX job report", hidden via scripts\run_hidden.vbs.
REM Reads Task Scheduler, the jobs' own verdict lines and IB Gateway port 4002, posts KV laptop_jobs_v1. Log: scripts\laptop_jobs\report.log (last 500 lines).
setlocal
cd /d "%~dp0..\.."
set PY=.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
"%PY%" scripts\laptop_jobs\report_jobs.py >> scripts\laptop_jobs\report.log 2>&1
set RC=%ERRORLEVEL%
powershell -NoProfile -Command "$p='scripts\laptop_jobs\report.log'; $l=Get-Content $p -Tail 500; Set-Content $p $l" >nul 2>&1
exit /b %RC%
