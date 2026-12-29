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
        self.assertLessEqual(M.SHARED_BATCH + 2 * M.STRIKES + 1, 96)


if __name__ == '__main__':
    unittest.main()
