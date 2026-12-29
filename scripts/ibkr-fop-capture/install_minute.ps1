# Registers the laptop task "MacroFX FOP minute" (one-minute S&P options capture). Run once, from this folder:
#   powershell -ExecutionPolicy Bypass -File install_minute.ps1            (add -Remove to take it away again)
# It starts every 15 minutes from 13:25 to 21:10 UK time on weekdays. minute.py itself keeps New York hours and leaves at once when a session is already
# being recorded, so the repeats only matter after a crash. Missed while the laptop was asleep: it starts when the laptop is back.
param([switch]$Remove)
$name = 'MacroFX FOP minute'
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false; Write-Host "removed $name"; exit }
$bat = Join-Path $PSScriptRoot 'run_minute.bat'
$vbs = (Resolve-Path (Join-Path $PSScriptRoot '..\run_hidden.vbs')).Path
$act = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "//B //Nologo `"$vbs`" `"$bat`"" -WorkingDirectory $PSScriptRoot
$trg = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday, Tuesday, Wednesday, Thursday, Friday -At 13:25
$trg.Repetition = (New-ScheduledTaskTrigger -Once -At 13:25 -RepetitionInterval (New-TimeSpan -Minutes 15) -RepetitionDuration (New-TimeSpan -Hours 7 -Minutes 45)).Repetition
$set = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 9)
Register-ScheduledTask -TaskName $name -Action $act -Trigger $trg -Settings $set -Force | Out-Null
Get-ScheduledTaskInfo -TaskName $name | Select-Object TaskName, NextRunTime
