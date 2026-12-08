"""VibeVoice voicing for the H.E.L.I.X. podcast (owner, 2026-12-08: the Edge browser voices sound robotic).

The laptop has no NVIDIA card, so VibeVoice-7B runs on a rented Modal GPU (tts/vibevoice_modal.py, account rellis3).
Each chapter is voiced as ONE conversation, so turns flow like real talk; the builder then treats a chapter as one clip.
The Modal client lives in its own venv (JarvisBroadcast/tts/.venv), never in the recorder's .venv-local.

The cast (owner-approved line-up, 2026-12-08), English voices from the VCTK corpus (CC BY 4.0, consented):
  SOPHIE host, TOM quant, HANNAH macro, GRAHAM sceptic; the older two-voice scripts map HOST -> SOPHIE, ANALYST -> TOM.
A failure here is never retried (paid service): the builder falls back to the free voices for that episode.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

CAST = {
    'SOPHIE': 'vctk:p276_tight',
    'TOM': 'vctk:p243_tight',
    'HANNAH': 'vctk:p268_tight',
    'GRAHAM': 'vctk:p232_tight',
    'GUEST': 'vctk:p254_tight',
}
ALIAS = {'HOST': 'SOPHIE', 'ANALYST': 'TOM', 'QUANT': 'TOM', 'MACRO': 'HANNAH', 'SCEPTIC': 'GRAHAM', 'SKEPTIC': 'GRAHAM'}
MAX_PART_WORDS = 1800   # one VibeVoice pass; longer chapters are split at a speaker turn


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
    return ' '.join(t.split())


def parts(segs: list[dict]) -> list[dict]:
    """Group the script's lines into parts: one per chapter (split if very long). Each part numbers its own speakers 1..n
    in order of first appearance, since VibeVoice maps 'Speaker N' to the Nth reference voice it is given."""
    out, cur, words = [], None, 0
    for s in segs:
        txt = clean(s.get('text'))
        if not txt:
            continue
        ch, n = s.get('chapter') or '', len(txt.split())
        if cur is None or ch != cur['chapter'] or words + n > MAX_PART_WORDS:
            cur = {'chapter': ch, 'lines': []}
            out.append(cur)
            words = 0
        cur['lines'].append((seat(s.get('speaker')), txt))
        words += n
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


def ready(tts_dir: Path) -> bool:
    return (tts_dir / '.venv' / 'Scripts' / 'modal.exe').exists() and (tts_dir / 'vibevoice_modal.py').exists() and (Path.home() / '.modal.toml').exists()


def render(segs: list[dict], work: Path, tts_dir: Path, log=print, timeout: int = 5400) -> tuple[list[Path], list[dict]]:
    """Voice the whole episode on Modal in one call. Returns (clips, part segments) for podcast_build.assemble."""
    ps = parts(segs)
    if not ps:
        raise RuntimeError('no lines to voice')
    out = work / 'vv'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'done.json').unlink(missing_ok=True)
    spec = work / 'vv_parts.json'
    spec.write_text(json.dumps([[p['script'], p['voices']] for p in ps], ensure_ascii=False), encoding='utf-8')
    cmd = [str(tts_dir / '.venv' / 'Scripts' / 'modal.exe'), 'run', str(tts_dir / 'vibevoice_modal.py'),
           '--script', str(spec), '--out', str(out), '--parts']
    log(f'VibeVoice: {len(ps)} parts, {sum(len(p["text"].split()) for p in ps)} words, on Modal')
    r = subprocess.run(cmd, cwd=str(tts_dir), capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout,
                       env={**__import__('os').environ, 'PYTHONIOENCODING': 'utf-8'})
    done = out / 'done.json'
    if r.returncode != 0 or not done.exists():
        tail = '\n'.join((r.stdout + r.stderr).strip().splitlines()[-6:])
        raise RuntimeError(f'Modal run failed (exit {r.returncode}): {tail[:600]}')
    info = json.loads(done.read_text(encoding='utf-8'))
    clips = [out / f'part_{i:03d}.wav' for i in range(len(ps))]
    if info.get('parts') != len(ps) or not all(c.exists() and c.stat().st_size > 1000 for c in clips):
        raise RuntimeError(f'Modal returned {info.get("parts")} parts for {len(ps)}')
    log(f"VibeVoice: done in {info.get('gen_s', 0):.0f} s on the GPU ({info.get('attn')})")
    return clips, [{'speaker': p['speaker'], 'chapter': p['chapter'], 'text': p['text']} for p in ps]
