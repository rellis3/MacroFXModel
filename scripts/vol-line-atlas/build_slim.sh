#!/bin/sh
# Slim replay levels for the atlas, for every market that has none on disk.
#   sh scripts/vol-line-atlas/build_slim.sh [WORKERS]
# Each worker is a separate python process that sets its own BELOW_NORMAL priority (u1_levels.py, via psutil), so the
# H.E.L.I.X. recorder still comes first. Output lands in replay_levels_slim/ (git-ignored), ~11 min a market.
# Re-running is safe: a market that already has files on disk is skipped, so a stopped run resumes where it left off.
cd "$(dirname "$0")/../vol-term-structure" || exit 1
W=${1:-3}
RL=../../analysis/output/vol-term-structure-surface/replay_levels
# the slim cache sits outside the OneDrive-synced repo; same default and override as u1_levels.py _slim_dir
SLIM=${VTS_SLIM_DIR:-${LOCALAPPDATA:+$LOCALAPPDATA/MacroFXModel/replay_levels_slim}}
SLIM=${SLIM:-$RL\_slim}
mkdir -p "$SLIM"
MK="EURUSD GBPUSD GOLD NQ USDJPY AUDUSD USDCAD EURGBP GBPJPY SPX500 DE30 UK100 DOW US2000 AUDCAD AUDCHF AUDJPY \
AUDNZD CADCHF CADJPY CHFJPY EURAUD EURCAD EURCHF EURJPY EURNZD GBPAUD GBPCAD GBPCHF GBPNZD NZDCAD NZDJPY NZDUSD \
USDCHF SILVER COPPER WTI BRENT PLATINUM PALLADIUM"
TODO=""
for m in $MK; do
  ls "$RL"/"$m"_20*.json      >/dev/null 2>&1 && continue   # full levels already in git
  ls "$SLIM"/"$m"_20*.json    >/dev/null 2>&1 && continue   # slim levels from an earlier run
  TODO="$TODO $m"
done
echo "workers=$W  slim cache=$SLIM"
echo "to build:$TODO"
printf '%s\n' $TODO | xargs -P "$W" -I{} sh -c 'VTS_U1_SLIM=1 python u1_levels.py {} >/dev/null 2>&1 && echo "done {} $(date +%H:%M)" || echo "FAILED {}"'
echo "slim build finished $(date +%H:%M)"
