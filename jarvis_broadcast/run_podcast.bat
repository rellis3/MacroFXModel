@echo off
REM The H.E.L.I.X. PODCAST (audio-first, two voices): run_podcast.bat daily | weekly  (extra arguments pass through, e.g. --force, --no-upload).
REM   (the daily podcast is retired, 2026-12-06: "run_podcast.bat daily --force" still builds one by hand)
REM   "Helix Podcast Weekly"  Sundays 18:50   run_podcast.bat weekly   (after the 18:00 week ahead)
REM   the themed shows (2026-12-12): run_podcast.bat profile | howitworks | diary | teardown | lesson | preview   (setup_tasks.ps1 registers each)
REM The release flash needs no task: special_check.py builds it after a release special. Registered by setup_tasks.ps1. No browser: ffmpeg only, light CPU.
cd /d "%~dp0"
REM the same Python as run_daily.bat: the venv OUTSIDE OneDrive first (an "if exist" on the OneDrive-linked .venv hung for minutes on 25 Nov), then the older venvs, then python.
set "PY=%~dp0.venv-local\Scripts\python.exe"
if exist "%PY%" goto havepy
set "PY=python"
if exist "%~dp0..\.venv\Scripts\python.exe" set "PY=%~dp0..\.venv\Scripts\python.exe"
if exist "%~dp0.venv\Scripts\python.exe" set "PY=%~dp0.venv\Scripts\python.exe"
:havepy
set "KIND=%~1"
if "%KIND%"=="" set "KIND=weekly"
shift
"%PY%" podcast_build.py --kind %KIND% %1 %2 %3 %4 %5 %6
exit /b %ERRORLEVEL%
