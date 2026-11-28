@echo off
REM Sundays 18:00 ("Helix Week Ahead"): the H.E.L.I.X. week ahead, recorded before the Asia open; queues behind a running recorder.
REM Registered by setup_tasks.ps1. See README.md "The extra programmes".
cd /d "%~dp0"
REM the same Python as run_daily.bat: the venv OUTSIDE OneDrive first (an "if exist" on the OneDrive-linked .venv hung for minutes on 25 Nov), then the older venvs, then python.
set "PY=%~dp0.venv-local\Scripts\python.exe"
if exist "%PY%" goto havepy
set "PY=python"
if exist "%~dp0..\.venv\Scripts\python.exe" set "PY=%~dp0..\.venv\Scripts\python.exe"
if exist "%~dp0.venv\Scripts\python.exe" set "PY=%~dp0.venv\Scripts\python.exe"
:havepy
"%PY%" record_broadcast.py --part weekahead --wait-busy %*
exit /b %ERRORLEVEL%
