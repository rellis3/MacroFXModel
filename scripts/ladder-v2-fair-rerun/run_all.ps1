# ladder-v2-fair-rerun: one command for the laptop (forge/LADDER_V2_FAIR_RERUN_PREREG.md).
#   powershell -ExecutionPolicy Bypass -File scripts\ladder-v2-fair-rerun\run_all.ps1            (every instrument, 4 workers)
#   powershell -ExecutionPolicy Bypass -File scripts\ladder-v2-fair-rerun\run_all.ps1 -Workers 3 NQ GOLD
# Rebuilds and re-scores every ladder-v2 sigma-race cell with LADDER_LOCK=2026-08-21 and neutral regime groups into
# analysis\output\ladder-v2-fair-rerun\<sym>\ (banked folders untouched), at BelowNormal priority (CLAUDE.md: the
# H.E.L.I.X. recorder comes first). Resumable: run it again after a stop. Then the summary script runs.
param([int]$Workers = 4, [Parameter(ValueFromRemainingArguments = $true)][string[]]$Syms)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $root
$env:LADDER_LOCK = '2026-08-21'
$env:LADDER_REGIME = 'neutral'
$env:PYTHONIOENCODING = 'utf-8'
python scripts\ladder-v2\test_regime_grouping.py
if ($LASTEXITCODE -ne 0) { throw 'regime-grouping tests failed: nothing run' }
$argList = @('scripts\ladder-v2-fair-rerun\run_all.py', '--workers', "$Workers") + $Syms
$p = Start-Process python -ArgumentList $argList -NoNewWindow -PassThru
$p.PriorityClass = 'BelowNormal'
$p.WaitForExit()
if ($p.ExitCode -ne 0) { throw "run_all.py exited $($p.ExitCode); see analysis\output\ladder-v2-fair-rerun\logs" }
$s = Start-Process python -ArgumentList 'scripts\ladder-v2-fair-rerun\summarise.py' -NoNewWindow -PassThru
$s.PriorityClass = 'BelowNormal'
$s.WaitForExit()
Write-Host 'Done: analysis\output\ladder-v2-fair-rerun\RESULTS.md. Commit that folder (results only) and bank per the prereg section 8.'
