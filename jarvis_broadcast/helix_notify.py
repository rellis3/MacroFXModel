"""Tell the desk server about a finished broadcast, so the SERVER sends the owner's Telegram note (Telegram is never sent from the laptop).

  notify_published(...)  POST /api/helix/broadcast-published  {videoId, title, part, seconds, format, releaseKey}
  notify_failed(...)     POST /api/helix/broadcast-failed     {part, error}
  upload_podcast(...)    POST /api/helix/podcast/episode       (the MP3)
  special_due(...)       GET  /api/helix/special-due           (the release special launcher)
  podcast_script(...)    POST /api/helix/podcast/script        (the audio-first podcast's two-voice script; podcast_build.py)
  podcast_voice(...)     POST /api/helix/podcast/voice         (one line in the speaker's voice, MP3 bytes)

Auth: the laptop-push convention of the site (/api/kv/set, the footprint pushes): header X-Auth-Token = KV_WRITE_SECRET, read from the environment, else from
jarvis_broadcast/push_secret.txt (git-ignored). The server enforces it when it has the variable set.
Every call retries a few times and NEVER raises: a notify that fails is logged and the run carries on (the video is already up). Standard library only.
"""
from __future__ import annotations

import json
import os
import time
import urllib.error
import ssl
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
UA = 'helix-broadcast/1.0'


def push_secret() -> str:
    s = os.environ.get('KV_WRITE_SECRET', '').strip()
    if s:
        return s
    f = HERE / 'push_secret.txt'
    try:
        return f.read_text(encoding='utf-8').strip() if f.exists() else ''
    except OSError:
        return ''


def ssl_context():
    """certifi's CA bundle when it is installed. On 2026-11-28 the recorder's own venv (JarvisBroadcast/.venv-local) rejected
    the server's certificate as expired with its default store while certifi's bundle verified it, so the first Telegram note never left."""
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return None


_CTX = ssl_context()
_ssl_context = ssl_context            # the old private name


def urlopen(req, timeout: float = 30):
    """THE one way the broadcast scripts open a URL: urllib with certifi's CA bundle when it is installed (see ssl_context). Every other urllib call in jarvis_broadcast/ goes
    through here (test_helix_extras checks that no other file calls urllib.request.urlopen itself)."""
    return urllib.request.urlopen(req, timeout=timeout, context=_CTX) if _CTX else urllib.request.urlopen(req, timeout=timeout)


_open = urlopen


def call(base: str, path: str, *, body=None, data: bytes | None = None, ctype: str = 'application/json', method: str | None = None, retries: int = 4,
         timeout: float = 30, opener=_open, sleep=time.sleep, log=print, seen: dict | None = None) -> dict | None:
    """One request with retries on network errors and 5xx (2, 4, 8 s ...). Returns the parsed JSON (also for 4xx, which are not retried), or None.
    `seen`, when given, gets 'restart': True when the last failure was a 502/503 that did not come from our server (no JSON error: the proxy during a redeploy)."""
    url = base.rstrip('/') + path
    payload = data if data is not None else (json.dumps(body).encode('utf-8') if body is not None else None)
    headers = {'User-Agent': UA, 'Accept': 'application/json'}
    if payload is not None:
        headers['Content-Type'] = ctype
    sec = push_secret()
    if sec:
        headers['X-Auth-Token'] = sec
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=payload, headers=headers, method=method or ('POST' if payload is not None else 'GET'))
            with opener(req, timeout) as r:
                txt = r.read().decode('utf-8', 'replace')
                return json.loads(txt) if txt else {}
        except urllib.error.HTTPError as e:
            try:
                j = json.loads(e.read().decode('utf-8', 'replace') or '{}')
            except Exception:
                j = {}
            if e.code < 500:
                log(f'{path}: HTTP {e.code} {j.get("error", "")}'.strip())
                return {'ok': False, 'status': e.code, **j}
            if seen is not None:
                seen['restart'] = e.code in (502, 503) and not j.get('error')
            log(f'{path}: HTTP {e.code}{" " + str(j.get("error"))[:160] if j.get("error") else ""} (attempt {attempt + 1} of {retries})')
        except Exception as e:                      # network, timeout, bad JSON
            if seen is not None:
                seen['restart'] = False
            log(f'{path}: {e} (attempt {attempt + 1} of {retries})')
        if attempt + 1 < retries:
            sleep(2 ** (attempt + 1))
    return None


def notify_published(base: str, video_id: str, title: str, part: str, seconds=None, fmt: str = 'wide', release_key: str | None = None, **kw) -> bool:
    """Tell the server a video is up (it sends the Telegram note). The answer's `sent` is logged; a note Telegram refused is asked for again once a minute later
    (the server keeps it marked unsent and resends on the repeat call). 6 Dec 2026: the week-ahead note never arrived and the log said nothing."""
    body = {'videoId': video_id, 'title': title, 'part': part, 'seconds': seconds, 'format': fmt, 'releaseKey': release_key}
    j = call(base, '/api/helix/broadcast-published', body=body, **kw)
    log = kw.get('log', print)
    if j and j.get('ok') and not j.get('duplicate') and not j.get('capped') and j.get('sent') is False:
        log('Telegram note: not sent; asking again in 60 s')
        kw.get('sleep', time.sleep)(60)
        j2 = call(base, '/api/helix/broadcast-published', body=body, **kw)
        log(f"Telegram note: {'sent on the retry' if j2 and j2.get('sent') else 'still not sent (the next upload-queue run or a manual call retries it)'}")
    elif j and j.get('ok'):
        log(f"Telegram note: {'sent' if j.get('sent') else 'already sent earlier' if j.get('duplicate') else 'not sent (daily cap)' if j.get('capped') else 'not sent'}")
    return bool(j and j.get('ok'))


def notify_failed(base: str, part: str, error: str, **kw) -> bool:
    j = call(base, '/api/helix/broadcast-failed', body={'part': part, 'error': str(error)[:300]}, **kw)
    return bool(j and j.get('ok'))


def upload_podcast(base: str, mp3: Path, ep_id: str, title: str, part: str, seconds=None, chapters=None, forward=None, replace=False, desc=None, hosts=None, cast=None, audience=None, **kw) -> dict | None:
    """chapters: optional [{title, start, end}] (seconds), the same list written into the MP3's ID3 CHAP frames; the public player lists them (server: readChapters).
    forward: optional { builtAt, items } (a weekly script's forward items, for next week's look-back); left out when its JSON is over 6000 characters (the server keeps its own copy).
    replace: overwrite an episode already published under this id (same place in the feed, no second notice; owner, 6 Dec 2026).
    desc: optional short description (600 characters max) shown under the title in the player and in the feed; hosts: optional list of host names.
    cast: optional [{name, role, bio}] for who is on THIS episode (guests, research-lab agents); the regular hosts are filled in from their names. audience: who it is for."""
    import json
    from urllib.parse import urlencode
    _c = json.dumps([{k: str(x.get(k, ''))[:240] for k in ('name', 'role', 'bio')} for x in (cast or [])[:8] if x.get('name')], separators=(',', ':'), ensure_ascii=False) if cast else ''
    ch = [{'title': str(c.get('title', ''))[:80], 'start': round(float(c['start']), 1), **({'end': round(float(c['end']), 1)} if c.get('end') else {})}
          for c in (chapters or [])[:60] if c.get('title') and c.get('start') is not None]
    fw = json.dumps({'builtAt': forward.get('builtAt'), 'items': forward.get('items') or []}, separators=(',', ':'), ensure_ascii=False) if isinstance(forward, dict) else ''
    q = urlencode({'id': ep_id, 'title': title, 'part': part, **({'seconds': int(seconds)} if seconds else {}),
                   **({'chapters': json.dumps(ch, separators=(',', ':'), ensure_ascii=False)} if ch else {}),
                   **({'forward': fw} if fw and len(fw) <= 6000 else {}), **({'replace': '1'} if replace else {}),
                   **({'desc': ' '.join(str(desc).split())[:600]} if desc else {}), **({'hosts': ','.join(hosts)} if hosts else {}),
                   **({'cast': _c} if _c and _c != '[]' else {}), **({'audience': ' '.join(str(audience).split())[:200]} if audience else {})})
    return call(base, f'/api/helix/podcast/episode?{q}', data=Path(mp3).read_bytes(), ctype='audio/mpeg', timeout=180, **kw)


def upload_transcript(base: str, ep_id: str, cues: list, **kw) -> dict | None:
    """The episode's transcript with speakers: [{t, s, x}] (seconds into the MP3, who is speaking, the sentence), from podcast_cues. Sent after the
    episode itself; the server keeps it beside the MP3 (R2 helix/podcast/transcript/<id>.json) and the player shows it under the episode."""
    rows = [{'t': round(float(c['t']), 2), 's': str(c['s'])[:24], 'x': str(c['x'])[:400]} for c in (cues or [])[:3000] if c.get('x')]
    if not rows:
        return None
    return call(base, '/api/helix/podcast/transcript', body={'id': ep_id, 'cues': rows}, timeout=60, retries=kw.pop('retries', 3), **kw)


def published_ids(base: str, **kw) -> set | None:
    """The ids already on the podcast feed (GET /api/helix/podcast/public/episodes, no auth), or None when the list could not be read."""
    j = call(base, '/api/helix/podcast/public/episodes', retries=kw.pop('retries', 3), **kw)
    if not j or not j.get('ok') or not isinstance(j.get('episodes'), list):
        return None
    return {e.get('id') for e in j['episodes'] if isinstance(e, dict) and e.get('id')}


def special_due(base: str, **kw) -> list:
    j = call(base, '/api/helix/special-due', retries=2, **kw)
    return list(j.get('due') or []) if j and j.get('ok') else []


def podcast_script(base: str, kind: str, release: dict | None = None, model: bool = True, **kw) -> dict | None:
    """The podcast's script (one model call at most on the server, cached per kind and London day). retries=1: a retried POST could pay for a second model call."""
    from urllib.parse import urlencode
    q = {'kind': kind, **({} if model else {'model': '0'})}
    if release:
        q.update({'releaseKey': release.get('key') or '', 'releaseCcy': release.get('ccy') or '', 'releaseMs': int(release.get('ms') or 0), 'releaseName': (release.get('name') or '')[:80]})
    path, retries = f'/api/helix/podcast/script?{urlencode(q)}', kw.pop('retries', 1)
    wait, sleep, log = kw.pop('restart_wait', 240), kw.get('sleep', time.sleep), kw.get('log', print)
    seen: dict = {}
    j = call(base, path, data=b'{}', ctype='application/json', timeout=1500, retries=retries, seen=seen, **kw)   # 1500 s: Opus 5.5 writes the script (up to 32k tokens with its thinking, two tries) and then the conversation pass, chapter by chapter (2026-12-09; 2026-12-13)
    # 13 Dec 2026: a push to main redeployed the server mid-script and the weekly died on the proxy's 502 (the old server, and its model call, were gone). Only that
    # case is asked once more, after the restart: a 502/503 with no JSON error from our server. Never after our server's own refusal (the model failed: paid APIs
    # stop on a failure), and never after a timeout or network error (the first call may still be running and a second could pay twice).
    if j is None and seen.get('restart'):
        log(f'{path}: the server was restarting (a deploy): one more try in {wait} s')
        sleep(wait)
        j = call(base, path, data=b'{}', ctype='application/json', timeout=1500, retries=1, **kw)
    return j


def podcast_voice_info(base: str, **kw) -> dict | None:
    return call(base, '/api/helix/podcast/voice/info', retries=2, **kw)


def podcast_voice(base: str, text: str, speaker: str, provider: str | None = None, *, retries: int = 8, timeout: float = 90, opener=None, sleep=time.sleep, log=print) -> bytes | None:
    """One line spoken by the server (free Edge voice unless ElevenLabs is configured): the MP3 bytes, or None. Network errors and 5xx are retried (2, 4, 8, 16, 32, 45, 45 s,
    about 2.5 min: a push to main redeploys the server and a restart answers 502 for a minute or two; owner, 29 Nov 2026, line 14 of the weekly died on one); 4xx are not.
    The server may use the fallback voice (Ryan / Libby) only on the LAST attempt: the chosen voices refuse requests in short bursts, and one line in a different
    voice mid-episode sounds wrong, so it is the last resort after the waits, not the first answer (owner, 2 Dec 2026)."""
    opener = opener or _open
    bodies = [json.dumps({'text': text, 'speaker': speaker, 'fallback': last, **({'provider': provider} if provider else {})}).encode('utf-8') for last in (False, True)]
    headers = {'User-Agent': UA, 'Accept': 'audio/mpeg', 'Content-Type': 'application/json'}
    sec = push_secret()
    if sec:
        headers['X-Auth-Token'] = sec
    for attempt in range(retries):
        try:
            req = urllib.request.Request(base.rstrip('/') + '/api/helix/podcast/voice', data=bodies[attempt + 1 >= retries], headers=headers, method='POST')
            with opener(req, timeout) as r:
                buf = r.read()
                if buf and len(buf) > 500:
                    return buf
                log(f'podcast voice: a reply of {len(buf or b"")} bytes (attempt {attempt + 1} of {retries})')
        except urllib.error.HTTPError as e:
            if e.code < 500:
                log(f'podcast voice: HTTP {e.code}')
                return None
            log(f'podcast voice: HTTP {e.code} (attempt {attempt + 1} of {retries})')
        except Exception as e:
            log(f'podcast voice: {e} (attempt {attempt + 1} of {retries})')
        if attempt + 1 < retries:
            sleep(min(2 ** (attempt + 1), 45))
    return None
