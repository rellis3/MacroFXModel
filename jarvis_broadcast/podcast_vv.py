"""VibeVoice voicing for the H.E.L.I.X. podcast (owner, 2026-12-08: the Edge browser voices sound robotic).

The laptop has no NVIDIA card, so VibeVoice-7B runs on a rented Modal GPU (tts/vibevoice_modal.py, account rellis3).
Each chapter is voiced as ONE conversation, so turns flow like real talk; the builder then treats a chapter as one clip.
The Modal client lives in its own venv (JarvisBroadcast/tts/.venv), never in the recorder's .venv-local.

The cast (owner-approved line-up, 2026-12-08), English voices from the VCTK corpus (CC BY 4.0, consented):
  SOPHIE host, TOM quant, HANNAH macro, GRAHAM sceptic; the older two-voice scripts map HOST -> SOPHIE, ANALYST -> TOM.
NOT THE DEFAULT since 2026-12-22 (owner: Chatterbox for all podcasts, podcast_cb.py); used only with HELIX_PODCAST_ENGINE=vibevoice, and a failure holds the episode.

THE TRANSCRIPT CHECK (owner, 2026-12-09: every podcast goes the way the gold episode did). VibeVoice sometimes ad-libs (8 Dec: a swear word) or
garbles a phrase. After voicing, Whisper large-v3 (tts/whisper_modal.py, Modal) transcribes each chapter and check() compares it with the script.
A chapter that fails is voiced once more with a different cfg_scale (decoding is greedy, so the same settings repeat the same audio) and checked
again; if any chapter still fails, render() raises and the builder uses the free voices for the whole episode. At most two voicing calls and two
transcription calls per episode.

THE MUSIC CHECK (owner, 2026-12-14: "build the music check"). VibeVoice also makes up background music, mostly where a chapter opens like a show
("This is HELIX The Weekly": 13 Dec Weekly, 14 Dec Market Profiles), and the words still match, so the transcript check passed it. Beside Whisper,
an AudioSet classifier (tts/whisper_modal.py music_many) scores "Music" on 3 s windows every second. A chapter with MUSIC_RUN windows in a row at
MUSIC_P or more is re-voiced in the same single re-voice call; the new take is kept when its words pass and it has less music. Music never fails
an episode on its own (a take with some music beats the robotic free voices), and if the music check cannot run, the episode goes on without it.
"""
from __future__ import annotations

import difflib
import json
import re
import subprocess
from pathlib import Path

import podcast_audio as PA

CAST = {
    'SOPHIE': 'vctk:p276_tight',
    'TOM': 'vctk:p243_tight',
    'HANNAH': 'vctk:p268_tight',
    'GRAHAM': 'vctk:p232_tight',
    'GUEST': 'vctk:p254_tight',
}
ALIAS = {'HOST': 'SOPHIE', 'ANALYST': 'TOM', 'QUANT': 'TOM', 'MACRO': 'HANNAH', 'SCEPTIC': 'GRAHAM', 'SKEPTIC': 'GRAHAM'}
MUSIC_P = 0.3          # AudioSet "Music" score that counts (clean chapters: median ~0.015; the 14 Dec opening reached 0.70)
MUSIC_RUN = 3          # windows in a row (one a second, each 3 s long) before a chapter is flagged
MAX_PART_WORDS = 550    # one VibeVoice take, about 2.5-3 minutes at its 180-225 words a minute; a longer chapter is split evenly at speaker turns
# (owner, 2026-12-20: the 19 Dec lesson's 8-minute take had scraping at 2:11 and 3:29, a huff at 3:09 and a garbled word at 1:53; it was 1800 before)
NOISE_P = 0.15          # recorded, never acted on: the AudioSet noise score (gasp, static, scrape...) of a window. Calibrated 2026-12-20 on the owner's four
                        # spots: they score above 95% of clean windows, but clean chapters score as often as the bad one, so it cannot pick a chapter to re-voice


def seat(speaker: str) -> str:
    s = str(speaker or '').strip().upper()
    s = ALIAS.get(s, s)
    return s if s in CAST else 'SOPHIE'


def hosts(segs) -> list:
    """The cast names heard in an episode, in order of first line (GUEST left out): shown under the title in the player."""
    out = []
    for g in segs or []:
        n = seat(g.get('speaker'))
        if n != 'GUEST' and n.title() not in out:
            out.append(n.title())
    return out


def describe(chapters, n=5) -> str:
    """A plain description from the chapter titles when the script carries none: 'In this episode: a, b and c.'"""
    t = [str(c.get('title', '')).strip() for c in chapters or [] if str(c.get('title', '')).strip()][:n]
    if not t:
        return ''
    return 'In this episode: ' + (t[0] if len(t) == 1 else ', '.join(t[:-1]) + ' and ' + t[-1]) + '.'


def clean(text: str) -> str:
    """Plain speech text for VibeVoice: one line, straight quotes."""
    t = str(text or '').replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    # The show's name as one word (owner 2026-12-14): VibeVoice read "H.E.L.I.X." and "HELIX" as letters or garble ("H-E-L-X",
    # "HER's Ix", "HLIX"); a test voicing of plain "Helix" came back right 6 of 6 in both voices.
    # The last dot stays as a full stop only before a capital or the end ("Welcome to H.E.L.I.X. It's" / "the H.E.L.I.X. podcast").
    t = re.sub(r'\bH\.E\.L\.I\.X(\.?)(?=(\s*)(.?))', lambda m: 'Helix' + ('.' if m.group(1) and (not m.group(3) or m.group(3).isupper()) else ''), t)
    t = re.sub(r'\bHELIX\b', 'Helix', t)
    return ' '.join(t.split())


def _split_even(lines: list, limit: int) -> list:
    """A chapter's lines in ceil(words / limit) takes of near-equal length, cut only between lines (speaker turns)."""
    total = sum(len(t.split()) for _, t in lines)
    k = max(1, -(-total // limit))
    if k == 1:
        return [lines]
    target, out, cur, w = total / k, [], [], 0
    for ln in lines:
        n = len(ln[1].split())
        if cur and len(out) < k - 1 and w + n / 2 > target:
            out.append(cur)
            cur, w = [], 0
        cur.append(ln)
        w += n
    return out + [cur]


def parts(segs: list[dict]) -> list[dict]:
    """Group the script's lines into parts: one per chapter, a long chapter split evenly into takes of at most about MAX_PART_WORDS
    (at speaker turns). Each part numbers its own speakers 1..n in order of first appearance, since VibeVoice maps 'Speaker N' to
    the Nth reference voice it is given."""
    chs = []
    for s in segs:
        txt = clean(s.get('text'))
        if not txt:
            continue
        ch = s.get('chapter') or ''
        if not chs or chs[-1]['chapter'] != ch:
            chs.append({'chapter': ch, 'lines': []})
        chs[-1]['lines'].append((seat(s.get('speaker')), txt))
    out = [{'chapter': c['chapter'], 'lines': ls} for c in chs for ls in _split_even(c['lines'], MAX_PART_WORDS)]
    res = []
    for p in out:
        order = []
        for who, _ in p['lines']:
            if who not in order:
                order.append(who)
        script = '\n'.join(f'Speaker {order.index(who) + 1}: {txt}' for who, txt in p['lines'])
        res.append({'chapter': p['chapter'], 'speaker': p['lines'][0][0], 'voices': [CAST[w] for w in order], 'script': script,
                    'text': ' '.join(t for _, t in p['lines'])})
    return res


SWEAR = re.compile(r"\b(fuck\w*|shit\w*|bitch\w*|bastard\w*|cunt\w*|dick\w*|piss\w*|bollocks|wank\w*|crap\w*|damn\w*|goddamn\w*|arse\w*|ass|asshole\w*|bloody|christ|jesus)\b", re.I)
NUMWORD = {'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10'}
MIN_RATIO = 0.85       # share of words that line up, script against what Whisper heard
MAX_RUN = 4            # a run of this many words added, dropped or changed (not number formatting) fails the chapter


CONTRACT = [(r"\bcan't\b", 'can not'), (r"\bwon't\b", 'will not'), (r"\blet's\b", 'let us'), (r"n't\b", ' not'), (r"'re\b", ' are'), (r"'ve\b", ' have'),
            (r"'ll\b", ' will'), (r"'d\b", ' would'), (r"\bi'm\b", 'i am'), (r"\b(it|that|there|what|here|he|she|who)'s\b", r'\1 is')]


def words(text: str) -> list[str]:
    t = str(text or '').lower().replace('%', ' percent ').replace('’', "'")
    for a, b in CONTRACT:
        t = re.sub(a, b, t)
    t = re.sub(r'(?<=\d),(?=\d{3})', '', t)
    t = re.sub(r'\b(?:[a-z]\.){2,}[a-z]?\.?', lambda m: m.group(0).replace('.', ''), t)   # H.E.L.I.X. -> helix, U.S. -> us: one word, as Whisper writes it (9 Dec 2026: the sign-off failed on five letters)
    return [NUMWORD.get(w, w) for w in re.sub(r"[^a-z0-9' ]", ' ', t).split()]


def check(script_text: str, transcript: list) -> dict:
    """{ok, ratio, issues}: what Whisper heard in one chapter against its script. Number formatting ("2.75" heard as "2 point 75") is ignored."""
    heard = ' '.join(str(x.get('text', '')) for x in transcript or [])
    a, b = words(script_text), words(heard)
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    ratio = round(sm.ratio(), 3) if a else 0.0
    issues = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == 'equal':
            continue
        sa, sb = ' '.join(a[i1:i2]), ' '.join(b[j1:j2])
        if re.fullmatch(r"[a-z' ]*", sa + sb) is None and len(sa.split()) <= 6 and len(sb.split()) <= 6:
            continue                                    # digits said as words or the other way round
        if max(i2 - i1, j2 - j1) >= MAX_RUN:
            issues.append(f'{op}: script "{sa[:90]}" heard "{sb[:90]}"')
    extra = set(m.group(0).lower() for m in SWEAR.finditer(heard)) - set(m.group(0).lower() for m in SWEAR.finditer(str(script_text)))
    if extra:
        issues.insert(0, f'ad-libbed: {", ".join(sorted(extra))}')
    if ratio < MIN_RATIO:
        issues.insert(0, f'only {ratio:.0%} of the words line up')
    return {'ok': not issues, 'ratio': ratio, 'issues': issues[:6]}


def _modal(tts_dir: Path, args: list, timeout: int) -> subprocess.CompletedProcess:
    return subprocess.run([str(tts_dir / '.venv' / 'Scripts' / 'modal.exe'), 'run', *args], cwd=str(tts_dir), capture_output=True, text=True, encoding='utf-8',
                          errors='replace', timeout=timeout, env={**__import__('os').environ, 'PYTHONIOENCODING': 'utf-8'})


def _voice(ps: list, out: Path, tts_dir: Path, timeout: int, cfg: float | None = None) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    (out / 'done.json').unlink(missing_ok=True)
    spec = out / 'vv_parts.json'
    spec.write_text(json.dumps([[p['script'], p['voices']] + ([cfg] if cfg else []) for p in ps], ensure_ascii=False), encoding='utf-8')
    r = _modal(tts_dir, [str(tts_dir / 'vibevoice_modal.py'), '--script', str(spec), '--out', str(out), '--parts'], timeout)
    done = out / 'done.json'
    if r.returncode != 0 or not done.exists():
        tail = '\n'.join((r.stdout + r.stderr).strip().splitlines()[-6:])
        raise RuntimeError(f'Modal run failed (exit {r.returncode}): {tail[:600]}')
    info = json.loads(done.read_text(encoding='utf-8'))
    clips = [out / f'part_{i:03d}.wav' for i in range(len(ps))]
    if info.get('parts') != len(ps) or not all(c.exists() and c.stat().st_size > 1000 for c in clips):
        raise RuntimeError(f'Modal returned {info.get("parts")} parts for {len(ps)}')
    return {**info, 'clips': clips}


def music_spans(scores) -> list:
    """[[start, end], ...] seconds where MUSIC_RUN or more windows in a row score MUSIC_P or more. scores: [[t, p_music, p_speech], ...]."""
    out, run = [], []
    for row in list(scores or []) + [[None, 0.0]]:
        if row[0] is not None and float(row[1]) >= MUSIC_P:
            run.append(float(row[0]))
            continue
        if len(run) >= MUSIC_RUN:
            out.append([run[0], run[-1] + 3.0])
        run = []
    return out


def noise_note(scores) -> dict:
    """What the noise scores saw in a take (recorded only): windows at NOISE_P or more and the top three, [t, p]. Older rows without the score count as none."""
    hi = sorted(([float(r[0]), float(r[3])] for r in scores or [] if len(r) > 3 and float(r[3]) >= NOISE_P), key=lambda x: -x[1])
    return {'windows': len(hi), 'top': [[round(t, 1), round(p, 3)] for t, p in hi[:3]]}


def music_secs(spans) -> float:
    return round(sum(b - a for a, b in spans or []), 1)


def _transcribe(clips: list[Path], out: Path, tts_dir: Path, timeout: int, music: bool = True):
    """(transcripts, music scores or None): Whisper for every clip and, beside it in the same Modal run, the music check."""
    lst, res = out.with_suffix('.clips.json'), out
    lst.write_text(json.dumps([str(c) for c in clips]), encoding='utf-8')
    res.unlink(missing_ok=True)
    mres = out.with_suffix('.music.json')
    mres.unlink(missing_ok=True)
    r = _modal(tts_dir, [str(tts_dir / 'whisper_modal.py'), '--audio', str(lst), '--out', str(res), '--parts'] + (['--music'] if music else []), timeout)
    if r.returncode != 0 or not res.exists():
        tail = '\n'.join((r.stdout + r.stderr).strip().splitlines()[-6:])
        raise RuntimeError(f'the transcript check could not run (exit {r.returncode}): {tail[:600]}')
    got = json.loads(res.read_text(encoding='utf-8'))
    if len(got) != len(clips):
        raise RuntimeError(f'the transcript check returned {len(got)} transcripts for {len(clips)} chapters')
    mus = None
    if music:
        try:
            mus = json.loads(mres.read_text(encoding='utf-8'))
            if len(mus) != len(clips):
                mus = None
        except Exception:
            mus = None
    return got, mus


def ready(tts_dir: Path) -> bool:
    return (tts_dir / '.venv' / 'Scripts' / 'modal.exe').exists() and (tts_dir / 'vibevoice_modal.py').exists() and (Path.home() / '.modal.toml').exists()


def render(segs: list[dict], work: Path, tts_dir: Path, log=print, timeout: int = 5400, retry_cfg: float = 1.6) -> tuple[list[Path], list[dict]]:
    """Voice the whole episode on Modal, check every chapter with Whisper, re-voice the failures once. Returns (clips, part segments) for
    podcast_build.assemble. Raises when the episode cannot be voiced cleanly (the builder then uses the free voices)."""
    ps = parts(segs)
    if not ps:
        raise RuntimeError('no lines to voice')
    out = work / 'vv'
    log(f'VibeVoice: {len(ps)} parts, {sum(len(p["text"].split()) for p in ps)} words, on Modal')
    info = _voice(ps, out, tts_dir, timeout)
    clips = info['clips']
    log(f"VibeVoice: done in {info.get('gen_s', 0):.0f} s on the GPU ({info.get('attn')})")
    heard, mus = _transcribe(clips, work / 'vv_transcripts.json', tts_dir, timeout)
    qa = [check(p['text'], t) for p, t in zip(ps, heard)]
    if mus is None:
        log('music check: could not run (the episode goes on without it)')
    else:
        for i, q in enumerate(qa):
            q['music'] = music_spans(mus[i])
            q['noise'] = noise_note(mus[i])
    # the local checks (podcast_audio): free, on the laptop, on wavs that already exist. A BURST joins the single
    # re-voice call the music check already makes; DRIFT is recorded only (it ranks the real fault first but separates
    # too poorly to throw away a take on).
    try:
        aud = PA.note(clips)
    except Exception as e:                       # never let a local check stop an episode
        aud = {'bursts': {}, 'drift': [], 'parts': []}
        log(f'burst/voice check: could not run ({e})')
    for i, hits in sorted(aud['bursts'].items()):
        qa[i]['bursts'] = hits
        log(f"burst check: part {i + 1} ({ps[i]['chapter']}): " + ', '.join(f'{t} s at {x}x the take' for t, x in hits))
    if aud['drift']:
        log('voice drift (recorded, not acted on): ' + '; '.join(
            f"part {i + 1} {band} voice at {t} s, {sim} like the rest of the episode" for i, band, t, sim in aud['drift']))

    bad = [i for i, q in enumerate(qa) if not q['ok']]
    loud = [i for i, q in enumerate(qa) if q['ok'] and (q.get('music') or i in aud['bursts'])]
    log(f"transcript check: {len(ps) - len(bad)} of {len(ps)} chapters clean" + ''.join(f"\n  part {i + 1} ({ps[i]['chapter']}): {'; '.join(qa[i]['issues'])}" for i in bad))
    if mus is not None:
        log(f"music check: {len(ps) - len(loud) - len([i for i in bad if qa[i].get('music')])} of {len(ps)} chapters with no made-up music"
            + ''.join(f"\n  part {i + 1} ({ps[i]['chapter']}): music at {', '.join(f'{a:.0f}-{b:.0f} s' for a, b in qa[i]['music'])}" for i in range(len(ps)) if qa[i].get('music')))
        noisy = [i for i in range(len(ps)) if (qa[i].get('noise') or {}).get('windows')]
        log(f"noise (recorded, not acted on): {len(noisy)} of {len(ps)} takes with a window at {NOISE_P} or more"
            + ''.join(f"\n  part {i + 1} ({ps[i]['chapter']}): {qa[i]['noise']['windows']} window(s), top {qa[i]['noise']['top']}" for i in noisy))
    if loud:      # music only: one more take in the same re-voice call; kept when its words pass and it has less music
        r2 = _voice([ps[i] for i in bad + loud], work / 'vv_redo', tts_dir, timeout, cfg=retry_cfg)
        h2, m2 = _transcribe(r2['clips'], work / 'vv_redo_transcripts.json', tts_dir, timeout)
        for k, i in enumerate(loud, start=len(bad)):
            q = check(ps[i]['text'], h2[k])
            # .get, not [...]: a part can now be here for a BURST alone, and then it has no music key at all
            sp = music_spans(m2[k]) if m2 is not None else (qa[i].get('music') or [])
            was = music_secs(qa[i].get('music'))
            try:
                nb = PA.bursts(r2['clips'][k])
            except Exception:
                nb = []
            had = qa[i].get('bursts') or []
            better = (music_secs(sp) < was) or (len(nb) < len(had))
            if q['ok'] and better:
                clips[i] = r2['clips'][k]
                qa[i] = {**q, 'music': sp, 'bursts': nb,
                         'noise': noise_note(m2[k]) if m2 is not None else qa[i].get('noise'), 'revoiced': True}
                log(f"re-voice: part {i + 1} kept the new take (music {was} -> {music_secs(sp)} s, bursts {len(had)} -> {len(nb)})")
            else:
                qa[i] = {**qa[i], 'music_retry': music_secs(sp), 'bursts_retry': nb, 'revoice_words_ok': q['ok']}
                log(f"re-voice: part {i + 1} kept the first take (the second had {music_secs(sp)} s of music and {len(nb)} burst(s){'' if q['ok'] else ', and its words failed'})")
        if bad:
            r2 = {'clips': r2['clips'][:len(bad)]}
            h2 = h2[:len(bad)]
    if bad:
        if not loud:
            redo = [ps[i] for i in bad]
            r2 = _voice(redo, work / 'vv_redo', tts_dir, timeout, cfg=retry_cfg)
            # keep the music scores: throwing them away here is how the 21 Dec scream shipped. The part had been
            # re-voiced for a transcript fix, and the take that replaced it was never scanned by anything.
            h2, m2 = _transcribe(r2['clips'], work / 'vv_redo_transcripts.json', tts_dir, timeout)
        still = []
        for k, i in enumerate(bad):
            q = check(ps[i]['text'], h2[k])
            # the replacement take is scanned too, so a fix for one fault cannot quietly introduce another
            try:
                nb = PA.bursts(r2['clips'][k])
            except Exception:
                nb = []
            extra = {'bursts': nb, 'revoiced': True}
            if m2 is not None and k < len(m2):
                extra['music'] = music_spans(m2[k])
                extra['noise'] = noise_note(m2[k])
            if nb:
                log(f"burst check: part {i + 1} still has {len(nb)} burst(s) after the re-voice: "
                    + ', '.join(f'{t} s at {x}x' for t, x in nb))
            if q['ok']:
                clips[i] = r2['clips'][k]
                qa[i] = {**q, **extra}
            else:
                still.append(i)
                qa[i] = {**q, **extra}
        log(f"transcript check after the re-voice: {len(bad) - len(still)} of {len(bad)} fixed"
            + ''.join(f"\n  part {i + 1} ({ps[i]['chapter']}): {'; '.join(qa[i]['issues'])}" for i in still))
        if still:
            (work / 'vv_qa.json').write_text(json.dumps(qa, indent=1, ensure_ascii=False), encoding='utf-8')
            raise RuntimeError(f'{len(still)} chapter(s) still not as written after a re-voice')
    (work / 'vv_qa.json').write_text(json.dumps(qa, indent=1, ensure_ascii=False), encoding='utf-8')
    return clips, [{'speaker': p['speaker'], 'chapter': p['chapter'], 'text': p['text']} for p in ps]
