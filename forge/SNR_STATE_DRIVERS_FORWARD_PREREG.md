# snr-state-drivers-forward: does the driver state still carry over on data that did not exist when it was frozen?

**Pre-registered 2026-12-25.** Confirms `snr-state-drivers`.

- **Frozen**: `scripts/snr-state/lib.py` `drv_rows` as committed with this file: 63-session R-squared, the asset's own expanding thirds, the three drivers, the 14 main markets, month horizon.
- **Data**: states dated from 2026-12-28 on. Prices and 2-year yields are already stored daily by other jobs, so there is no new recorder; the yield file and minute cache are refreshed before scoring. A market whose yield source has stopped (CHF today) is left out and named.
- **Score**: chance the next month is high-driver after a high state minus after a low state, block bootstrap over dates (63 sessions), seed 20261225, B = 2000.
- **Confirmed** if the gap is above 0 with a 95% interval excluding 0. **Failed** if the interval lies wholly below +10 points. Anything else: not settled, read once more a year later.
- **Read once, on or after 2028-01-31.** With about a year of data the expected standard error is near 12 points against an in-sample gap of 33.
- Nothing is refitted. No trade is involved.
