"""Core store client: the one way Python reads a store the core holds.

The core (js/core/stores.js, served at GET /api/core/raw?key=...) is the single read door to every store a core
module reads: the OI book (oi_store, oi_store_cmdty, oi_history), the vol forecast, rate futures, COT, the curve,
the country engines, the intraday confluence levels, the FRED caches. It returns the stored envelope verbatim
({data, timestamp} or {miss: true}), so a reader moves here with no change to what it parses, and the server
counts who read what (/api/core/store-reads).

Rule (2026-12-06): research scripts, backtests and bots read core-held stores through this client, never the
generic /api/kv/get. Keys the core does not hold (a bot's own config, plan, status, credentials) stay on
pylego.kv.KvClient. Writes always stay on KvClient.

  core = CoreClient(base_url, who='gamma-study')
  hist = core.get_json('oi_history')        # data unwrapped, like KvClient.get_json
  env  = core.get_envelope('oi_store')      # {data, timestamp} or None
"""
from __future__ import annotations

from pylego.kv import KvClient

DEFAULT_BASE = 'https://macrofxmodel-production.up.railway.app'


class CoreClient(KvClient):
    """Same retry/backoff as KvClient; reads go to the core's store door."""

    def __init__(self, base_url: str = DEFAULT_BASE, who: str = 'python', **kw):
        super().__init__(base_url, **kw)
        self.who = who

    def get_envelope(self, key: str):
        """The stored {data, timestamp} envelope, or None when the store is empty. A key the core does not hold
        is an error (404 from the server), so a misrouted read fails loudly instead of silently reading nothing."""
        def _do():
            r = self.http.get(f'{self.base}/api/core/raw', params={'key': key, 'who': self.who}, timeout=self.timeout)
            if getattr(r, 'status_code', 200) == 404:
                raise KeyError(f'core does not hold {key!r}: read it with pylego.kv.KvClient')
            r.raise_for_status()
            body = r.json()
            if not isinstance(body, dict) or body.get('miss'):
                return None
            return body
        return self._with_retries(_do)

    def get_json(self, key: str):
        body = self.get_envelope(key)
        return None if body is None else body.get('data', body)


def core_get(key: str, base: str = DEFAULT_BASE, who: str = 'python', timeout: int = 60):
    """One-shot read for scripts: the data of a core-held store (None when empty)."""
    return CoreClient(base, who=who, timeout=timeout).get_json(key)
