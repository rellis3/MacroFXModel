"""oi-hedge-bot stage 1: the morning levels for every market-day (reads no price after the window start). -> data/oi-hedge-bot/sessions.parquet"""
import json
from lib import *
S, drop = build_sessions(); S.to_parquet(DATA / "sessions.parquet", index=False)
g = S.groupby("fk").agg(days=("date", "nunique"), flip=("flip", lambda z: z.notna().mean()), cw=("cw", lambda z: z.notna().mean()), pw=("pw", lambda z: z.notna().mean()),
                        pin=("pin", lambda z: z.notna().mean()), straddle=("em_src", lambda z: (z == "straddle").mean()), em_over_U=("em", "median"), pos=("net0", lambda z: (z > 0).mean()))
g["em_over_U"] = (S.em / S.U).groupby(S.fk).median(); print(g.round(2).to_string()); print("sessions", len(S), "dates", S.date.nunique(), S.date.min(), S.date.max(), drop)
print("vol flag", S.drop_duplicates(["fk", "date"]).vol.value_counts().to_dict())
(OUT / "count.json").write_text(json.dumps(dict(sessions=len(S), dates=int(S.date.nunique()), first=S.date.min(), last=S.date.max(), dropped=drop, by_market=g.round(3).to_dict("index")), indent=1))
