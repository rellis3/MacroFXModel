from datetime import date, datetime

from late_book import decide, last_trading_day, oldest_book

assert last_trading_day(date(2026, 12, 31)) == date(2026, 12, 30)
assert last_trading_day(date(2026, 12, 28)) == date(2026, 12, 24)      # Monday after Christmas Day
assert last_trading_day(date(2027, 1, 4)) == date(2026, 12, 31)        # New Year's Day and the weekend
assert oldest_book({'asOf': {'A': '2026-12-30', 'B': '2026-12-29'}}) == date(2026, 12, 29)
assert oldest_book({}) is None
D = lambda h, m=0: datetime(2026, 12, 31, h, m)
late, fresh = date(2026, 12, 29), date(2026, 12, 30)
assert decide(D(9), late, {})[0]
assert not decide(D(9), fresh, {})[0]
assert not decide(D(7, 30), late, {})[0] and not decide(D(20, 45), late, {})[0]      # never near a broadcast
assert not decide(D(9), late, {'tries': 1, 'last': '2026-12-31T08:30:00'})[0]
assert decide(D(10, 30), late, {'tries': 1, 'last': '2026-12-31T08:30:00'})[0]
assert not decide(D(19), late, {'tries': 4, 'last': '2026-12-31T14:00:00'})[0]
assert not decide(D(9), None, {})[0]
print('late_book: all passed')
