"""Offline tests for CoreClient (HTTP injected, no network)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pylego.core import CoreClient  # noqa: E402


class _Resp:
    def __init__(self, body, status=200):
        self._body, self.status_code = body, status

    def json(self):
        return self._body

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP {self.status_code}")


class _FakeCore:
    HELD = {'oi_store', 'oi_history'}

    def __init__(self):
        self.calls, self.store = [], {}

    def get(self, url, params=None, timeout=None):
        self.calls.append((url, dict(params or {})))
        key = (params or {}).get('key')
        if key not in self.HELD:
            return _Resp({'miss': True, 'reason': 'not held'}, 404)
        return _Resp(self.store.get(key, {'miss': True}))


def test_reads_go_to_the_core_door_and_unwrap_like_kvclient():
    http = _FakeCore()
    http.store['oi_history'] = {'data': {'EURUSD': {}}, 'timestamp': 1}
    c = CoreClient('http://x/', http=http, who='t')
    assert c.get_json('oi_history') == {'EURUSD': {}}
    assert c.get_envelope('oi_history') == {'data': {'EURUSD': {}}, 'timestamp': 1}
    assert http.calls[0] == ('http://x/api/core/raw', {'key': 'oi_history', 'who': 't'})


def test_empty_store_is_none():
    assert CoreClient('http://x', http=_FakeCore()).get_json('oi_store') is None


def test_key_the_core_does_not_hold_fails_loudly():
    try:
        CoreClient('http://x', http=_FakeCore()).get_json('oi_bot_config')
    except KeyError as e:
        assert 'KvClient' in str(e)
    else:
        raise AssertionError('expected KeyError')


if __name__ == '__main__':
    for name, fn in list(globals().items()):
        if name.startswith('test_'):
            fn()
    print('ok')
