@echo off
REM ============================================================================
REM  C.OG LINE - refresh from IBKR and push to the server, for Windows Task Scheduler
REM
REM  Pulls the latest 1-minute SOFR + Euribor bars from your TWS / IB Gateway, rebuilds
REM  analysis\output\cog_line\cog_line_15m.json and POSTs the newest bars to the server
REM  (KV cog_line_live_v1), so the Rates page card and /api/cog-line are current without a
REM  deploy. Double-click it to refresh once.
REM
REM  Set up in Task Scheduler:
REM    Program/script:  C:\...\MacroFXModel\scripts\rates_line\run_cog_line.bat
REM    Start in:        C:\...\MacroFXModel\scripts\rates_line
REM    Trigger:         Daily, repeat every 30 minutes for 1 day
REM    Run whether user is logged on or not:  NO (it needs your logged-in TWS / Gateway).
REM    Settings > "Run task as soon as possible after a scheduled start is missed"
REM
REM  CATCH-UP: the script works out how far back to pull from the newest bar on disk, so a run
REM  after the laptop was off or asleep fills the gap (IBKR keeps 1-minute history). Nothing
REM  is lost while the laptop is closed; the page simply shows the data age until the next run.
REM  If TWS is closed or logged out the script says so, exits with code 2 and changes nothing.
REM ============================================================================
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set LOGFILE=logs\cog_legs_%DSTAMP%.log
echo ================================================== >> "%LOGFILE%"
echo  RUN STARTED %date% %time% >> "%LOGFILE%"
REM  R2 (rates-legs/) is the store for these bars; the repo no longer carries them. legs_r2.py uses R2_ACCESS_KEY / R2_SECRET_KEY
REM  from the user environment when set, otherwise borrows them through `railway run` (needs `railway login`). Without either it says so.
set R2RUN=
if not defined R2_ACCESS_KEY set R2RUN=call railway run
REM  Self-heal: if the local 1-minute history is missing (fresh checkout, or a pull removed it), rebuild it from R2 before refreshing.
if not exist "..\..\analysis\output\stir_1m_deep\CME_SR3Z6.parquet" %R2RUN% "%PY%" legs_r2.py pull >> "%LOGFILE%" 2>&1
"%PY%" refresh_leg_bars.py --days auto --push %* >> "%LOGFILE%" 2>&1
set RC=%ERRORLEVEL%
REM  Send the new bars to R2, the store the server syncs the chart legs from. Never fails the refresh.
REM  Run from the repo root spelled with a capital drive letter: railway links a folder by its exact spelling, and Task Scheduler starts this file from
REM  c:\ while the project is linked as C:\ ("No linked project found" on every run, so nothing reached R2 until 23 Dec 2026).
for %%I in ("%~dp0..\..") do set ROOTDIR=%%~fI
if "%ROOTDIR:~0,1%"=="c" set ROOTDIR=C%ROOTDIR:~1%
set LOGABS=%~dp0%LOGFILE%
if %RC% EQU 0 (
  pushd "%ROOTDIR%"
  %R2RUN% ".venv\Scripts\python.exe" scripts\rates_line\legs_r2.py push >> "%LOGABS%" 2>&1
  if errorlevel 1 (echo R2 UPLOAD: FAILED >> "%LOGABS%") else (echo R2 UPLOAD: OK >> "%LOGABS%")
  popd
)
echo [%date% %time%] finished with exit code %RC% >> "%LOGFILE%"
echo.
findstr /C:"HTTP" /C:"Could not connect" /C:"merged" /C:"legs_r2" "%LOGFILE%"
if %RC% NEQ 0 (echo RESULT: NOT UPDATED ^(exit %RC%^)) else (echo RESULT: OK)
endlocal & exit /b %RC%
