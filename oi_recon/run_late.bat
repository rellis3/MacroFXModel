@echo off
REM A second look for yesterday's open interest (late_book.py). Started hidden by scripts\ibkr-fop-capture\run_capture.bat every 15 minutes; it leaves at once when there is nothing to fetch.
setlocal
cd /d "%~dp0"
set PY=..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
set PYTHONIOENCODING=utf-8
"%PY%" late_book.py >> "logs\late_book.log" 2>&1
endlocal
