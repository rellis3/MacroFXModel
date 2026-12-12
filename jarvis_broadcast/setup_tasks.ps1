# jarvis_broadcast/setup_tasks.ps1: registers the H.E.L.I.X. scheduled tasks on the laptop. It ADDS tasks that do not exist yet, with ONE exception: the task it owns
# named exactly "Helix Weekly Recap" is deleted and re-created when its trigger is not yet Saturdays 09:00 (it moved from Friday 22:00 on 28 Nov 2026), and the retired
# "Helix Podcast Daily" it used to register is deleted.
# The existing "Jarvis Broadcast" (07:00), "Jarvis Broadcast Evening" (21:00) and "Jarvis Desk Run" (06:30) tasks are never read, changed or removed.
#
#   powershell -ExecutionPolicy Bypass -File jarvis_broadcast\setup_tasks.ps1 -WhatIf    show what would be registered, change nothing
#   powershell -ExecutionPolicy Bypass -File jarvis_broadcast\setup_tasks.ps1            register the missing ones
#
# Tasks (all "run only when the user is logged on": they drive a real browser window):
#   Helix Weekly Recap     Saturdays 09:00                       run_weekly.bat         the week in review (the week to Friday); window Sat 07:00 - Sun 12:00
#   Helix Week Ahead       Sundays 18:00                         run_weekahead.bat      the week ahead, before the Asia open; window Sun 16:00-23:59
#   Helix Release Special  weekdays 07:00, every 10 min to 22:30 run_special_check.bat  exits at once unless a rank-3 release printed 30-80 min ago has no special
#   Helix Upload Retry     daily 08:15, every 2 h to 23:15       run_upload_retry.bat   retries failed uploads; exits at once when there are none
#   (Helix Podcast Daily   retired 2026-12-06: deleted if found; the podcast is weekly plus release flashes)
#   Helix Podcast Weekly   Sundays 18:50                         run_podcast.bat weekly the weekly deep dive (no browser), after the 18:00 week ahead; window Sun 18:30-23:59
#   The themed shows (2026-12-12), each with a same-day catch-up (the build exits at once when the episode is already on the feed), no console window:
#   Helix Podcast Profile      Mondays 19:30 (22:00)    run_podcast.bat profile      Market Profiles, one market a week
#   Helix Podcast How It Works Tuesdays 18:30 (22:00)   run_podcast.bat howitworks   one mechanism from the ground up
#   Helix Podcast Diary        Wednesdays 19:30 (22:00) run_podcast.bat diary        the research diary (PRIVATE feed)
#   Helix Podcast Teardown     Thursdays 18:30 (22:00)  run_podcast.bat teardown     one paper from the library
#   Helix Podcast Lesson       Saturdays 10:00 (15:00)  run_podcast.bat lesson       a Theory Lab class talked through
#   Helix Podcast Preview      Sun-Thu 17:45 (20:15)    run_podcast.bat preview      the night before a big release; exits at once when none is due
# The Short and the video's podcast episode need no task: they are made by the morning / evening runs. The release FLASH podcast needs none either: special_check.py builds it.
param([switch]$WhatIf)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$user = "$env:USERDOMAIN\$env:USERNAME"

function Add-HelixTask([string]$Name, [string]$Bat, $Trigger, [bool]$Wake, [bool]$CatchUp, [TimeSpan]$Limit, [string]$What, [string]$Arg = '', [bool]$Hide = $false) {
  if (Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue) { Write-Host "exists, left as it is: $Name"; return }
  $path = Join-Path $here $Bat
  if (-not (Test-Path $path)) { throw "missing $path" }
  if ($WhatIf) { Write-Host "would register: $Name -> $path $Arg  ($What)"; return }
  # The frequent checks run with no console window (owner, 2026-12-10: a command box kept popping up): wscript + run_hidden.vbs waits for the
  # batch, so the exit code and "do not start a new instance" still work. The recording tasks keep the plain launch.
  $hidden = $Hide -or (@('run_special_check.bat', 'run_upload_retry.bat') -contains $Bat)
  $action = if ($hidden) { New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('//B //Nologo "' + (Join-Path $here 'run_hidden.vbs') + '" "' + $path + '"' + $(if ($Arg) { ' ' + $Arg } else { '' })) -WorkingDirectory $here }
            elseif ($Arg) { New-ScheduledTaskAction -Execute $path -Argument $Arg -WorkingDirectory $here } else { New-ScheduledTaskAction -Execute $path -WorkingDirectory $here }
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit $Limit -MultipleInstances IgnoreNew
  $set.WakeToRun = $Wake
  $set.StartWhenAvailable = $CatchUp
  $prin = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $Name -Description $What -Action $action -Trigger $Trigger -Settings $set -Principal $prin | Out-Null
  Write-Host "registered: $Name"
}

# Saturday 09:00: the week in review. A missed start may run late; the recorder's window (Saturday 07:00 to Sunday 12:00) skips it after that.
# The old Friday 22:00 task of the same name is replaced: ONLY the task named exactly 'Helix Weekly Recap' is ever unregistered here.
$weekly = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Saturday -At '09:00'
$old = Get-ScheduledTask -TaskName 'Helix Weekly Recap' -ErrorAction SilentlyContinue
if ($old) {
  $sat = $old.Triggers | Where-Object { $_.DaysOfWeek -eq 64 -and ([datetime]$_.StartBoundary).ToString('HH:mm') -eq '09:00' }      # 64 = Saturday in the task's DaysOfWeek mask
  if ($sat) { Write-Host "already Saturdays 09:00: Helix Weekly Recap" }
  elseif ($WhatIf) { Write-Host "would delete and re-create: Helix Weekly Recap (Fridays 22:00 -> Saturdays 09:00)" }
  else { Unregister-ScheduledTask -TaskName 'Helix Weekly Recap' -Confirm:$false; Write-Host "deleted (to re-create at Saturdays 09:00): Helix Weekly Recap" }
}
Add-HelixTask 'Helix Weekly Recap' 'run_weekly.bat' $weekly $true $true (New-TimeSpan -Hours 2 -Minutes 30) 'H.E.L.I.X. week in review to YouTube (unlisted), Saturday mornings: the week to Friday. Telegram note from the server.'

# Sunday 18:00, before the Asia open: the week ahead. Wakes the laptop; a missed start runs when it is next on, and the recorder's window (Sunday 16:00-23:59) skips it after that.
$ahead = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At '18:00'
Add-HelixTask 'Helix Week Ahead' 'run_weekahead.bat' $ahead $true $true (New-TimeSpan -Hours 2 -Minutes 30) 'H.E.L.I.X. week ahead to YouTube (unlisted), Sunday evenings before the Asia open. Telegram note from the server.'

# Weekdays from 07:00, every 10 minutes for 15 h 30 min (to 22:30). No wake (it would wake the laptop 90 times a day) and no catch-up (a missed check does not matter).
$special = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday, Tuesday, Wednesday, Thursday, Friday -At '07:00'
$special.Repetition = (New-ScheduledTaskTrigger -Once -At '07:00' -RepetitionInterval (New-TimeSpan -Minutes 10) -RepetitionDuration (New-TimeSpan -Hours 15 -Minutes 30)).Repetition
Add-HelixTask 'Helix Release Special' 'run_special_check.bat' $special $false $false (New-TimeSpan -Hours 1 -Minutes 45) 'H.E.L.I.X. release special: records one short video 30-80 min after payrolls / CPI / a rate decision. Exits at once otherwise.'

# Every day from 08:15, every 2 hours for 15 h (to 23:15).
$retry = New-ScheduledTaskTrigger -Daily -At '08:15'
$retry.Repetition = (New-ScheduledTaskTrigger -Once -At '08:15' -RepetitionInterval (New-TimeSpan -Hours 2) -RepetitionDuration (New-TimeSpan -Hours 15)).Repetition
Add-HelixTask 'Helix Upload Retry' 'run_upload_retry.bat' $retry $false $true (New-TimeSpan -Minutes 45) 'H.E.L.I.X. upload retry queue: uploads a recorded video whose upload failed. Exits at once when the queue is empty.'

# The daily podcast is RETIRED (owner, 2026-12-06): the podcast is the WEEKLY discussion of what happened, plus a release flash when something big prints.
# The task this script used to register, named exactly 'Helix Podcast Daily', is removed here; no other task is touched. `run_podcast.bat daily --force` still builds one by hand.
if (Get-ScheduledTask -TaskName 'Helix Podcast Daily' -ErrorAction SilentlyContinue) {
  if ($WhatIf) { Write-Host "would delete (daily podcast retired): Helix Podcast Daily" }
  else { Unregister-ScheduledTask -TaskName 'Helix Podcast Daily' -Confirm:$false; Write-Host "deleted (daily podcast retired): Helix Podcast Daily" }
}

# Sundays 18:50: the weekly deep dive, after the 18:00 week ahead video (window Sunday 18:30-23:59).
# and 21:30, a catch-up: on 29 Nov a restart at 18:52 killed the only start and the week had no episode until it was rebuilt by hand. podcast_build.py
# exits at once when this week's episode is already on the feed, so the catch-up only builds when 18:50 did not finish.
$podWeekly = @((New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At '18:50'), (New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At '21:30'))
Add-HelixTask 'Helix Podcast Weekly' 'run_podcast.bat' $podWeekly $true $true (New-TimeSpan -Hours 2) 'H.E.L.I.X. weekly podcast deep dive (audio only, two voices) to the private feed, Sunday evenings. Telegram note from the server.' 'weekly'

# THE THEMED SHOWS (owner, 2026-12-12: "build the schedule and the missing weekly shows ... voiced by the Modal voices"). Each builds one episode a week: the server
# writes the script (Opus, the same task as the weekly), VibeVoice on Modal voices it with the transcript check, and it is published like the weekly.
# A same-day catch-up: podcast_build.py exits at once when the episode is already on the feed. No console window (wscript + run_hidden.vbs).
function Show-Triggers([string]$Day, [string[]]$Times) { @($Times | ForEach-Object { New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Day -At $_ }) }
Add-HelixTask 'Helix Podcast Profile' 'run_podcast.bat' (Show-Triggers 'Monday' @('19:30', '22:00')) $true $true (New-TimeSpan -Hours 2) 'H.E.L.I.X. podcast: Market Profiles, one market a week (Mondays). Telegram note from the server.' 'profile' $true
Add-HelixTask 'Helix Podcast How It Works' 'run_podcast.bat' (Show-Triggers 'Tuesday' @('18:30', '22:00')) $true $true (New-TimeSpan -Hours 2) 'H.E.L.I.X. podcast: How It Works, one mechanism a week (Tuesdays). Telegram note from the server.' 'howitworks' $true
Add-HelixTask 'Helix Podcast Diary' 'run_podcast.bat' (Show-Triggers 'Wednesday' @('19:30', '22:00')) $true $true (New-TimeSpan -Hours 2) 'H.E.L.I.X. podcast: the research diary, PRIVATE feed (Wednesdays). Telegram note from the server.' 'diary' $true
Add-HelixTask 'Helix Podcast Teardown' 'run_podcast.bat' (Show-Triggers 'Thursday' @('18:30', '22:00')) $true $true (New-TimeSpan -Hours 2) 'H.E.L.I.X. podcast: Paper Teardown, one paper a week (Thursdays). Telegram note from the server.' 'teardown' $true
Add-HelixTask 'Helix Podcast Lesson' 'run_podcast.bat' (Show-Triggers 'Saturday' @('10:00', '15:00')) $true $true (New-TimeSpan -Hours 2) 'H.E.L.I.X. podcast: Lesson companion, a Theory Lab class talked through (Saturdays). Telegram note from the server.' 'lesson' $true
$prev = @((New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday, Monday, Tuesday, Wednesday, Thursday -At '17:45'), (New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday, Monday, Tuesday, Wednesday, Thursday -At '20:15'))
Add-HelixTask 'Helix Podcast Preview' 'run_podcast.bat' $prev $false $true (New-TimeSpan -Hours 1 -Minutes 30) 'H.E.L.I.X. podcast: the release preview, the night before a big release (Sun-Thu). Exits at once when none is due.' 'preview' $true
