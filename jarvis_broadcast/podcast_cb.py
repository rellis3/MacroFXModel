"""Chatterbox voicing for every H.E.L.I.X. podcast (owner, 2026-12-22: "I think we should use this going forward for all
podcasts. Sounds better quality and no random sounds"). plans/OWNER_DECISIONS.md holds the decision.

How an episode is voiced:
  1. The script is grouped into parts, one per chapter (a long chapter split at speaker turns), as podcast_vv does, so the
     chapters, the cast and the transcript check line up with what the builder already expects.
  2. Every line is made speakable by podcast_speak (Helix said as a word, NULL as a word, numbers and dates as a person
     says them), here where the job is built, so the GPU side needs nothing extra.
  3. tts/chatterbox_modal.py voices all parts in one Modal run (one model load), with the cast's VCTK references.
  4. Each take has its over-long pauses shortened (podcast_pace), the shape of the 21 Dec episode the owner approved.
  5. Whisper checks every chapter against the script (podcast_vv.check, the same rule as before), and the burst check runs.
     A chapter that fails is voiced ONCE more with another seed (Chatterbox samples, so a new seed is a new take).
  6. A chapter that still fails keeps its better take, and the episode GOES ON in Chatterbox; the miss is logged and
     written to cb_qa.json. A 2-of-12 miss never changes the engine (27 Dec 2026: the weekly went out entirely on the
     free Edge voices for that reason, against the owner's decision).

render() raises only when Chatterbox cannot run at all. The builder then HOLDS the episode and sends a failure note: it is
never published on VibeVoice or Edge in Chatterbox's place (owner, 2026-12-28).
"""
from __future__ import annotations

import json
import wave
from pathlib import Path

import numpy as np

import podcast_audio as PA
import podcast_cues as PQ
import podcast_pace as PP
import podcast_speak as PS
import podcast_vv as V

SEED, RETRY_SEED = 1, 7


def ready(tts_dir: Path) -> bool:
    return (tts_dir / '.venv' / 'Scripts' / 'modal.exe').exists() and (tts_dir / 'chatterbox_modal.py').exists() and (Path.home() / '.modal.toml').exists()


def parts(segs: list[dict]) -> list[dict]:
    """[{chapter, speaker, text, lines: [[seat, speakable text], ...]}]: the same grouping as podcast_vv.parts.
    'text' is the script as written (what the transcript check compares with); 'lines' is what the engine is given."""
    chs = []
    for s in segs:
        txt = V.clean(s.get('text'))
        if not txt:
            continue
        ch = s.get('chapter') or ''
        if not chs or chs[-1]['chapter'] != ch:
            chs.append({'chapter': ch, 'lines': []})
        chs[-1]['lines'].append((V.seat(s.get('speaker')), txt))
    out = []
    for c in chs:
        for ls in V._split_even(c['lines'], V.MAX_PART_WORDS):
            out.append({'chapter': c['chapter'], 'speaker': ls[0][0], 'text': ' '.join(t for _, t in ls),
                        'lines': [[who, PS.speakable(t)] for who, t in ls], 'written': [[who, t] for who, t in ls]})
    return out


def job(ps: list[dict], seed: int) -> dict:
    seats = []
    for p in ps:
        for who, _ in p['lines']:
            if who not in seats:
                seats.append(who)
    return {'parts': [{'lines': p['lines'], 'seed': seed} for p in ps], 'refs': {w: V.CAST[w] for w in seats}}


def _write_wav(path: Path, a: np.ndarray, sr: int):
    with wave.open(str(path), 'w') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())


def takes_reusable(out: Path, spec_text: str, n: int) -> bool:
    """The takes already in `out` were voiced from exactly this job (same lines, seed and cast) and are all there: a rebuild re-uses them, no GPU."""
    spec, done = out / 'cb_parts.json', out / 'done.json'
    try:
        same = spec.exists() and spec.read_text(encoding='utf-8') == spec_text and json.loads(done.read_text(encoding='utf-8')).get('parts') == n
    except Exception:
        return False
    return same and all((out / f'part_{i:03d}.wav').exists() and (out / f'part_{i:03d}.wav').stat().st_size > 1000 for i in range(n))


def _voice(ps: list[dict], out: Path, tts_dir: Path, timeout: int, seed: int, log=print) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    spec, done = out / 'cb_parts.json', out / 'done.json'
    spec_text = json.dumps(job(ps, seed), ensure_ascii=False)
    if takes_reusable(out, spec_text, len(ps)):
        log(f'Chatterbox: re-using the {len(ps)} take(s) already voiced from this same script in {out.name}/ (no GPU)')
    else:
        done.unlink(missing_ok=True)
        spec.write_text(spec_text, encoding='utf-8')
        r = V._modal(tts_dir, [str(tts_dir / 'chatterbox_modal.py'), '--spec', str(spec), '--out', str(out)], timeout)
        if r.returncode != 0 or not done.exists():
            tail = '\n'.join((r.stdout + r.stderr).strip().splitlines()[-6:])
            raise RuntimeError(f'Chatterbox Modal run failed (exit {r.returncode}): {tail[:600]}')
    info = json.loads(done.read_text(encoding='utf-8'))
    raw = [out / f'part_{i:03d}.wav' for i in range(len(ps))]
    if info.get('parts') != len(ps) or not all(c.exists() and c.stat().st_size > 1000 for c in raw):
        raise RuntimeError(f'Chatterbox returned {info.get("parts")} parts for {len(ps)}')
    clips, cut, n = [], 0.0, 0
    for c in raw:                                       # pacing: only ever shortens silence inside a take
        a, sr = PA.read_wav(c)
        a2, st = PP.pace(a, sr)
        cut += st['cut_s']
        n += st['pauses']
        p2 = c.with_name(c.stem + '_paced.wav')
        _write_wav(p2, a2, sr)
        clips.append(p2)
    return {**info, 'clips': clips, 'paced_cut_s': round(cut, 1), 'paced_pauses': n}


def _bursts(clip) -> list:
    try:
        return PA.bursts(clip)
    except Exception:
        return []


def needs_redo(q: dict) -> bool:
    return (not q.get('ok')) or bool(q.get('bursts'))


def pick(first: dict, second: dict) -> str:
    """Which take of a re-voiced chapter to keep: 'second' or 'first'. Words that pass beat words that fail; with the same
    word result, fewer bursts wins, then the higher share of words lined up. Pure, tested."""
    if bool(second.get('ok')) != bool(first.get('ok')):
        return 'second' if second.get('ok') else 'first'
    nb2, nb1 = len(second.get('bursts') or []), len(first.get('bursts') or [])
    if nb2 != nb1:
        return 'second' if nb2 < nb1 else 'first'
    return 'second' if second.get('ratio', 0) > first.get('ratio', 0) else 'first'


def render(segs: list[dict], work: Path, tts_dir: Path, log=print, timeout: int = 5400) -> tuple[list[Path], list[dict], dict]:
    """(clips, part segments, summary). Raises only when Chatterbox cannot voice the episode at all."""
    ps = parts(segs)
    if not ps:
        raise RuntimeError('no lines to voice')
    log(f"Chatterbox: {len(ps)} parts, {sum(len(p['text'].split()) for p in ps)} words, on Modal")
    info = _voice(ps, work / 'cb', tts_dir, timeout, SEED, log=log)
    clips = info['clips']
    log(f"Chatterbox: done in {info.get('gen_s', 0):.0f} s on the GPU; pacing shortened {info['paced_pauses']} pauses ({info['paced_cut_s']} s)")
    try:
        heard, _ = V._transcribe(clips, work / 'cb_transcripts.json', tts_dir, timeout, music=False)
        qa = [V.check(p['text'], t) for p, t in zip(ps, heard)]
    except Exception as e:                              # the check guards the voice; it is not the voice. The episode goes on.
        log(f'transcript check: could not run ({e}); the episode goes on unchecked')
        (work / 'cb_qa.json').write_text(json.dumps({'unchecked': str(e)[:300]}), encoding='utf-8')
        return clips, _segs(ps), {'engine': 'chatterbox', 'checked': False, 'still': []}
    for i, q in enumerate(qa):
        q['bursts'] = _bursts(clips[i])
    bad = [i for i, q in enumerate(qa) if needs_redo(q)]
    log(f"transcript check: {sum(1 for q in qa if q['ok'])} of {len(ps)} chapters clean; bursts in {sum(1 for q in qa if q['bursts'])}"
        + ''.join(f"\n  part {i + 1} ({ps[i]['chapter']}): {'; '.join(qa[i]['issues']) or 'burst'}" for i in bad))
    still = []
    if bad:
        try:
            r2 = _voice([ps[i] for i in bad], work / 'cb_redo', tts_dir, timeout, RETRY_SEED, log=log)
            h2, _ = V._transcribe(r2['clips'], work / 'cb_redo_transcripts.json', tts_dir, timeout, music=False)
        except Exception as e:
            log(f're-voice: could not run ({e}); the first takes are kept')
            r2, h2 = None, None
        for k, i in enumerate(bad):
            if r2 is not None:
                q2 = {**V.check(ps[i]['text'], h2[k]), 'bursts': _bursts(r2['clips'][k])}
                if pick(qa[i], q2) == 'second':
                    clips[i] = r2['clips'][k]
                    heard[i] = h2[k]
                    qa[i] = {**q2, 'revoiced': True}
                else:
                    qa[i] = {**qa[i], 'revoice_kept_first': True}
            if needs_redo(qa[i]):
                still.append(i)
        log(f"after the re-voice: {len(bad) - len(still)} of {len(bad)} fixed"
            + ''.join(f"\n  part {i + 1} ({ps[i]['chapter']}): {'; '.join(qa[i]['issues']) or 'burst'}" for i in still))
    if still:
        log(f"Chatterbox: {len(still)} chapter(s) still not as written; the episode stays on Chatterbox with the better take of each")
    (work / 'cb_qa.json').write_text(json.dumps(qa, indent=1, ensure_ascii=False), encoding='utf-8')
    return clips, _segs(ps, heard), {'engine': 'chatterbox', 'checked': True, 'still': [ps[i]['chapter'] for i in still]}


def _segs(ps, heard=None):
    """The takes as the mixer wants them. 'lines' is who says what in the take, as written; 'cues' (when the take was heard) is when each
    sentence starts in it: the transcript with speakers on the player (podcast_cues). A take whose cues cannot be made still goes out."""
    out = []
    for i, p in enumerate(ps):
        g = {'speaker': p['speaker'], 'chapter': p['chapter'], 'text': p['text'], 'lines': p.get('written') or [[p['speaker'], p['text']]]}
        try:
            cues = PQ.part_cues(g['lines'], heard[i]) if heard and i < len(heard) else None
        except Exception:
            cues = None
        out.append({**g, 'cues': cues} if cues else g)
    return out


def voice_line(text: str, speaker: str, out: Path, tts_dir: Path, log=print, timeout: int = 1800) -> Path:
    """One extra line on Chatterbox in the cast's voice (the weekly's intro to Helix's clip, 2026-12-28), made speakable first. Raises when it cannot be voiced."""
    seat = V.seat(speaker)
    ps = [{'chapter': '', 'speaker': seat, 'text': V.clean(text), 'lines': [[seat, PS.speakable(V.clean(text))]]}]
    return _voice(ps, out, tts_dir, timeout, SEED, log=log)['clips'][0]
