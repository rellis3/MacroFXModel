"""Tests for scripts/ibkr/refresh_index_smile.py with a fake IB client: no TWS, no network, no ib_insync needed.
    python scripts/ibkr/test_refresh_index_smile.py        (or: python -m pytest scripts/ibkr/test_refresh_index_smile.py)"""
import sys
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from types import SimpleNamespace as NS

sys.path.insert(0, str(Path(__file__).resolve().parent))
import refresh_index_smile as R  # noqa: E402

NOW = datetime(2026, 11, 27, 15, 0, tzinfo=timezone.utc)   # a Friday
NAN = float('nan')


def Index(symbol, exchange, currency):
    return NS(secType='IND', symbol=symbol, exchange=exchange, currency=currency, conId=0)


def Stock(symbol, exchange, currency):
    return NS(secType='STK', symbol=symbol, exchange=exchange, currency=currency, conId=0)


def Option(symbol, exp, strike, right, exchange='', currency='', tradingClass=''):
    return NS(secType='OPT', symbol=symbol, lastTradeDateOrContractMonth=exp, strike=strike, right=right, conId=0, exchange=exchange, currency=currency, tradingClass=tradingClass)


class FakeIB:
    K = [float(k) for k in range(4000, 8001, 5)]   # the class list: 5-point strikes; only those on the 25 grid trade here

    """Just the calls pull_symbol makes. SPX at 6000; strikes every 25 from 4000 to 8000; every option has an IV of
    0.15 + 0.3 * |moneyness| (a smile); calls carry OI, puts on one expiry none; at most 100 lines may be open."""
    def __init__(self, exps, spot=6000.0, no_greeks_exp=None):
        self.exps, self.spot, self.no_greeks_exp = exps, spot, no_greeks_exp
        self.open, self.max_open, self.asked = set(), 0, set()

    def sleep(self, _s):
        pass

    def qualifyContracts(self, c):
        c.conId = 1
        return [c]

    def reqMktData(self, c, generic, snapshot, reg):
        self.open.add(id(c))
        self.max_open = max(self.max_open, len(self.open))
        if c.secType != 'OPT':
            return NS(marketPrice=lambda: self.spot, close=self.spot, marketDataType=3)
        self.asked.add((c.lastTradeDateOrContractMonth, c.tradingClass))
        u = abs(c.strike / self.spot - 1)
        g = None if c.lastTradeDateOrContractMonth in (self.no_greeks_exp or ()) or c.strike % 25 else NS(impliedVol=0.15 + 0.3 * u, delta=0.5, gamma=0.001)
        assert generic == '101'
        return NS(modelGreeks=g, callOpenInterest=1200.0 if c.right == 'C' else NAN, putOpenInterest=NAN, volume=10.0, marketDataType=4)

    def cancelMktData(self, c):
        self.open.discard(id(c))

    def reqHistoricalData(self, *a, **k):
        raise AssertionError('not needed: the quote has a price')

    def reqSecDefOptParams(self, sym, fop, kind, conId):
        return [NS(exchange='SMART', tradingClass='SPX', expirations=[e for e in self.exps if e.endswith('18')], strikes=self.K),
                NS(exchange='SMART', tradingClass='SPXW', expirations=list(self.exps), strikes=self.K),
                NS(exchange='CBOE', tradingClass='SPX', expirations=['20261218'], strikes=[1.0])]

    def reqContractDetails(self, o):
        raise AssertionError('bulk contract lookups jam the Gateway: never used for the options')


def opts(**k):
    d = dict(max_expiries=14, max_strikes=50, lines=90, wait=0.0, min_contracts=40)
    d.update(k)
    return NS(**d)


class PureTests(unittest.TestCase):
    def test_pick_expiries_nearest_three_then_tenors_and_400_day_cap(self):
        today = date(2026, 11, 27)
        exps = [f'2026{m:02d}{d:02d}' for m, d in ((11, 27), (11, 30), (12, 1), (12, 2), (12, 4), (12, 11), (12, 18), (12, 31))] + ['20270115', '20270219', '20270319', '20270618', '20271217', '20281215']
        got = R.pick_expiries(exps, today, max_n=14)
        self.assertEqual(got[:3], ['20261127', '20261130', '20261201'])
        self.assertIn('20261204', got)     # 1w
        self.assertIn('20271217', got)     # ~1y
        self.assertNotIn('20281215', got)  # > 400 days
        self.assertEqual(got, sorted(got))
        self.assertLessEqual(len(R.pick_expiries(exps, today, max_n=5)), 5)

    def test_pick_strikes_window_cap_and_dense_near_spot(self):
        ks = list(range(3000, 9001, 5))
        got = R.pick_strikes(ks, 6000, 0.25, 50)
        self.assertLessEqual(len(got), 50)
        self.assertTrue(all(4500 <= k <= 7500 for k in got))
        self.assertIn(6000.0, got)
        near = [k for k in got if abs(k / 6000 - 1) <= 0.05]
        far = [k for k in got if abs(k / 6000 - 1) > 0.20]
        self.assertGreater(len(near), len(far))
        self.assertEqual(R.pick_strikes([5900, 6000, 6100, 9000], 6000), [5900.0, 6000.0, 6100.0])

    def test_trading_days_like_cboe_chain(self):
        self.assertEqual(R.trading_days_between(date(2026, 11, 27), date(2026, 11, 30)), 1)   # Friday -> Monday
        self.assertEqual(R.trading_days_between(date(2026, 11, 27), date(2026, 11, 27)), 0)

    def test_contract_row_shape_and_rejects(self):
        as_of = NOW.timestamp() * 1000
        r = R.contract_row('SPXW', '20261204', 'P', 5900, as_of, 0.18, oi=NAN, vol=5, gamma=0.0012, delta=-0.3)
        self.assertEqual(set(r), {'root', 'exp', 'expMs', 'dte', 'T', 'cp', 'K', 'oi', 'vol', 'iv', 'gamma', 'delta'})
        self.assertEqual((r['exp'], r['dte'], r['cp'], r['K'], r['oi']), ('2026-12-04', 5, 'P', 5900.0, None))
        self.assertAlmostEqual(r['T'], (r['expMs'] - as_of) / R.YEAR_MS, 5)
        self.assertEqual(datetime.fromtimestamp(r['expMs'] / 1000, tz=timezone.utc).hour, 20)       # PM class
        am = R.contract_row('SPX', '20261218', 'C', 6000, as_of, 0.15, oi=1000)
        self.assertEqual((datetime.fromtimestamp(am['expMs'] / 1000, tz=timezone.utc).hour, am['oi']), (13, 1000))
        self.assertIsNone(R.contract_row('SPXW', '20261204', 'C', 6000, as_of, NAN))
        self.assertIsNone(R.contract_row('SPXW', '20261204', 'C', 6000, as_of, -1))
        self.assertIsNone(R.contract_row('SPXW', '20261120', 'C', 6000, as_of, 0.2))                 # expired


class FakeIBTests(unittest.TestCase):
    EXPS = ['20261127', '20261130', '20261201', '20261204', '20261211', '20261218', '20270115', '20270319', '20281215']

    def test_pull_builds_the_server_shape_within_line_limit(self):
        ib, errors = FakeIB(self.EXPS), {}
        b = R.pull_symbol(ib, 'SPX', NOW, opts(), errors, types=(Index, Stock, Option))
        self.assertIsNotNone(b)
        self.assertEqual((b['spot'], b['source'], b['underlying']), (6000.0, 'ibkr', 'SPX'))
        self.assertEqual(b['asOfMs'], int(NOW.timestamp() * 1000))
        self.assertLessEqual(ib.max_open, 90)                       # pacing: never more lines open than --lines
        self.assertEqual(ib.open, set())                             # every line cancelled
        c = b['contracts']
        self.assertTrue(all(4500 <= x['K'] <= 7500 for x in c))     # +-25% of spot
        self.assertTrue(all(x['iv'] > 0 and x['T'] > 0 for x in c))
        self.assertEqual({x['cp'] for x in c}, {'C', 'P'})
        self.assertTrue(all(x['oi'] is None for x in c if x['cp'] == 'P'))
        self.assertTrue(all(x['oi'] == 1200 for x in c if x['cp'] == 'C'))
        # the third-Friday expiry is listed by both classes: the AM monthly (SPX) is used, weeklies come from SPXW
        self.assertIn(('20261218', 'SPX'), ib.asked)
        self.assertIn(('20261204', 'SPXW'), ib.asked)
        self.assertNotIn('20281215', [e for e, _ in ib.asked])
        self.assertTrue(all(x['root'] == 'SPX' for x in c if x['exp'] == '2026-12-18'))
        self.assertIn('delayed-frozen options', b['data'])

    def test_expiry_without_greeks_is_reported_not_filled(self):
        ib, errors = FakeIB(self.EXPS, no_greeks_exp=('20261211',)), {}
        b = R.pull_symbol(ib, 'SPX', NOW, opts(), errors, types=(Index, Stock, Option))
        self.assertFalse(any(x['exp'] == '2026-12-11' for x in b['contracts']))
        self.assertIn('SPX 20261211', errors)

    def test_round_strikes_are_preferred_and_a_dead_feed_stops_early(self):
        got = R.pick_strikes(FakeIB.K, 6003.0, 0.25, 50, slack=0.002)
        self.assertLessEqual(len(got), 50)
        self.assertGreaterEqual(len(got), 35)
        self.assertGreater(sum(k % 25 == 0 for k in got) / len(got), 0.9)
        ib, errors = FakeIB(self.EXPS, no_greeks_exp=self.EXPS), {}
        self.assertIsNone(R.pull_symbol(ib, 'SPX', NOW, opts(), errors, types=(Index, Stock, Option)))
        self.assertEqual(len(ib.asked), 3)
        self.assertIn('SPX stopped', errors)

    def test_thin_book_is_not_pushed(self):
        ib, errors = FakeIB(['20261130']), {}
        b = R.pull_symbol(ib, 'SPX', NOW, opts(max_strikes=5, min_contracts=40), errors, types=(Index, Stock, Option))
        self.assertIsNone(b)
        self.assertIn('not pushed', errors['SPX'])


if __name__ == '__main__':
    unittest.main()
