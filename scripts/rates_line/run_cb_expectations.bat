@echo off
REM ============================================================================
REM  CENTRAL-BANK RATE EXPECTATIONS - pull the short-rate futures from IBKR and push them to the server
REM
REM  Reads SONIA, €STR, SARON, CORRA, the ASX 30-day cash-rate and NZ OCR/bank-bill futures (and ZQ for the
REM  Fed) from your TWS / IB Gateway and POSTs them to the server (KV cb_rate_futures_v1), so the Desk
REM  Terminal's Macro tab shows what each market prices for its central bank. Also pushes the cross-currency
REM  basis inputs (6E/6B/6J/6S front futures + spot, refresh_xccy_basis.py, KV xccy_basis_v1), the options skew
REM  (refresh_options_skew.py) and the index option chains (..\ibkr\refresh_index_smile.py, KV index_book_ibkr_*_v1). Double-click to refresh once.
REM
REM  Task Scheduler: Daily at 07:30 and 17:30 (twice a day is plenty), Start in: this folder,
REM  "Run whether user is logged on or not": NO (it needs your logged-in TWS / Gateway).
REM  First time: run  python refresh_cb_expectations.py --discover  to see which contracts your account can see.
REM  If TWS is closed the script says so, exits with code 2 and changes nothing.
REM ============================================================================
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DSTAMP=%%d
set LOGFILE=logs\cb_expectations_%DSTAMP%.log
echo ================================================== >> "%LOGFILE%"
echo  RUN STARTED %date% %time% >> "%LOGFILE%"
"%PY%" refresh_cb_expectations.py --push %* >> "%LOGFILE%" 2>&1
set RC=%ERRORLEVEL%
REM the cross-currency basis inputs (CME FX futures + spot) ride the same scheduled run (plan §9ag)
"%PY%" refresh_xccy_basis.py --push >> "%LOGFILE%" 2>&1
set RCX=%ERRORLEVEL%
REM the options skew (risk reversals, butterflies, ATM vol) from the futures options, same run (owner, 2026-11-04)
"%PY%" refresh_options_skew.py --push >> "%LOGFILE%" 2>&1
set RCS=%ERRORLEVEL%
REM the SPX/NDX/RUT (and SPY/QQQ/IWM) option chains for the IV smile and dealer map, used when Cboe refuses the server (owner, 2026-11-29).
REM One KV key per symbol; a thin pull is not pushed, so the last good book stays. About 1-2 minutes a symbol.
REM PAUSED 24 Dec 2026 (owner): the old pull jammed the Gateway for every other job. Set INDEX_CHAINS=on here once the rebuilt pull has passed a live run.
set INDEX_CHAINS=paused
set RCI=0
if "%INDEX_CHAINS%"=="on" (
  "%PY%" ..\ibkr\refresh_index_smile.py --push >> "%LOGFILE%" 2>&1
  call set RCI=%%ERRORLEVEL%%
) else (echo INDEX OPTION CHAINS: PAUSED, not pulled >> "%LOGFILE%")
REM 25 Nov 2026: the skew step crashed on every run from 17 Nov (a missing module) and nothing said so. Each step now reports its own result.
echo [%date% %time%] finished with exit code %RC% >> "%LOGFILE%"
findstr /C:"HTTP" /C:"Could not connect" /C:"not found" /C:"no prices" /C:"wrote" "%LOGFILE%"
if %RC% NEQ 0 (echo RESULT: NOT UPDATED ^(exit %RC%^)) else (echo RESULT: OK)
if %RCX% NEQ 0 (echo CROSS-CURRENCY BASIS: FAILED ^(exit %RCX%^)) else (echo CROSS-CURRENCY BASIS: OK)
if %RCS% NEQ 0 (echo OPTIONS SKEW: FAILED ^(exit %RCS%^)) else (echo OPTIONS SKEW: OK)
if not "%INDEX_CHAINS%"=="on" (echo INDEX OPTION CHAINS: PAUSED) else if %RCI% NEQ 0 (echo INDEX OPTION CHAINS: FAILED ^(exit %RCI%^)) else (echo INDEX OPTION CHAINS: OK)
echo [%date% %time%] basis exit %RCX%, skew exit %RCS%, index chains exit %RCI% >> "%LOGFILE%"
endlocal & exit /b %RC%
