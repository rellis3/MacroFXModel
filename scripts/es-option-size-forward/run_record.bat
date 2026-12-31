@echo off
REM Records the day for es-option-size-forward (task "MacroFX option size record", weekdays 22:40 UK). Started through scripts\run_hidden.vbs, so no window appears.
REM Exit 0 = nothing missing, 4 = a session could not be recorded, 1 = the script failed. Log: logs\record.log. Needs no Gateway and no credentials.
setlocal
cd /d "%~dp0"
set PY=..\..\.venv\Scripts\python.exe
if not exist "%PY%" set PY=python
if not exist "logs" mkdir "logs"
set PYTHONIOENCODING=utf-8
"%PY%" record.py %* >> "logs\record.log" 2>&1
set RC=%ERRORLEVEL%
echo [%date% %time%] exit %RC% >> "logs\record.log"
endlocal & exit /b %RC%
