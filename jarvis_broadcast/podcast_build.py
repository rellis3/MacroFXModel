"""The H.E.L.I.X. PODCAST builder: the audio-first programme, built for the ear (not the video's soundtrack). Light CPU, no browser: the server writes the script and speaks
each line; this file joins the lines with ffmpeg, puts an original intro sting, chapter stingers and a quiet ducked pad under them, normalises to -16 LUFS / -1 dBTP,
writes an MP3 with ID3 chapters and uploads it to the private feed (helix_notify.upload_podcast; the server sends the Telegram note).

  python podcast_build.py --kind daily --force          RETIRED as a scheduled run (owner 2026-12-06: the podcast is weekly plus release flashes); by hand only
  python podcast_build.py --kind weekly                 Sundays 18:50 ("Helix Podcast Weekly", run_podcast.bat weekly): after the 18:00 week ahead
  python podcast_build.py --kind profile|howitworks|diary|teardown|lesson   the themed shows, one a week each (Mon 19:30, Tue 18:30, Wed 19:30, Thu 18:30, Sat 10:00; catch-ups at 22:00)
  python podcast_build.py --kind preview                the night before a big release (Sun-Thu 17:45, catch-up 20:15); exits quietly when nothing big is due tomorrow
  python podcast_build.py --kind flash --release-key K --release-ms MS --release-ccy USD --release-name "Non-farm payrolls"   (special_check.py, after a release special)
  python podcast_build.py --kind daily --dry-run        a REAL fact pack from the live public site, the TEMPLATE dialogue (no model call), the first 3 lines voiced with the
                                                        free Edge voices, a short MP3 in --out. Needs node and the repo (scripts/helix_podcast_script.mjs). Never uploads.
Options: --base URL  --out DIR  --force (outside the time window)  --no-upload  --template (ask the server for the template script, no model call)  --lines N (dry run)

Waiting: a running recorder (out/recorder.pid, record_broadcast.py) is waited for, up to 90 minutes, and never ended; a second podcast build exits at once (out/podcast.pid).
Failures: one note through the server (helix_notify.notify_failed), the run log in out/podcast.log, exit 1. The script call is never retried (it can pay for a model call).
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import wave
from datetime import date, datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import helix_notify  # noqa: E402
import podcast_core as pc  # noqa: E402
from broadcast_core import is_stock_story, loudnorm_measured  # noqa: E402
try:
    import podcast_vv  # noqa: E402
    import podcast_cb  # noqa: E402
    import podcast_cues  # noqa: E402
    LOAD_ERROR = None
except ImportError as _e:   # 22 and 23 Dec 2026: numpy was not in this Python, so three shows died on this line with no log line and no message
    podcast_vv, podcast_cb, podcast_cues, LOAD_ERROR = None, None, None, f'{_e} (install jarvis_broadcast/requirements.txt into this Python: {sys.executable})'

BASE = os.environ.get('JARVIS_SITE', 'https://macrofxmodel-production.up.railway.app')
OUT = HERE / 'out'
TTS_DIR = Path(os.environ.get('HELIX_TTS_DIR') or HERE / 'tts')   # HELIX_TTS_DIR: a test build from the repo against the laptop's tts venv. Chatterbox (podcast_cb) and VibeVoice (podcast_vv) on Modal; their client venv lives here on the laptop
# the free (Edge) voices are two: HOST (a man) and ANALYST (a woman). The four-host scripts map onto them when VibeVoice is not used.
EDGE_SEAT = {'SOPHIE': 'ANALYST', 'HANNAH': 'ANALYST', 'TOM': 'HOST', 'GRAHAM': 'HOST', 'GUEST': 'HOST'}
WAIT_LIMIT_S = 90 * 60


def voice_engine(env, cb_ready: bool, vv_ready: bool) -> str:
    """Which voices an episode is made with: 'chatterbox', 'vibevoice', 'edge', or 'hold' (make nothing, send a failure note).
    Owner, 2026-12-22: Chatterbox for ALL podcasts. Owner, 2026-12-28: never publish on VibeVoice or Edge in its place; when
    Chatterbox cannot run, the episode is HELD and the owner told. VibeVoice and Edge stay only as deliberate choices by hand
    (HELIX_PODCAST_ENGINE=vibevoice|edge, or the older HELIX_PODCAST_EDGE=1). plans/OWNER_DECISIONS.md."""
    want = 'edge' if env.get('HELIX_PODCAST_EDGE') else str(env.get('HELIX_PODCAST_ENGINE') or 'chatterbox').strip().lower()
    if want == 'edge':
        return 'edge'
    if want == 'vibevoice':
        return 'vibevoice' if vv_ready else 'hold'
    return 'chatterbox' if cb_ready else 'hold'


def log(msg: str) -> None:
    line = f"{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}  {msg}"
    enc = sys.stdout.encoding or 'utf-8'
    print(line.encode(enc, 'replace').decode(enc), flush=True)   # 24 Dec 2026: a tick in an error message could not be printed, and that hid the error itself
    try:
        OUT.mkdir(parents=True, exist_ok=True)
        with open(OUT / 'podcast.log', 'a', encoding='utf-8') as f:
            f.write(line + '\n')
    except OSError:
        pass


def ffmpeg_exe() -> str:
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        exe = shutil.which('ffmpeg')
        if not exe:
            raise RuntimeError('ffmpeg not found: pip install imageio-ffmpeg (or install ffmpeg and put it on PATH)')
        return exe


def run(cmd: list[str], timeout: int = 600, capture: bool = False) -> subprocess.CompletedProcess:
    """One ffmpeg step at below-normal priority (the laptop also records videos)."""
    flags = pc.LOW_PRIORITY if os.name == 'nt' else 0
    return subprocess.run(cmd, check=not capture, timeout=timeout, capture_output=capture, text=capture, creationflags=flags)


def wav_len(path: Path) -> float:
    with wave.open(str(path), 'rb') as w:
        return pc.wav_seconds(w.getnframes(), w.getframerate())


def pid_alive(pid: int) -> bool:
    if not pid:
        return False
    try:
        q = subprocess.run(['powershell', '-NoProfile', '-Command', f'(Get-CimInstance Win32_Process -Filter "ProcessId={pid}").CommandLine'], capture_output=True, text=True, timeout=30)
        return 'podcast_build' in (q.stdout or '')
    except Exception:
        return False


def claim_lock(out_dir: Path) -> bool:
    """out/podcast.pid: one podcast build at a time (a stale file from a dead process is taken over)."""
    f = out_dir / 'podcast.pid'
    try:
        old = int(f.read_text().strip()) if f.exists() else 0
    except Exception:
        old = 0
    if old and old != os.getpid() and pid_alive(old):
        return False
    out_dir.mkdir(parents=True, exist_ok=True)
    f.write_text(str(os.getpid()))
    return True


def release_lock(out_dir: Path) -> None:
    try:
        f = out_dir / 'podcast.pid'
        if f.exists() and f.read_text().strip() == str(os.getpid()):
            f.unlink()
    except Exception:
        pass


def podcast_alive(out_dir: Path) -> int:
    """The process id of a running podcast build, else 0 (special_check.py asks before it starts a recording)."""
    try:
        pid = int((out_dir / 'podcast.pid').read_text().strip())
    except Exception:
        return 0
    return pid if pid != os.getpid() and pid_alive(pid) else 0


def wait_for_recorder(out_dir: Path, limit_s: int = WAIT_LIMIT_S, sleep=time.sleep, alive=None) -> bool:
    """Queue behind a running video recorder (the same check the release special uses); never end it. False after limit_s."""
    if alive is None:
        import record_broadcast as rb
        alive = lambda: rb.recorder_alive(out_dir)  # noqa: E731
    t0, noted = time.time(), False
    while True:
        pid = alive()
        if not pid:
            return True
        if time.time() - t0 > limit_s:
            log(f'a recorder (process {pid}) is still running after {limit_s // 60} min: not building the podcast')
            return False
        if not noted:
            log(f'a recorder (process {pid}) is running: the podcast waits for it (nothing is closed)')
            noted = True
        sleep(30)


def dry_script(kind: str, base: str, work: Path, lines: int, release: dict | None) -> dict:
    """--dry-run: the repo's node script builds the fact pack from the live public site, the template dialogue and the first `lines` clips (free Edge voices)."""
    node = shutil.which('node')
    cli = HERE.parent / 'scripts' / 'helix_podcast_script.mjs'
    if not node or not cli.exists():
        raise RuntimeError('the dry run needs node and the repo (scripts/helix_podcast_script.mjs)')
    out = work / 'script.json'
    args = [node, str(cli), '--kind', kind, '--base', base, '--out', str(out), '--voice-lines', str(lines), '--clips', str(work / 'clips')]
    if release:
        args += ['--release-ms', str(int(release['ms'])), '--release-ccy', release.get('ccy') or '', '--release-name', release.get('name') or '', '--release-key', release.get('key') or '']
    subprocess.run(args, check=True, timeout=600, cwd=str(HERE.parent))
    return json.loads(out.read_text(encoding='utf-8'))


LINE_PAUSE_S = 0.4   # between voiced lines: the Edge voices refuse requests in bursts after ~25 quick ones (2 Dec 2026)


def render_lines(base: str, segs: list[dict], work: Path, provider: str | None, reuse: bool = False) -> list[Path]:
    """Each line voiced by the server. reuse=True (the same script as a failed build in this folder): lines already on disk are kept, so a re-run picks up where it stopped."""
    clips = []
    for i, s in enumerate(segs):
        p = work / f'line_{i:03d}.mp3'
        if reuse and p.exists() and p.stat().st_size > 500:
            clips.append(p)
            continue
        if clips:
            time.sleep(LINE_PAUSE_S)
        buf = helix_notify.podcast_voice(base, s['text'], s['speaker'], provider, log=log)
        if not buf:
            raise RuntimeError(f'line {i + 1} of {len(segs)} ({s["speaker"]}) could not be voiced')
        p = work / f'line_{i:03d}.mp3'
        p.write_bytes(buf)
        clips.append(p)
    return clips


def with_thesis_clip(clips: list, segs: list[dict], day, voice_intro=None) -> tuple[list, list[dict]]:
    """The weekly's "The week's argument" opens on Helix's own voice: the week's Monday thesis clip (else the earliest kept), from out/clips (record_broadcast.save_thesis_clip).
    A host always introduces it ("Here's how Helix put it on Wednesday's morning video."), voiced by voice_intro(text, speaker) -> wav path; with no intro voice the
    clip is left out (owner, 2026-12-28: the clip alone was heard as a bad reader). A clip of the stock "plain record of what moved" story is never used."""
    cdir = OUT / 'clips'
    try:
        if not cdir.exists():
            log('thesis clip: none kept this week; the argument opens on the hosts')
            return clips, segs
        names = [p.name for p in cdir.iterdir()]
        stock = set()
        for n in names:
            if n.startswith('morning-thesis-') and n.endswith('.json'):
                try:
                    if is_stock_story(json.loads((cdir / n).read_text(encoding='utf-8')).get('text')):
                        stock.add(n[len('morning-thesis-'):-len('.json')])
                except Exception:
                    pass
        d = pc.thesis_clip_for(names, day, skip=stock)
        if not d:
            log('thesis clip: none kept this week' + (f" (left out as the stock market record, not a desk story: {', '.join(sorted(stock))})" if stock else '') + '; the argument opens on the hosts')
            return clips, segs
        k = pc.argument_index(segs)
        if k is None:
            log('thesis clip: not used (no argument chapter)')
            return clips, segs
        if voice_intro is None:
            log('thesis clip: not used (no host voice to introduce it)')
            return clips, segs
        meta = json.loads((cdir / f'morning-thesis-{d}.json').read_text(encoding='utf-8'))
        who, line = pc.intro_speaker(segs, k), pc.clip_intro(d)
        intro = {'clip': voice_intro(line, who), 'text': line, 'speaker': who}
        c2, s2 = pc.splice_clip(clips, segs, cdir / f'morning-thesis-{d}.wav', meta.get('text') or '', intro=intro)
        log(f"thesis clip: {d}, introduced by {who} (\"{line}\"), played before the week's argument")
        return c2, s2
    except Exception as e:
        log(f'thesis clip: skipped ({e})')
        return clips, segs


def assemble(ff: str, clips: list[Path], segs: list[dict], work: Path, out_mp3: Path, title: str) -> dict:
    """The whole mix: lines to WAV, the sting / stinger / silences, the speech track, the ducked bed, two-pass loudness, chapters, MP3. Returns {'seconds', 'chapters', 'lufs'}."""
    w = work.as_posix()
    run(pc.cmd_intro(ff, f'{w}/intro.wav'))
    run(pc.cmd_sting(ff, f'{w}/sting.wav'))
    durs = []
    for i, c in enumerate(clips):
        dst = f'{w}/l_{i:03d}.wav'
        run(pc.cmd_line_wav(ff, str(c), dst))
        pc.soften_wav(dst)      # short fades at every hard cut into or out of digital silence (2026-12-20)
        durs.append(wav_len(Path(dst)))
    plan = pc.timeline(durs, [s['speaker'] for s in segs], [s.get('chapter') or '' for s in segs])
    order, sil = pc.concat_order(plan, w)
    for sec in sil:
        run(pc.cmd_silence(ff, pc.silence_name(w, sec), sec))
    (work / 'concat.txt').write_text(pc.concat_text(order), encoding='utf-8')
    run(pc.cmd_concat(ff, f'{w}/concat.txt', f'{w}/speech.wav'))
    run(pc.cmd_bed(ff, f'{w}/bed.wav', plan['total']))
    run(pc.cmd_mix(ff, f'{w}/speech.wav', f'{w}/bed.wav', f'{w}/mixed.wav'))
    r = run(pc.cmd_measure(ff, f'{w}/mixed.wav'), capture=True)
    m = loudnorm_measured(r.stderr)
    (work / 'chapters.txt').write_text(pc.ffmetadata(plan['chapters'], title), encoding='utf-8')
    run(pc.cmd_final(ff, f'{w}/mixed.wav', f'{w}/chapters.txt', str(out_mp3), m))
    cues = None
    try:      # the transcript with speakers (podcast_cues): made from what is already here, and never the reason an episode fails
        cues = podcast_cues.episode_cues(plan['items'], segs, [podcast_cues.lead_trim(c) if str(c).lower().endswith('.wav') else 0.0 for c in clips])
        (work / 'cues.json').write_text(json.dumps(cues, ensure_ascii=False), encoding='utf-8')
    except Exception as e:
        log(f'transcript with speakers: not made ({e})')
    return {'seconds': round(wav_len(Path(f'{w}/mixed.wav')), 1), 'chapters': plan['chapters'], 'lufs': m.get('input_i') if m else None, 'cues': cues}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description='H.E.L.I.X. podcast builder')
    ap.add_argument('--kind', choices=list(pc.PARTS), default='daily')
    ap.add_argument('--base', default=BASE)
    ap.add_argument('--out', default=None, help='where the MP3 goes (default out/podcast/<episode id>/)')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--lines', type=int, default=3, help='dry run: how many lines to voice')
    ap.add_argument('--force', action='store_true', help='build outside the time window')
    ap.add_argument('--no-upload', action='store_true')
    ap.add_argument('--replace', action='store_true', help='rebuild and OVERWRITE an episode already on the feed (same id, same place, no second notice); implies --force')
    ap.add_argument('--template', action='store_true', help='ask the server for the template script (no model call)')
    ap.add_argument('--script', default=None, help='voice an existing script.json (a re-voice or a test): no call to the server for a script, so no model call')
    ap.add_argument('--date', default=None, help='the episode date YYYY-MM-DD (a re-voice of an earlier episode); default today')
    ap.add_argument('--no-notify', action='store_true', help='a test build: never send a failure note (28 Dec 2026: two test builds sent the owner real FAILED notes)')
    ap.add_argument('--release-key'), ap.add_argument('--release-ms', type=float), ap.add_argument('--release-ccy'), ap.add_argument('--release-name')
    a = ap.parse_args(argv)
    if a.replace:
        a.force = True
    part, now = pc.PARTS[a.kind], datetime.now()
    if a.date:
        now = datetime.combine(date.fromisoformat(a.date), now.time())
    if a.no_notify:
        helix_notify.notify_failed = lambda *x, **k: log('failure note NOT sent (--no-notify)') or False
    release = {'key': a.release_key, 'ms': a.release_ms, 'ccy': a.release_ccy, 'name': a.release_name} if a.kind == 'flash' else None
    if a.kind == 'flash' and not a.dry_run and not a.release_ms:
        log('a flash needs --release-ms (special_check.py passes it)')
        return 2
    ok, why = pc.in_window(a.kind, now)
    if not ok and not a.force and not a.dry_run:
        log(f'{a.kind} podcast skipped: {why} (use --force)')
        return 0
    ep = pc.episode_id(now.date(), a.kind, a.release_key) + ('-dry' if a.dry_run else '')
    # Sunday has two starts (18:50 and a 21:30 catch-up, 2026-12-06: a restart at 18:52 on 29 Nov killed the only one). A build whose episode is already
    # on the feed stops here, so the catch-up costs nothing when the first run worked. If the list cannot be read, build anyway (the upload is duplicate-safe).
    # The list is the PUBLIC one, and a private show (the diary) is never on it: the marker this laptop leaves after an upload covers it (2026-12-16: the 22:00
    # catch-up would have voiced the diary a second time on the paid graphics card).
    marker = (Path(a.out) if a.out else OUT / 'podcast' / ep) / 'published.json'
    if not a.dry_run and not a.force and a.kind != 'flash':
        if marker.exists():
            log(f'{ep} was already uploaded from this laptop: nothing to do')
            return 0
        have = helix_notify.published_ids(a.base, log=log)
        if have is not None and ep in have:
            log(f'{ep} is already on the podcast feed: nothing to do')
            return 0
    work = Path(a.out) if a.out else OUT / 'podcast' / ep
    work.mkdir(parents=True, exist_ok=True)
    if not a.dry_run:
        if not claim_lock(OUT):
            log('another podcast build is running: exiting')
            return 0
        if not wait_for_recorder(OUT):
            helix_notify.notify_failed(a.base, part, 'a video recorder was still running after 90 minutes', log=log)
            release_lock(OUT)
            return 1
    try:
        if a.dry_run:
            ff = ffmpeg_exe()
            j = dry_script(a.kind, a.base, work, max(1, min(12, a.lines)), release)
            got = [c for c in j.get('clips', []) if c.get('file')]
            if not got:
                raise RuntimeError(f"the free voice was not reachable: {(j.get('clips') or [{}])[0].get('error', 'no clip')}")
            segs, clips = [j['segments'][c['index']] for c in got], [Path(c['file']) for c in got]
        else:
            # a failed build left its script here (script.partial.json): re-use it and its voiced lines (no second model call, the same episode); --template asks afresh
            part_f, reuse = work / 'script.partial.json', False
            j = None
            if part_f.exists() and not a.template:
                try:
                    j = json.loads(part_f.read_text(encoding='utf-8'))
                    reuse = bool(j.get('segments'))
                    log(f"re-using the script of the earlier failed build ({len(j.get('segments') or [])} lines)")
                except Exception:
                    j = None
            if a.script:
                j, reuse = json.loads(Path(a.script).read_text(encoding='utf-8')), False
                log(f"voicing the existing script {a.script} ({len(j.get('segments') or [])} lines): no script call to the server")
            elif not reuse:
                j = helix_notify.podcast_script(a.base, a.kind, release, model=not a.template, log=log)
            if j and j.get('skip'):      # a themed show with nothing to make today (no big release tomorrow, a quiet research week): not a failure
                log(f"{a.kind} podcast: nothing to make today ({j.get('reason')})")
                return 0
            if not j or not j.get('ok') or not j.get('segments'):
                raise RuntimeError(f"no script from the server: {(j or {}).get('error', 'no answer')}")
            # ffmpeg is looked up here, after the skip, so a show with nothing to make exits quietly on a machine without it (the CI runner,
            # 2026-12-13: test_show_with_nothing_to_make_exits_quietly); a real build still fails before any voice is rendered or anything is uploaded
            ff = ffmpeg_exe()
            segs = j['segments']
            part_f.write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding='utf-8')
            mdl = j.get('model') or {}
            if not mdl.get('used') and mdl.get('firstViolations'):
                log(f"the model script's fact-gate failures: {json.dumps(mdl.get('firstViolations'), ensure_ascii=False)[:1500]}")
            info = helix_notify.podcast_voice_info(a.base, log=log)
            provider = pc.voice_provider(info, sum(len(s['text']) for s in segs))
            log(f"script: {len(segs)} lines, {j.get('words')} words, model {'used' if (j.get('model') or {}).get('used') else 'not used (' + str((j.get('model') or {}).get('reason')) + ')'}, gate {'ok' if (j.get('gate') or {}).get('ok') else 'FAILED'}")
            # the engine (voice_engine): Chatterbox for every show since the owner's decision of 22 Dec 2026. A failure to voice HOLDS the
            # episode (the outer except sends the failure note); it is never published on other voices instead (owner, 28 Dec 2026).
            eng = voice_engine(os.environ, podcast_cb.ready(TTS_DIR), podcast_vv.ready(TTS_DIR))
            log(f'voices: {eng}')
            clips, mix_segs, cast = None, segs, None
            if eng == 'hold':
                raise RuntimeError('HELD, not published: Chatterbox is not set up on this laptop (tts/.venv modal, tts/chatterbox_modal.py, ~/.modal.toml)')
            if eng == 'chatterbox':
                try:
                    clips, mix_segs, cbq = podcast_cb.render(segs, work, TTS_DIR, log=log)
                except Exception as e:
                    raise RuntimeError(f'HELD, not published: Chatterbox could not voice the episode ({e})') from e
                cast = podcast_vv.hosts(segs)
                if cbq.get('still'):
                    log(f"note: chapters still not exactly as written after the re-voice (kept on Chatterbox): {', '.join(cbq['still'])}")
            elif eng == 'vibevoice':
                clips, mix_segs = podcast_vv.render(segs, work, TTS_DIR, log=log)   # chosen by hand; a failure holds the episode too
                cast = podcast_vv.hosts(segs)
            if clips is None:       # 'edge': only when chosen by hand
                segs = [{**g, 'speaker': EDGE_SEAT.get(str(g.get('speaker', '')).upper(), g.get('speaker'))} for g in segs]
                clips = render_lines(a.base, segs, work, provider, reuse=reuse)
            segs = mix_segs
            if a.kind == 'weekly':
                vi = (lambda t, who: podcast_cb.voice_line(t, who, work / 'cb_intro', TTS_DIR, log=log)) if eng == 'chatterbox' else None
                clips, segs = with_thesis_clip(clips, segs, now.date(), voice_intro=vi)
        (work / 'script.json').write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding='utf-8')
        title = pc.episode_title(a.kind, now.date(), (release or {}).get('name'), j.get('episodeTitle')) + (' (dry run)' if a.dry_run else '')
        mp3 = work / f'{ep}.mp3'
        res = assemble(ff, clips, segs, work, mp3, title)
        log(f"built {mp3} ({mp3.stat().st_size // 1024} KB, {res['seconds']} s, {len(res['chapters'])} chapters, measured {res['lufs']} LUFS before normalising to -16)")
        if a.dry_run or a.no_upload:
            log('dry run: not uploaded' if a.dry_run else '--no-upload: not uploaded')
            return 0
        desc = (j.get('desc') or '').strip() or podcast_vv.describe(res.get('chapters'))   # the player shows it under the title (2026-12-08)
        up = helix_notify.upload_podcast(a.base, mp3, ep, title, part, res['seconds'], chapters=res.get('chapters'), forward=j.get('forward') if a.kind == 'weekly' else None,
                                         replace=a.replace, desc=desc, hosts=cast, log=log)
        if not up or not up.get('ok'):
            raise RuntimeError(f"upload failed: {(up or {}).get('error', 'no answer')}")
        marker.write_text(json.dumps({'id': ep, 'at': datetime.now().isoformat(timespec='seconds')}), encoding='utf-8')
        if res.get('cues'):      # after the episode is up, and never a failure of it: the player shows who is speaking, line by line
            tr = helix_notify.upload_transcript(a.base, ep, res['cues'], log=log)
            log(f"transcript with speakers: {len(res['cues'])} lines {'sent' if tr and tr.get('ok') else 'NOT sent (' + str((tr or {}).get('error', 'no answer')) + ')'}")
        log(f"{'replaced' if up.get('replaced') else 'published'} {ep} on the podcast feed{' (already there: use --replace to overwrite)' if up.get('duplicate') else ''}")
        return 0
    except Exception as e:
        log(f'{a.kind} podcast FAILED: {e}')
        if not a.dry_run:
            helix_notify.notify_failed(a.base, part, f'podcast: {e}', log=log)
        return 1
    finally:
        if not a.dry_run:
            release_lock(OUT)


if __name__ == '__main__':
    if LOAD_ERROR:
        log(f'podcast FAILED before it started: {LOAD_ERROR}')
        if '--dry-run' not in sys.argv:
            helix_notify.notify_failed(BASE, 'podcast', f'podcast: {LOAD_ERROR}', log=log)
        sys.exit(1)
    sys.exit(main())
