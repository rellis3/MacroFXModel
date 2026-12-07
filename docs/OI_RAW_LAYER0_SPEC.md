# OI raw archive (layer 0): data spec for ingestion

**Who this is for:** a language model or developer who has to read the daily CME options open-interest captures
correctly. It covers where a day is fetched from, what the JSON looks like, how to parse each raw text table, how to turn
CME prices into spot levels, and the traps. A tested reference parser is at the end.

Checked on 2026-12-07 against all 11 instruments. The reference parser reproduces the production server's primary-expiry
choice and max pain on every instrument (see "Validation").

---

## 1. What a day is

- **Source:** CME QuikStrike, copied as tab-separated text from five of its views. An automated job captures it once a
  weekday morning, about 06:45 UTC.
- **Stored:** one key per calendar date, `oi_raw_YYYY-MM-DD`. Kept 365 days; the first is `oi_raw_2026-08-20`. Dates are
  London dates.
- **Weekends and holidays:** the key for a day with no new capture holds a **copy of the last capture**. For example
  `oi_raw_2026-12-05` (Sat) and `oi_raw_2026-12-06` (Sun) both carry Friday 2026-12-04's capture. **Deduplicate on
  `savedAtMs`**, not on the date.
- **Layer 0 means untouched:** this is the text as captured. Everything the site shows is derived from it on layer 1
  (`/api/oi-store`, `/api/core/oi`).

## 2. Fetching

```yaml
openapi: 3.1.0
info:
  title: MacroFX OI raw archive (layer 0)
  version: "1.0"
  description: >
    One CME QuikStrike options capture per date for 11 instruments. Read with the generic key-value reader; the value
    is a JSON envelope { data, timestamp }. A date with no capture returns the JSON literal null.
servers:
  - url: https://macrofxmodel-production.up.railway.app
paths:
  /api/kv/get:
    get:
      summary: One day's raw capture
      parameters:
        - name: key
          in: query
          required: true
          description: oi_raw_ followed by the London date, e.g. oi_raw_2026-12-07
          schema: { type: string, pattern: "^oi_raw_\\d{4}-\\d{2}-\\d{2}$" }
      responses:
        "200":
          description: The day's envelope, or null when the date has no capture.
          content:
            application/json:
              schema:
                oneOf:
                  - $ref: "#/components/schemas/RawDay"
                  - type: "null"
components:
  schemas:
    RawDay:
      type: object
      required: [data]
      properties:
        timestamp: { type: integer, description: "ms since epoch the key was last written (not the capture time; use savedAtMs)" }
        data:
          type: object
          description: >
            Keyed by instrument: EUR/USD, GBP/USD, USD/JPY, AUD/USD, USD/CAD, USD/CHF, XAU/USD, NAS100_USD, US30_USD,
            SPX500_USD, US2000_USD.
          additionalProperties: { $ref: "#/components/schemas/RawInstrument" }
    RawInstrument:
      type: object
      required: [rawOI, spot, basis, savedAtMs]
      properties:
        rawOI:     { type: string, description: "Open interest, strike x expiry matrix (section 4.1). CME price terms." }
        rawChg:    { type: string, description: "Change in open interest since the prior day, same matrix layout as rawOI; signed." }
        rawVol:    { type: string, description: "Traded options volume per strike, all expiries summed (section 4.2)." }
        rawIV:     { type: string, description: "One expiry's settlement sheet: prices, implied vol, OI per strike (section 4.3). Optional." }
        rawIVTerm: { type: string, description: "One row per expiry: ATM straddle, implied vol, OI (section 4.4). Optional." }
        spot:      { type: number, description: "Spot (CFD) price of the instrument at capture, in the instrument's normal quote (USD/JPY ~ 160)." }
        futures:   { type: number, description: "Front futures price used for the basis at capture, in CME terms (6J ~ 0.0062)." }
        basis:     { type: number, description: "Spot-terms basis at capture. Non-inverted: futures - spot. Inverted (USD/JPY, USD/CAD, USD/CHF): 1/futures - spot." }
        dte:       { type: number, description: "Days to expiry of the instrument's main (primary) expiry, as recorded at capture." }
        savedAtMs: { type: integer, description: "Capture time, ms since epoch (UTC). The real timestamp of the data." }
```

**Access note:** this reader currently answers without a login. Treat the base URL as private.

## 3. Instruments

| Key | CME product | Strikes quoted as | Inverted? | Spot level from CME price K |
|---|---|---|---|---|
| EUR/USD | 6E (EUU) | USD per EUR | no | K − basis |
| GBP/USD | 6B (GBU) | USD per GBP | no | K − basis |
| AUD/USD | 6A (ADU) | USD per AUD | no | K − basis |
| USD/JPY | 6J (JPU) | USD per JPY (~0.0062) | **yes** | 1/K − basis |
| USD/CAD | 6C (CAU) | USD per CAD (~0.70) | **yes** | 1/K − basis |
| USD/CHF | 6S (CHU) | USD per CHF (~1.18) | **yes** | 1/K − basis |
| XAU/USD | GC (OG) | USD per oz | no | K − basis |
| NAS100_USD | NQ | index points | no | K − basis |
| US30_USD | YM | index points | no | K − basis |
| SPX500_USD | ES | index points | no | K − basis |
| US2000_USD | RTY (RTO) | index points | no | K − basis |

For the inverted three, a CME **call** is a call on the foreign currency, which is a **put on the USD pair**. When you
convert, calls and puts swap meaning, and a high strike becomes a low spot level.

## 4. The raw text fields

General rules for every field:

- Lines end in `\r\n` (sometimes `\n`): strip `\r`. Cells are separated by a TAB.
- Numbers can carry thousands separators (`1,241`): remove commas before parsing.
- **An empty cell means zero**, not missing. Keep empty cells when splitting so the columns stay aligned.
- All prices and strikes in the raw text are in **CME terms**, not spot.

### 4.1 `rawOI` and `rawChg`: the strike × expiry matrix

Three blocks, top to bottom:

**(a) Underlying block**: one futures contract per expiry column, transposed. Column 1 holds the **underlying futures
code**; column 0 of the **next** line holds that code's settle price. It ends with a line holding only the last price.

```
	NQZ6            <- expiry column 0's underlying is NQZ6 ...
26738.75	NQZ6    <- ... priced 26738.75; expiry column 1's underlying is NQZ6 ...
...
26738.75	NQH7    <- after NQZ6 expires, later weeklies reference NQH7
27043.75            <- last column's underlying price
```

**(b) Expiry block**: starts at the line whose column 0 is `STRIKE`. Column 1 holds the **option expiry code**;
column 0 of the **next** line holds that expiry's `N DTE` label. Same one-line offset as block (a).

```
STRIKE	Q1AZ6   <- expiry column 0 = Q1AZ6 ...
1 DTE	Q2BZ6   <- ... at 1 DTE; expiry column 1 = Q2BZ6 ...
2 DTE	Q2CZ6
...
15 DTE	NEZ6    <- expiry column 12 = NEZ6 ...
25 DTE          <- ... at 25 DTE
```

**(c) Column header and data**: a line made only of `C` and `P` cells (after two empty cells) marks the start of the
data. The number of expiries is the number of C/P cells ÷ 2. Each data line is:

```
strike <TAB> call(e0) <TAB> put(e0) <TAB> call(e1) <TAB> put(e1) ... call(eN-1) <TAB> put(eN-1)
```

```
26500	11	198		45	3	406	2	99	373	152	2	21		5				2	266	1,241	8	70			99	120
```

So column 0 is the strike, and cells `2e+1`, `2e+2` are the call and put OI of expiry `e`. Strikes run low to high;
far strikes are often all empty.

`rawChg` has the identical layout, holding the **signed change** in OI since the prior session.

Rules the production parser follows:

- Trust the expiry codes only when there are exactly as many as expiry columns. Some captures carry a short header; then
  the codes cannot be aligned, so leave them unknown.
- Code shape: `^[A-Z0-9]{2,5}[FGHJKMNQUVXZ]\d$` with at least one letter. The last two characters are month letter and
  year digit (`Z6` = December 2026).
- **DTE in this header** is the whole number of calendar days to the expiry time, rounded up, counted from the capture
  moment. It is **not** comparable with the DTE in `rawIVTerm` (see 4.4). To match expiries across tables, join on the
  **code**, never on DTE.

### 4.2 `rawVol`: traded volume

Two columns per line, already summed over all expiries, sorted heaviest first:

```
26500	3347
26250	2769
```

(Older captures may hold a full matrix like `rawOI`. If you find a `C`/`P` header line, parse it as a matrix and sum
call + put across all expiries.)

### 4.3 `rawIV`: one expiry's settlement sheet

```
NASDAQ 100 (NQ|NQ) NQZ6 (11.33 DTE) vs 26701 (-236.75) - Settles
CALL		PUT	VOLATILITY	Basis Point Volatility	Black-Scholes Volatility	OPEN INTEREST
CHG	PRIOR	SETTLE	STRIKE	SETTLE	PRIOR	CHG	SETTLE	PRIOR	CHG	CALL	CALL CHG	PUT	PUT CHG
-494.5	1359.25	864.75	26500	427.5	204.25	223.25	30.28	28.63	1.66	266	4	1,241	54
```

- **Title line:** `<product> (<option root>|<futures root>) <expiry code> (<fractional DTE> DTE) vs <underlying price> (<change>)`.
  The expiry is normally the instrument's primary expiry.
- **Data line** (a numeric strike in column 3, a positive vol in column 7):

| col | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| field | call chg | call prior | call settle | **strike** | put settle | put prior | put chg | **IV %** | IV prior % | IV chg | call OI | call OI chg | put OI | put OI chg |

Implied vol is in **percent** (30.28 = 30.28%). Lines with no settle vol are skipped. The sheet covers about 31 strikes
around the money.

### 4.4 `rawIVTerm`: one row per expiry

```
SYMBOL	DTE	EXPIRATION
DATE
DATE	FUTURE PRICE	STRADDLE PRICE	VOLATILITY	OPEN INTEREST
NQZ6	14	18/12/2026	26950	26937.75	27656.5	-718.75	1174.25	1296	-121.75	28.34	26.73	1.61	4	1	51	0
```

A data line has a `dd/mm/yyyy` date in column 2 (that is how to tell it from `rawIV`):

| col | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| field | expiry code | DTE | expiry date (dd/mm/yyyy) | ATM strike | future settle | future prior | future chg | straddle settle | straddle prior | straddle chg | **IV %** | IV prior % | IV chg | call OI | call OI chg | put OI | put OI chg |

- **DTE here** is calendar days from the **settlement date** (the prior session), so it runs a few days higher than the
  `rawOI` header's DTE on a Monday. NQZ6 on 2026-12-07 shows 14 here and 11 in `rawOI`. Same expiry, different clocks.
- The ATM straddle is the market's priced move to that expiry. The one-day move used across the site is
  `spot × IV% / 100 / √252` from the nearest expiry.

### 4.5 Scalars

`spot`, `futures`, `basis`, `dte`, `savedAtMs` as in section 2. `basis` is fixed at capture and is the one to use for
that day's conversions. The live store (`/api/oi-store`) refreshes the basis through the day, so its spot levels differ
slightly from a conversion with the archived basis. Its strikes do not.

## 5. Turning it into levels (what the site does on layer 1)

1. **Primary expiry** (the book the walls and max pain come from): for each expiry column, sum call + put OI over
   strikes within ±3% of the anchor, where the anchor is the first column's underlying price. If the anchor sits
   outside 0.5×–1.5× the strike range, use the median strike instead. The column with the most near-money OI wins;
   ties go to the smaller DTE. If no column has near-money OI, use total OI.
2. **Max pain** for that expiry: the strike S that minimises Σ callOI(K)·max(0, S−K) + Σ putOI(K)·max(0, K−S).
3. **To spot:** level = K − basis, or 1/K − basis for the inverted three.
4. **Walls:** the site's call and put walls are **not** simply the largest-OI strike. They use near-money strength
   rules (a multiple of the median OI, persistence across expiries). Don't expect "argmax OI" to match `/api/oi-store`
   `callWall` / `putWall`.

## 6. Pitfalls

- **Joining expiries on DTE**: wrong. DTE is counted on different clocks in different tables. Join on the code.
- **Dropping empty cells when splitting**: misaligns every column to the right. Split on TAB and keep empties.
- **Forgetting inversion** on USD/JPY, USD/CAD, USD/CHF: levels land on the wrong side and in the wrong units.
- **Treating weekend keys as new data**: dedupe on `savedAtMs`.
- **Using `timestamp` as the capture time**: it is the last write of the key. Use `savedAtMs`.
- **Comparing archived spot levels with the live store's**: the basis differs; compare strikes.
- **Taking the first number in the header as the front future**: it is the first expiry column's underlying settle.
  For a live futures price at capture use `futures`.

## 7. Validation (2026-12-07 capture)

The reference parser below against the server's own parse (`/api/oi-store`) of the same capture:

| Instrument | Expiries | Strikes | Primary (parser) | Primary (server) | Max pain, CME (parser / server) |
|---|---|---|---|---|---|
| EUR/USD | 19 | 86 | EUUF7 32 DTE | EUUF7 32 DTE | 1.135 / 1.135 |
| GBP/USD | 19 | 95 | BP2Z6 4 DTE | BP2Z6 4 DTE | 1.31 / 1.31 |
| USD/JPY | 19 | 81 | JPUF7 32 DTE | JPUF7 32 DTE | 0.00635 / 0.00635 |
| AUD/USD | 19 | 81 | ADUG7 60 DTE | ADUG7 60 DTE | 0.665 / 0.665 |
| XAU/USD | 10 | 943 | OGF7 22 DTE | OGF7 22 DTE | 3820 / 3820 |
| USD/CAD | 19 | 101 | CAUG7 60 DTE | CAUG7 60 DTE | 0.695 / 0.695 |
| USD/CHF | 7 | 68 | SF2Z6 4 DTE | SF2Z6 4 DTE | 1.19 / 1.19 |
| NAS100_USD | 13 | 545 | NQZ6 11 DTE | NQZ6 11 DTE | 28000 / 28000 |
| US30_USD | 3 | 232 | YMZ6 11 DTE | YMZ6 11 DTE | 50400 / 50400 |
| SPX500_USD | 21 | 538 | ESZ6 11 DTE | ESZ6 11 DTE | 7450 / 7450 |
| US2000_USD | 13 | 102 | RTOZ6 11 DTE | RTOZ6 11 DTE | 2800 / 2800 |

## 8. Reference parser (Python 3, standard library only)

Run: `python oi_raw_parse.py day.json`, where `day.json` is the body returned for one `oi_raw_YYYY-MM-DD`.

```python
"""Reference parser for the OI layer-0 raw archive (oi_raw_YYYY-MM-DD).

Mirrors the production parser in js/oi.js (_matrixRows, pickPrimaryExpiry, parseIVSettlement,
parseSettlementTermStructure). Pure standard library.
"""
import json
import re
import sys

NUM = re.compile(r"^-?\d+(\.\d+)?$")
CODE = re.compile(r"^[A-Z0-9]{2,5}[FGHJKMNQUVXZ]\d$")
INVERTED = {"USD/JPY", "USD/CAD", "USD/CHF"}


def num(s):
    t = str(s or "").replace(",", "").strip()
    return float(t) if NUM.match(t) else None


def parse_matrix(raw):
    """rawOI / rawChg: strike x expiry matrix of (call, put)."""
    if not raw:
        return None
    lines = raw.replace("\r", "").split("\n")
    hdr = next((i for i, ln in enumerate(lines)
                if len([c for c in ln.split("\t") if c.strip()]) >= 4
                and all(c.strip() in ("C", "P") for c in ln.split("\t") if c.strip())), -1)
    if hdr < 0:
        return None
    strike_row = next(i for i in range(hdr) if lines[i].split("\t")[0].strip().upper() == "STRIKE")
    # Underlying block (rows 0..strike_row-1): transposed, code in col 1, the price for
    # that code sits in col 0 of the NEXT row.
    und_codes = [ln.split("\t")[1].strip() for ln in lines[:strike_row] if len(ln.split("\t")) > 1 and ln.split("\t")[1].strip()]
    und_prices = [num(ln.split("\t")[0]) for ln in lines[1:strike_row]]
    # Expiry block (strike_row..hdr-1): expiry code in col 1, its "N DTE" label in col 0 of the NEXT row.
    exp_codes = [ln.split("\t")[1].strip() for ln in lines[strike_row:hdr]
                 if len(ln.split("\t")) > 1 and CODE.match(ln.split("\t")[1].strip())]
    dtes = [int(m.group(1)) for ln in lines[strike_row + 1:hdr] for m in [re.match(r"\s*(-?\d+)\s*DTE", ln)] if m]
    n_exp = len([c for c in lines[hdr].split("\t") if c.strip()]) // 2
    expiries = []
    for e in range(n_exp):
        expiries.append({
            "col": e,
            "code": exp_codes[e] if len(exp_codes) == n_exp else None,   # trust codes only when the count matches
            "dte": dtes[e] if e < len(dtes) else None,
            "underlying": und_codes[e] if e < len(und_codes) else None,
            "underlyingSettle": und_prices[e] if e < len(und_prices) else None,
        })
    rows = []
    for ln in lines[hdr + 1:]:
        cells = ln.split("\t")
        k = num(cells[0]) if cells else None
        if k is None or k <= 0:
            continue
        cp = []
        for j in range(1, 1 + 2 * n_exp, 2):
            c = num(cells[j]) if j < len(cells) else None
            p = num(cells[j + 1]) if j + 1 < len(cells) else None
            cp.append((c or 0.0, p or 0.0))
        rows.append({"strike": k, "cp": cp})
    return {"expiries": expiries, "rows": rows}


def parse_volume(raw):
    """rawVol: 'strike<TAB>volume' lines, all expiries summed, heaviest first."""
    out = []
    for ln in (raw or "").replace("\r", "").split("\n"):
        c = ln.split("\t")
        if len(c) >= 2 and num(c[0]) is not None and num(c[1]) is not None:
            out.append({"strike": num(c[0]), "volume": num(c[1])})
    return out


def parse_iv(raw):
    """rawIV: one expiry's settlement sheet (per strike)."""
    if not raw:
        return None
    title = raw.split("\n", 1)[0]
    m_code = re.search(r"\(([A-Z0-9|]+)\)\s*([A-Z0-9][A-Z0-9]{2,4}\d)\s*\(", title)
    m_dte = re.search(r"(-?\d*\.?\d+)\s*DTE", title)
    m_fut = re.search(r"\bvs\s+([\d,]+\.?\d*)", title)
    rows = []
    for ln in raw.replace("\r", "").split("\n"):
        c = ln.split("\t")
        if len(c) < 8 or num(c[3]) is None or not (num(c[7]) or 0) > 0:
            continue
        g = lambda j: num(c[j]) if j < len(c) else None
        rows.append({"strike": g(3), "callSettle": g(2), "callPrior": g(1), "callChg": g(0),
                     "putSettle": g(4), "putPrior": g(5), "putChg": g(6),
                     "ivPct": g(7), "ivPriorPct": g(8), "ivChgPct": g(9),
                     "callOI": g(10) or 0, "callOIChg": g(11) or 0, "putOI": g(12) or 0, "putOIChg": g(13) or 0})
    return {"expiryCode": m_code.group(2) if m_code else None,
            "dte": float(m_dte.group(1)) if m_dte else None,
            "futuresAtCapture": num(m_fut.group(1)) if m_fut else None,
            "rows": rows}


def parse_iv_term(raw):
    """rawIVTerm: one row per expiry (ATM straddle, vol, OI)."""
    out = []
    for ln in (raw or "").replace("\r", "").split("\n"):
        c = ln.split("\t")
        if len(c) < 14 or not re.match(r"^\d{1,2}/\d{1,2}/\d{2,4}$", c[2].strip()):
            continue
        g = lambda j: num(c[j]) if j < len(c) else None
        d, mth, y = c[2].strip().split("/")
        out.append({"symbol": c[0].strip(), "dte": g(1), "expiry": f"{y}-{int(mth):02d}-{int(d):02d}",
                    "atmStrike": g(3), "futureSettle": g(4), "futurePrior": g(5), "futureChg": g(6),
                    "straddleSettle": g(7), "straddlePrior": g(8), "straddleChg": g(9),
                    "ivPct": g(10), "ivPriorPct": g(11), "ivChgPct": g(12),
                    "callOI": g(13) or 0, "callOIChg": g(14) or 0, "putOI": g(15) or 0, "putOIChg": g(16) or 0})
    return out


def primary_expiry(m, band_frac=0.03):
    """The expiry the bot's walls come from: most OI within +-3% of the first underlying price; ties -> nearer DTE."""
    rows, exps = m["rows"], m["expiries"]
    strikes = sorted(r["strike"] for r in rows)
    anchor = exps[0]["underlyingSettle"] if exps else None
    if anchor is None or not (strikes[0] * 0.5 <= anchor <= strikes[-1] * 1.5):
        anchor = strikes[len(strikes) // 2]
    band = abs(anchor) * band_frac
    n = len(exps)
    near, tot = [0.0] * n, [0.0] * n
    for r in rows:
        is_near = abs(r["strike"] - anchor) <= band
        for e in range(n):
            oi = abs(r["cp"][e][0]) + abs(r["cp"][e][1])
            tot[e] += oi
            if is_near:
                near[e] += oi
    score = near if any(near) else tot
    best = 0
    for e in range(1, n):
        if score[e] > score[best] or (score[e] == score[best] and (exps[e]["dte"] or 1e9) < (exps[best]["dte"] or 1e9)):
            best = e
    return best


def max_pain(strikes, calls, puts):
    best, best_pain = None, None
    for s in strikes:
        pain = sum(c * max(0, s - k) for k, c in zip(strikes, calls)) + sum(p * max(0, k - s) for k, p in zip(strikes, puts))
        if best_pain is None or pain < best_pain:
            best, best_pain = s, pain
    return best


def to_spot(cme_price, pair, basis):
    """CME strike/price -> spot-equivalent level, as the server does: K - basis (1/K - basis for USD/JPY, USD/CAD, USD/CHF)."""
    return (1.0 / cme_price if pair in INVERTED else cme_price) - basis


if __name__ == "__main__":
    day = json.load(open(sys.argv[1], encoding="utf-8"))
    data = day.get("data", day)
    for pair, inst in data.items():
        m = parse_matrix(inst["rawOI"])
        b = primary_expiry(m)
        e = m["expiries"][b]
        ks = [r["strike"] for r in m["rows"]]
        cs = [abs(r["cp"][b][0]) for r in m["rows"]]
        ps = [abs(r["cp"][b][1]) for r in m["rows"]]
        mp = max_pain(ks, cs, ps)
        cw = max(zip(cs, ks))[1]   # largest-OI strike, NOT the site's wall rule (section 5.4)
        pw = max(zip(ps, ks))[1]
        iv, term = parse_iv(inst.get("rawIV")), parse_iv_term(inst.get("rawIVTerm"))
        print(f"{pair:11s} expiries={len(m['expiries']):2d} strikes={len(m['rows']):3d} primary={e['code']} {e['dte']}DTE "
              f"maxPain={mp} (spot {to_spot(mp, pair, inst['basis']):.5g}) maxCallOI@{cw} maxPutOI@{pw} "
              f"vol={len(parse_volume(inst.get('rawVol')))} iv={iv['expiryCode'] if iv else None}/{len(iv['rows']) if iv else 0} term={len(term)}")
```
