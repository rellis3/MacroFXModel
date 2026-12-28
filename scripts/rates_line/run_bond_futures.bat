@echo off
REM ============================================================================
REM  BOND FUTURES - 15-minute and 5-minute bars from IB Gateway to the server (KV bond_fut_m15_v1, bond_fut_m5_v1)
REM  In the place of OANDA's bond CFDs, which stopped on 2026-12-04. See refresh_bond_futures.py.
REM  Task Scheduler: "MacroFX bond futures", every 15 minutes, Monday to Friday. Needs a logged-in IB Gateway on port 4002.
REM  If the Gateway is closed the script says so, exits with code 2 and changes nothing.
REM ============================================================================
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set LOGFILE=logs\bond_futures_%DSTAMP%.log
echo ================================================== >> "%LOGFILE%"
echo  RUN STARTED %date% %time% >> "%LOGFILE%"
"%PY%" refresh_bond_futures.py --push %* >> "%LOGFILE%" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] finished with exit code %RC% >> "%LOGFILE%"
exit /b %RC%
