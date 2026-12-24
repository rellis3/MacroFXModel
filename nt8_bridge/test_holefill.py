"""python nt8_bridge/test_holefill.py : the tick -> minute rule (needs no NinjaTrader)."""
import sys
from pathlib import Path
import pandas as pd
sys.path.insert(0, str(Path(__file__).resolve().parent))
from nt8_holefill import bars_from_ticks

t = pd.DataFrame({"timestamp": ["2026-12-18T14:30:00.000Z", "2026-12-18T14:30:59.999Z", "2026-12-18T14:31:00.000Z"],
                  "price": [10.0, 12.0, 11.0], "volume": [1, 2, 5]})
b = bars_from_ticks(t)
assert list(b["timestamp"].astype(str)) == ["2026-12-18 14:31:00+00:00", "2026-12-18 14:32:00+00:00"], b   # stamped at the close
assert b.iloc[0][["open", "high", "low", "close", "volume"]].tolist() == [10, 12, 10, 12, 3]
assert b.iloc[1]["volume"] == 5                                              # a trade on the minute opens the next bar
assert bars_from_ticks(t.iloc[:0]).empty
print("ok")
