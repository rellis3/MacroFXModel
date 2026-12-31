"""python scripts/ibkr-fop-capture/minute_core_test.py"""
import sys, unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace as NS
sys.path.insert(0, str(Path(__file__).parent))
import minute_core as M

U = lambda s: datetime.fromisoformat(s).replace(tzinfo=timezone.utc)


class T(unittest.TestCase):
    def test_session_keeps_new_york_hours(self):
        self.assertEqual(M.session(U('2026-12-30T14:26')), '20261230')
        self.assertIsNone(M.session(U('2026-12-30T14:20')))
        self.assertIsNone(M.session(U('2026-12-30T21:16')))
        self.assertEqual(M.session(U('2026-10-28T13:30')), '20261028')    # UK already on winter time, US not: opens an hour earlier in London
        self.assertIsNone(M.session(U('2027-01-02T15:00')))               # Saturday

    def test_class_prefers_the_afternoon_weekly(self):
        ch = [NS(tradingClass='ES', expirations={'20261218'}), NS(tradingClass='EW3', expirations={'20261218'}), NS(tradingClass='E1A', expirations={'20270104'})]
        self.assertEqual(M.pick_class(ch, '20261218').tradingClass, 'EW3')
        self.assertEqual(M.pick_class(ch[:1], '20261218').tradingClass, 'ES')
        self.assertIsNone(M.pick_class(ch, '20261221'))

    def test_window_follows_price_without_flapping(self):
        ks = [7000 + 5 * i for i in range(200)]
        w = M.window(ks, 7451)
        self.assertEqual((len(w), w[0], w[-1], w[8]), (17, 7410, 7490, 7450))
        self.assertEqual(M.window(ks, 7464, w), w)                        # 3 strikes away: stays
        self.assertEqual(M.window(ks, 7471, w)[8], 7470)                  # 4 strikes: moves
        self.assertEqual(M.window(ks, None, w), w)
        self.assertEqual(len(M.window(ks, 6900)), 17)

    def test_flow_counts_only_increases_and_names_the_side(self):
        f = M.Flow(); n = float('nan')
        f.update(n, 5, 4, 5); f.update(1000, 5, 4, 5)                      # the first count is the day so far, not this minute
        self.assertEqual(f.take(), (0, 0, 0))
        f.update(1010, 5, 4, 5); f.update(1013, 4, 4, 5); f.update(1014, 4.5, 4, 5); f.update(1016, 5, n, n)
        self.assertEqual(f.take(), (10, 3, 3))
        self.assertEqual(f.take(), (0, 0, 0))
        f.update(900, 5, 4, 5); f.update(905, 5, 4, 5)                     # a correction downwards is a new start
        self.assertEqual(f.take(), (5, 0, 0))

    def test_lines_fit_the_account(self):
        self.assertEqual(M.shared_batch(['ES']), 60)                       # unchanged for the S&P alone
        for on in (['ES'], ['NQ'], ['ES', 'NQ']):
            self.assertLessEqual(M.shared_batch(on) + sum(M.lines_of(r) for r in on), 96)
            self.assertGreaterEqual(M.shared_batch(on), 30)

    def test_the_round_alternates_only_when_both_run(self):
        al = ['GC', 'NQ', 'ES', 'RTY', 'SI', 'EUR']; a, b = (M.roots_due(U(f'2027-01-04T15:{m}'), ['ES', 'NQ'], al) for m in ('00', '15'))
        self.assertEqual(M.roots_due(U('2027-01-04T15:00'), ['ES'], al), al)
        self.assertEqual(sorted(a + b), sorted(al)); self.assertFalse(set(a) & set(b))
        self.assertEqual(M.roots_due(U('2027-01-04T15:31'), ['ES', 'NQ'], al), a)

    def test_nasdaq_window(self):
        ks = [k for k in range(27000, 28000, 5) if not k % M.MARKETS['NQ']['step']]
        w = M.window(ks, 27460, None, M.MARKETS['NQ']['n'])
        self.assertEqual((len(w), w[0], w[-1]), (13, 27300, 27600))
        self.assertEqual(len({r['client'] for r in M.MARKETS.values()} | {931}), 3); self.assertEqual(len({r['lock'] for r in M.MARKETS.values()}), 2)


if __name__ == '__main__':
    unittest.main()
