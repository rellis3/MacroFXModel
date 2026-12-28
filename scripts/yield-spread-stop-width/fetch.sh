#!/bin/sh
# fetch.sh DIR : hourly bars from the live site (read only), FRED csvs, Bank Rate. Stops at the lockbox cut, 2026-08-21.
cd "$1" || exit 1; U=https://macrofxmodel-production.up.railway.app
for s in EUR_USD GBP_USD USD_JPY AUD_USD USD_CAD USD_CHF; do for r in 2005-01-01:2010-12-31 2011-01-01:2016-12-31 2017-01-01:2021-12-31 2022-01-01:2026-08-21; do
  curl -sS -m 90 "$U/api/ohlc-range?symbol=$s&granularity=H1&from=${r%%:*}&to=${r##*:}" -o "${s}_${r%%-*}.json"; done; done
for s in GS2 DFF IRSTCI01JPM156N IRSTCI01DEM156N IR3TIB01AUM156N IRSTCI01CAM156N IR3TIB01CHM156N; do curl -sS -m 30 "https://fred.stlouisfed.org/graph/fredgraph.csv?id=$s" -o $s.csv; done
curl -sS -m 30 -A "Mozilla/5.0" "https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2004&Dateto=21/Aug/2026&SeriesCodes=IUDBEDR&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N" -o boe.csv
