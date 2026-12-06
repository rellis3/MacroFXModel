#!/bin/sh
# swing-monitor-test3 + commodity-rules-heldout data pull (read-only, public). Usage: sh fetch.sh <dataDir>
# FX: Yahoo daily FX from 2004 via scripts/midnight-daily-bias-backfill/fetch.mjs (London-midnight opens).
# 2y yields (central-bank files, history): FRED DGS2, ECB YC SR_2Y, BoE GLC archive + latest zip, MoF jgbcme_all,
#   BoC Valet BD.CDN.2YR.DQ.YLD, RBA F2 hist xls + current csv -> y2.json by build_y2.py.
# Futures: Yahoo <sym>=F daily from 2004 (ES NQ YM RTY NIY GC SI CL HG + held-out PL BZ NG).
# Drivers: Yahoo ^VIX HYG ^GSPC DX-Y.NYB CL=F; FRED DFII10 T10YIE WALCL WTREGEN RRPONTSYD (fredgraph, latest vintage).
set -e
D=${1:?dataDir}; mkdir -p $D/raw $D/fut $D/drv
UA="Mozilla/5.0"; P1=1072915200
y() { curl -s -m 120 -A "$UA" -o "$2" "https://query1.finance.yahoo.com/v8/finance/chart/$1?period1=$P1&period2=1796400000&interval=1d"; echo "$1 $(wc -c <"$2")"; }
for s in ES NQ YM RTY NIY GC SI CL HG PL BZ NG; do y "$s=F" $D/fut/$s.json; done
y '%5EVIX' $D/drv/y_VIX.json; y HYG $D/drv/y_HYG.json; y '%5EGSPC' $D/drv/y_GSPC.json; y DX-Y.NYB $D/drv/y_DXYNYB.json; y CL=F $D/drv/y_CLF.json
for s in DFII10 T10YIE WALCL WTREGEN RRPONTSYD DGS2; do
  for t in 1 2 3; do curl -s -m 180 -o $D/drv/$s.csv "https://fred.stlouisfed.org/graph/fredgraph.csv?id=$s&cosd=2003-01-01" && [ -s $D/drv/$s.csv ] && break; done; echo "$s $(wc -l <$D/drv/$s.csv)"; done
c() { curl -s -m 180 -A "$UA" -o "$D/raw/$2" "$1"; echo "$2 $(wc -c <"$D/raw/$2")"; }
c "https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/glcnominalddata.zip" boe_arch.zip
c "https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/latest-yield-curve-data.zip" boe_latest.zip
c "https://www.rba.gov.au/statistics/tables/xls-hist/f02dhist.xls" rba_f2hist.xls
c "https://www.rba.gov.au/statistics/tables/csv/f2-data.csv" rba_f2.csv
c "https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/historical/jgbcme_all.csv" jgb_all.csv
c "https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/jgbcme.csv" jgb_cur.csv
c "https://www.bankofcanada.ca/valet/observations/BD.CDN.2YR.DQ.YLD/json?start_date=2003-01-01" boc.json
c "https://data-api.ecb.europa.eu/service/data/YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y?format=csvdata&startPeriod=2004-01-01" ecb.csv
PERIOD1=$P1 node scripts/midnight-daily-bias-backfill/fetch.mjs $D
