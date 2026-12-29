"""Make the transcript with speakers for an episode ALREADY built on this laptop, from what its build folder still holds, and send it.

    python podcast_cues_backfill.py out/podcast/2026-12-29-podcast-howitworks [--send] [--base URL]

Reads script.json (who says what), cb_transcripts.json and cb_redo_transcripts.json (what Whisper heard, and when), cb_qa.json (which takes were
re-voiced), the takes themselves (their front trim) and l_NNN.wav (each take's length in the mix), and rebuilds the running order exactly as the
build did. It then CHECKS itself: the rebuilt chapters must start where the MP3's own chapters (chapters.txt) start, within 0.3 s. If they do not
(the weekly with Helix's clip, an episode voiced another way), nothing is written or sent. No GPU, no model call.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import helix_notify  # noqa: E402
import podcast_cb  # noqa: E402
import podcast_core as pc  # noqa: E402
import podcast_cues as PQ  # noqa: E402

BASE = 'https://macrofxmodel-production.up.railway.app'


def wav_len(p: Path) -> float:
    with wave.open(str(p)) as w:
        return w.getnframes() / float(w.getframerate())


def rebuild(work: Path) -> tuple[list[dict] | None, str]:
    """(cues, why not). cues is None when the folder cannot be rebuilt into the same episode."""
    need = [work / 'script.json', work / 'cb_transcripts.json', work / 'chapters.txt']
    if not all(f.exists() for f in need):
        return None, 'not a Chatterbox build folder (script.json, cb_transcripts.json and chapters.txt are needed)'
    ps = podcast_cb.parts(json.loads(need[0].read_text(encoding='utf-8')).get('segments') or [])
    heard = json.loads(need[1].read_text(encoding='utf-8'))
    lines = sorted(work.glob('l_[0-9][0-9][0-9].wav'))
    if not ps or len(heard) != len(ps) or len(lines) != len(ps):
        return None, f'{len(ps)} takes in the script, {len(heard)} heard, {len(lines)} in the mix'
    clips = [work / 'cb' / f'part_{i:03d}_paced.wav' for i in range(len(ps))]
    qa = json.loads((work / 'cb_qa.json').read_text(encoding='utf-8')) if (work / 'cb_qa.json').exists() else []
    if isinstance(qa, list) and any(q.get('revoiced') or q.get('revoice_kept_first') for q in qa):
        # the re-voiced takes, in the order they were re-voiced: every take that failed the first check (podcast_cb.render)
        bad = [i for i, q in enumerate(qa) if q.get('revoiced') or q.get('revoice_kept_first')]
        redo = work / 'cb_redo_transcripts.json'
        h2 = json.loads(redo.read_text(encoding='utf-8')) if redo.exists() else []
        for k, i in enumerate(bad):
            if qa[i].get('revoiced'):
                if k >= len(h2):
                    return None, 'a take was re-voiced but what Whisper heard of it is not in the folder'
                heard[i], clips[i] = h2[k], work / 'cb_redo' / f'part_{k:03d}_paced.wav'
    segs = podcast_cb._segs(ps, heard)
    durs = [wav_len(f) for f in lines]
    plan = pc.timeline(durs, [s['speaker'] for s in segs], [s.get('chapter') or '' for s in segs])
    real = [int(x) / 1000 for x in re.findall(r'^START=(\d+)', (work / 'chapters.txt').read_text(encoding='utf-8'), flags=re.M)]
    mine = [c['start'] for c in plan['chapters']]
    if len(real) != len(mine) or any(abs(a - b) > 0.3 for a, b in zip(real, mine)):
        return None, f'the rebuilt running order does not match the MP3 (chapters at {mine} against {real})'
    return PQ.episode_cues(plan['items'], segs, [PQ.lead_trim(c) if c.exists() else 0.0 for c in clips]), ''


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('folder')
    ap.add_argument('--send', action='store_true')
    ap.add_argument('--base', default=BASE)
    a = ap.parse_args(argv)
    work = Path(a.folder)
    cues, why = rebuild(work)
    if cues is None:
        print(f'{work.name}: skipped, {why}')
        return 1
    (work / 'cues.json').write_text(json.dumps(cues, ensure_ascii=False), encoding='utf-8')
    print(f"{work.name}: {len(cues)} lines, speakers {', '.join(PQ.speakers(cues))}, last at {cues[-1]['t']} s")
    if a.send:
        r = helix_notify.upload_transcript(a.base, work.name, cues)
        print('  sent' if r and r.get('ok') else f"  NOT sent: {(r or {}).get('error', 'no answer')}")
        return 0 if r and r.get('ok') else 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
