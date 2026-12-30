# Registers the laptop task "MacroFX option size record". Run once, from this folder:
#   powershell -ExecutionPolicy Bypass -File install_record.ps1            (add -Remove to take it away again)
# Weekdays at 22:40 UK: after the New York close and the 21:00 broadcast. Missed while the laptop was off: it runs when the laptop is back and catches up.
param([switch]$Remove)
$name = 'MacroFX option size record'
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false; Write-Host "removed $name"; exit }
$bat = Join-Path $PSScriptRoot 'run_record.bat'
$vbs = (Resolve-Path (Join-Path $PSScriptRoot '..\run_hidden.vbs')).Path
$act = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "//B //Nologo `"$vbs`" `"$bat`"" -WorkingDirectory $PSScriptRoot
$trg = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday, Tuesday, Wednesday, Thursday, Friday -At 22:40
$set = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName $name -Action $act -Trigger $trg -Settings $set -Force | Out-Null
Get-ScheduledTaskInfo -TaskName $name | Select-Object TaskName, NextRunTime
