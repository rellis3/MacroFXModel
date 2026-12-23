"""Japan positioning history: MoF weekly portfolio flows and JPX weekly trading by investor type.

    python scripts/backtest_data/fetch_japan_flows.py            # both
    python scripts/backtest_data/fetch_japan_flows.py --only mof

MoF "International Transactions in Securities (weekly, designated major investors)", 2005-01 to now, one CSV:
  data/pit_macro/jp/mof_weekly.csv  week_start, week_end (Saturday), released, then 100 million yen columns
  assets_* = Japanese residents buying/selling FOREIGN securities; liab_* = non-residents buying/selling JAPANESE ones.
  net > 0 = net acquisition. released = week_end + 5 days (the Thursday 08:50 JST release, before the London open).
  The file holds the latest figures; MoF does not publish weekly vintages, so a small later revision is possible.

JPX "Trading by Type of Investors", weekly, Tokyo & Nagoya markets, 2016-01 to now (the archive pages go back to 2016):
  data/pit_macro/jp/jpx_weekly.csv  week_start, week_end, released, then <investor>_sales/_purchases/_net in thousand yen
  (foreigners, individuals, institutions, investment_trusts, business_cos, other_cos, financial_institutions, trust_banks,
  securities_cos, proprietary, brokerage, total). released = week_end + 6 days (JPX publishes on the 4th business day,
  15:30 JST, usually the Thursday; Friday is the safe floor). Raw files cached in data/pit_macro/jp/jpx_raw/.
"""
import argparse
import datetime as dt
import io
import re
import sys
import time
import urllib.request
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "pit_macro" / "jp"
MOF_URL = "https://www.mof.go.jp/policy/international_policy/reference/itn_transactions_in_securities/week.csv"
JPX = "https://www.jpx.co.jp"
JPX_ARCH = JPX + "/english/markets/statistics-equities/investor-type/00-00-archives-{:02d}.html"
UA = {"User-Agent": "research-data-fetch/1.0"}


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read()
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


# ---------------- MoF ----------------
MOF_COLS = []
for side in ("assets", "liab"):
    MOF_COLS += [f"{side}_equity_acq", f"{side}_equity_disp", f"{side}_equity_net",
                 f"{side}_ltdebt_acq", f"{side}_ltdebt_disp", f"{side}_ltdebt_net", f"{side}_subtotal_net",
                 f"{side}_stdebt_acq", f"{side}_stdebt_disp", f"{side}_stdebt_net", f"{side}_total_net"]


def _num(s):
    s = str(s).replace(",", "").strip()
    return float(s) if s not in ("", "nan", "-") else None


def parse_mof_period(p):
    # '2005．1．2〜 1．8' or '2026．9．27〜10．3' (full-width dots, wave dash)
    nums = [int(x) for x in re.findall(r"\d+", p)]
    if len(nums) < 5:
        return None
    if len(nums) >= 6 and nums[3] > 1900:          # '2006．12．31〜2007．1．6': the end carries its own year
        y, m1, d1, y2, m2, d2 = nums[:6]
    else:
        y, m1, d1, m2, d2 = nums[:5]
        y2 = y + (1 if m2 < m1 else 0)
    start = dt.date(y, m1, d1)
    end = dt.date(y2, m2, d2)
    return start, end


def fetch_mof():
    raw = get(MOF_URL).decode("shift_jis", errors="replace")
    rows = []
    for line in pd.read_csv(io.StringIO(raw), header=None, dtype=str).itertuples(index=False):
        per = parse_mof_period(str(line[0]))
        if not per or not re.match(r"^\s*\d{4}", str(line[0])):
            continue
        vals = [_num(v) for v in line[1:1 + len(MOF_COLS)]]
        rows.append({"week_start": per[0], "week_end": per[1], "released": per[1] + dt.timedelta(days=5),
                     **dict(zip(MOF_COLS, vals))})
    d = pd.DataFrame(rows).sort_values("week_end")
    OUT.mkdir(parents=True, exist_ok=True)
    d.to_csv(OUT / "mof_weekly.csv", index=False)
    print(f"MoF weekly: {len(d)} weeks {d.week_start.min()} .. {d.week_end.max()}")
    return d


# ---------------- JPX ----------------
INVESTORS = {   # English label as it appears in column 0 (row of 'Purchases') -> column stem
    "Proprietary": "proprietary", "Brokerage": "brokerage", "Total": "total", "Institutions": "institutions",
    "Individuals": "individuals", "Foreigners": "foreigners", "Securities Cos.": "securities_cos",
    "Investment Trusts": "investment_trusts", "Business Cos.": "business_cos", "Other Cos.": "other_cos",
    "Other Institutions": "other_cos", "Financial Institutions": "financial_institutions",
    "Life & Non-life Insurance": "insurers", "Life & Non-Life Insurance": "insurers",
    "City & Regional BK": "banks", "City BKs/Regional BKs etc.": "banks", "Trust BKs": "trust_banks",
    "Other Financial Institutions": "other_financials",
}


def jpx_links():
    links = []
    for i in range(0, 30):
        try:
            html = get(JPX_ARCH.format(i)).decode("utf-8", errors="replace")
        except Exception:
            break
        found = re.findall(r'href="([^"]+stock_val_1_(\d{6})\.xls[x]?)"', html)
        if not found:
            if i > 0:
                break
            continue
        links += found
    return sorted(set(links), key=lambda x: x[1])


def _clean(s):
    s = "" if s is None or (isinstance(s, float) and pd.isna(s)) else str(s)
    return re.sub(r"\s+", " ", s).strip()


def parse_jpx(path, code):
    x = pd.read_excel(path, header=None, sheet_name=None)
    name = next((k for k in x if "Tokyo" in k and "Nagoya" in k), list(x)[-1])
    v = x[name]
    # this week's range: row 10, the second 'mm/dd～mm/dd' cell
    ranges = [str(c) for c in v.iloc[:14].values.ravel() if re.search(r"\d{2}/\d{2}\s*[～~]\s*\d{2}/\d{2}", str(c))]
    if not ranges:
        raise ValueError("no week range")
    yy, mm = 2000 + int(code[:2]), int(code[2:4])
    (m1, d1), (m2, d2) = [tuple(map(int, p.split("/"))) for p in re.findall(r"\d{2}/\d{2}", ranges[-1])[:2]]
    y1 = yy - 1 if (m1 == 12 and mm == 1) else yy
    y2 = yy - 1 if (m2 == 12 and mm == 1) else yy
    start, end = dt.date(y1, m1, d1), dt.date(y2, m2, d2)
    # value columns of this week: the column in the header row whose cell is 'Value' after the second range
    hdr = [_clean(c) for c in v.iloc[11]]
    val_cols = [i for i, h in enumerate(hdr) if "Value" in h]
    col = val_cols[-1]
    rec = {"week_start": start, "week_end": end, "released": end + dt.timedelta(days=6), "file": code}
    for r in range(12, v.shape[0] - 1):
        if "Sales" not in _clean(v.iat[r, 2]):
            continue
        lab = " ".join(t for t in (_clean(v.iat[r + 1, 0]), _clean(v.iat[r + 2, 0]) if r + 2 < v.shape[0] else "")
                       if t and not re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", t)).strip()
        key = next((INVESTORS[k] for k in sorted(INVESTORS, key=len, reverse=True) if lab.startswith(k)), None)
        if not key or f"{key}_sales" in rec:
            continue
        s, b = _num(v.iat[r, col + 1] if pd.isna(v.iat[r, col]) else v.iat[r, col]), None
        b = _num(v.iat[r + 1, col + 1] if pd.isna(v.iat[r + 1, col]) else v.iat[r + 1, col])
        rec[f"{key}_sales"], rec[f"{key}_purchases"] = s, b
        rec[f"{key}_net"] = (b - s) if (s is not None and b is not None) else None
    return rec


# From the week of 2026-09-14 JPX publishes one wide sheet per week (stock_1_w_<start>_<end>.xlsx). Each investor is split
# into cash and margin, and foreigners into institutions and individuals; the parts are summed back to the old totals.
# (first column of each 4-column Sales/Purchases/Balance/Total block, words its header must contain)
NEW_BLOCKS = {
    "proprietary": [(3, "Proprietary"), (7, "Margin")],
    "individuals": [(11, "Individuals"), (15, "Margin")],
    "foreigners": [(19, "Foreigners"), (23, "Individuals")],
    "securities_cos": [(27, "Securities")],
    "investment_trusts": [(31, "Investment Trusts")],
    "business_cos": [(35, "Business")],
    "other_cos": [(39, "Other Cos")],
    "insurers": [(43, "Life")],
    "banks": [(47, "City")],
    "trust_banks": [(51, "Trust")],
    "other_financials": [(55, "Other Financials")],
}


def parse_jpx_new(path, start, end):
    v = pd.read_excel(path, header=None)
    head = {c: " ".join(_clean(v.iat[r, c]) for r in range(2, 6)) for c in range(v.shape[1])}
    row = next(r for r in range(v.shape[0]) if "Tokyo" in _clean(v.iat[r, 1]) and "Nagoya" in _clean(v.iat[r, 1]))
    if "Value" not in _clean(v.iat[row + 1, 2]):
        raise ValueError("no Tokyo & Nagoya value row")
    row += 1
    rec = {"week_start": start, "week_end": end, "released": end + dt.timedelta(days=6), "file": path.name}
    for key, blocks in NEW_BLOCKS.items():
        s = b = 0.0
        for c, word in blocks:
            if word not in head[c] or "Sales" not in _clean(v.iat[6, c]) or "Purchases" not in _clean(v.iat[6, c + 1]):
                raise ValueError(f"layout changed at column {c}: {head[c]!r}")
            s += _num(v.iat[row, c]) or 0.0
            b += _num(v.iat[row, c + 1]) or 0.0
        rec[f"{key}_sales"], rec[f"{key}_purchases"], rec[f"{key}_net"] = s, b, b - s
    fin = ("insurers", "banks", "trust_banks", "other_financials")
    inst = ("investment_trusts", "business_cos", "other_cos", "financial_institutions")
    for key, parts in (("financial_institutions", fin), ("institutions", inst),
                       ("brokerage", ("individuals", "foreigners", "securities_cos", "institutions")),
                       ("total", ("proprietary", "brokerage"))):
        for side in ("sales", "purchases", "net"):
            rec[f"{key}_{side}"] = sum(rec[f"{p}_{side}"] for p in parts)
    return rec


def jpx_new_links():
    links = []
    for url in (JPX + "/english/markets/statistics-equities/investor-type/index.html", JPX_ARCH.format(0)):
        html = get(url).decode("utf-8", errors="replace")
        links += re.findall(r'href="([^"]+stock_1_w_(\d{8})_(\d{8})\.xlsx)"', html)
    return sorted(set(links), key=lambda x: x[1])


def fetch_jpx():
    rawdir = OUT / "jpx_raw"
    rawdir.mkdir(parents=True, exist_ok=True)
    links = jpx_links()
    print(f"JPX: {len(links)} weekly files listed", flush=True)
    rows, bad = [], []
    for href, code in links:
        f = rawdir / Path(href).name
        if not f.exists():
            f.write_bytes(get(JPX + href))
            time.sleep(0.5)
        try:
            rows.append(parse_jpx(f, code))
        except Exception as ex:
            bad.append((code, str(ex)[:80]))
    new = jpx_new_links()
    print(f"JPX: {len(new)} new-layout weekly files", flush=True)
    for href, a, b in new:
        f = rawdir / Path(href).name
        if not f.exists():
            f.write_bytes(get(JPX + href))
            time.sleep(0.5)
        try:
            rows.append(parse_jpx_new(f, dt.datetime.strptime(a, "%Y%m%d").date(), dt.datetime.strptime(b, "%Y%m%d").date()))
        except Exception as ex:
            bad.append((Path(href).name, str(ex)[:80]))
    d = pd.DataFrame(rows).drop_duplicates("week_end", keep="last").sort_values("week_end")
    d.to_csv(OUT / "jpx_weekly.csv", index=False)
    print(f"JPX weekly: {len(d)} weeks {d.week_start.min()} .. {d.week_end.max()}; unparsed {len(bad)} {bad[:5]}")
    miss = d["foreigners_net"].isna().sum()
    print(f"  foreigners_net missing in {miss} weeks")
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["mof", "jpx"])
    a = ap.parse_args()
    if a.only in (None, "mof"):
        fetch_mof()
    if a.only in (None, "jpx"):
        fetch_jpx()


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
