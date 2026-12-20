"""python -m pytest jarvis_broadcast/test_podcast_build.py. The H.E.L.I.X. podcast builder: episode ids and titles, windows, the running order and chapters, the ffmpeg
command lines (no real ffmpeg except ONE tiny smoke test, skipped when ffmpeg is missing), the voice-provider choice, the server calls (fake network) and the flash hook."""
import io
import json
import os
import subprocess
import sys
import tempfile
import urllib.error
import wave
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import helix_notify as hn  # noqa: E402
import podcast_core as pc  # noqa: E402
import special_check as sc  # noqa: E402


def test_episode_ids_titles_and_parts():
    assert {k: pc.PARTS[k] for k in ('daily', 'weekly', 'flash')} == {'daily': 'podcast-daily', 'weekly': 'podcast-weekly', 'flash': 'podcast-flash'}
    # the themed shows (2026-12-12): the same part names the server accepts (js/jarvis/helixPodcastCore.js PART_OF)
    for k in ('profile', 'howitworks', 'teardown', 'lesson', 'preview', 'diary'):
        assert pc.PARTS[k] == f'podcast-{k}' and pc.LABEL[k]
    assert pc.episode_id(date(2026, 12, 14), 'profile') == '2026-12-14-podcast-profile'
    assert pc.episode_title('profile', date(2026, 12, 14), None, 'Market Profiles: the euro against the dollar') == 'H.E.L.I.X. Market Profiles: the euro against the dollar · Mon 14 Dec'
    assert pc.episode_id(date(2026, 11, 30), 'daily') == '2026-11-30-podcast-daily'
    assert pc.episode_id(date(2026, 12, 4), 'flash', '2026-12-04|USD|13:30') == '2026-12-04-podcast-flash-2026-12-04-usd-13-30'
    assert len(pc.episode_id(date(2026, 12, 4), 'flash', 'x' * 200)) == 64
    assert pc.episode_title('daily', date(2026, 11, 30)) == 'H.E.L.I.X. Daily · Mon 30 Nov'
    assert pc.episode_title('weekly', date(2026, 11, 29)) == 'H.E.L.I.X. Weekly · Sun 29 Nov'
    assert pc.episode_title('flash', date(2026, 12, 4), 'US Non-farm payrolls').startswith('H.E.L.I.X. Release flash · US Non-farm payrolls')


def test_windows():
    assert pc.in_window('daily', datetime(2026, 11, 30, 7, 50))[0]
    assert not pc.in_window('daily', datetime(2026, 11, 30, 7, 10))[0], 'never before the 07:00 video is done'
    assert not pc.in_window('daily', datetime(2026, 11, 30, 13, 0))[0]
    assert not pc.in_window('daily', datetime(2026, 11, 28, 8, 0))[0], 'weekdays only'
    assert pc.in_window('weekly', datetime(2026, 11, 29, 18, 50))[0]
    assert not pc.in_window('weekly', datetime(2026, 11, 29, 18, 10))[0], 'after the 18:00 week ahead'
    assert not pc.in_window('weekly', datetime(2026, 11, 30, 19, 0))[0]
    assert pc.in_window('flash', datetime(2026, 12, 4, 14, 20))[0]


def test_show_windows():
    # 14 Dec 2026 is a Monday
    assert pc.in_window('profile', datetime(2026, 12, 14, 19, 30))[0] and pc.in_window('profile', datetime(2026, 12, 14, 22, 0))[0], 'the slot and its catch-up'
    assert not pc.in_window('profile', datetime(2026, 12, 14, 19, 0))[0] and not pc.in_window('profile', datetime(2026, 12, 15, 19, 30))[0]
    assert pc.in_window('howitworks', datetime(2026, 12, 15, 18, 30))[0] and pc.in_window('diary', datetime(2026, 12, 16, 19, 30))[0]
    assert pc.in_window('teardown', datetime(2026, 12, 17, 18, 30))[0] and pc.in_window('lesson', datetime(2026, 12, 19, 10, 0))[0]
    assert not pc.in_window('lesson', datetime(2026, 12, 19, 9, 30))[0], 'after the 09:00 week in review'
    assert pc.in_window('preview', datetime(2026, 12, 13, 17, 45))[0], 'Sunday evening'
    assert not pc.in_window('preview', datetime(2026, 12, 18, 17, 45))[0] and not pc.in_window('preview', datetime(2026, 12, 14, 16, 0))[0], 'never Friday, never before 17:00'


def test_show_with_nothing_to_make_exits_quietly():
    import podcast_build as pb
    calls, orig = [], (hn.published_ids, hn.podcast_script, pb.claim_lock, pb.wait_for_recorder, hn.notify_failed)
    try:
        hn.published_ids = lambda base, **k: set()
        hn.podcast_script = lambda *a, **k: {'ok': False, 'skip': True, 'reason': 'no big release on 2026-12-15'}
        pb.claim_lock = lambda out: calls.append('lock') or True
        pb.wait_for_recorder = lambda out: True
        hn.notify_failed = lambda *a, **k: calls.append('FAILED')
        with tempfile.TemporaryDirectory() as d:
            assert pb.main(['--kind', 'preview', '--force', '--out', d]) == 0
        assert calls == ['lock'], 'a skip is not a failure: no note'
    finally:
        hn.published_ids, hn.podcast_script, pb.claim_lock, pb.wait_for_recorder, hn.notify_failed = orig


def test_timeline_puts_the_sting_first_a_stinger_between_chapters_and_marks_the_chapters():
    plan = pc.timeline([2.0, 3.0, 1.5, 2.5], ['HOST', 'ANALYST', 'ANALYST', 'HOST'], ['Welcome', 'Welcome', 'The story', 'The story'])
    kinds = [it['kind'] for it in plan['items']]
    assert kinds == ['intro', 'line', 'line', 'sting', 'line', 'line']
    l0, l1 = plan['items'][1], plan['items'][2]
    assert l0['start'] == pc.INTRO_S and l0['pad'] == pc.gap_after(0, [2.0, 3.0, 1.5, 2.5], ['HOST', 'ANALYST', 'ANALYST', 'HOST']) < pc.GAP_S, 'a change of voice is picked up quicker'
    assert l1['pad'] == round(pc.gap_after(1, [2.0, 3.0, 1.5, 2.5], ['HOST', 'ANALYST', 'ANALYST', 'HOST']) + pc.CHAPTER_END_S, 3), 'same voice next, plus air before the stinger'
    sting = plan['items'][3]
    assert abs(sting['start'] - (l1['start'] + 3.0 + l1['pad'])) < 1e-6
    ch = plan['chapters']
    assert [c['title'] for c in ch] == ['Welcome', 'The story']
    assert ch[0]['start'] == 0.0 and ch[0]['end'] == ch[1]['start'] == round(sting['start'] + pc.STING_S, 3)
    assert ch[1]['end'] == plan['total'] and plan['total'] > plan['items'][-1]['start'] + 2.5


def test_ffmetadata_chapters_in_milliseconds_and_escaped():
    txt = pc.ffmetadata([{'title': 'The story; = #1', 'start': 0.0, 'end': 12.3456}, {'title': 'Sign-off', 'start': 12.3456, 'end': 20.0}], 'H.E.L.I.X. Daily · Mon 30 Nov')
    assert txt.startswith(';FFMETADATA1\n')
    assert 'START=0\nEND=12346\ntitle=The story\\; \\= \\#1' in txt and 'START=12346\nEND=20000\ntitle=Sign-off' in txt
    assert txt.count('[CHAPTER]') == 2 and 'Not financial advice' in txt


def test_concat_order_and_list():
    plan = pc.timeline([1.0, 1.0], ['HOST', 'ANALYST'], ['A', 'B'])
    order, sil = pc.concat_order(plan, 'C:/w')
    assert order[0] == 'C:/w/intro.wav' and 'C:/w/sting.wav' in order and order.count('C:/w/l_000.wav') == 1
    assert sorted(sil) == sorted({round(it['pad'], 3) for it in plan['items'] if it['pad'] > 0})
    assert pc.silence_name('C:/w', 0.42) == 'C:/w/sil_420.wav'
    assert pc.concat_text(["C:\\a b\\it's.wav"]) == "file 'C:/a b/it'\\''s.wav'\n"


def test_ffmpeg_commands_are_original_sound_ducked_loudnormed_with_chapters():
    ff = 'ffmpeg'
    for cmd in (pc.cmd_intro(ff, 'i.wav'), pc.cmd_sting(ff, 's.wav'), pc.cmd_bed(ff, 'b.wav', 600)):
        ins = [cmd[i + 1] for i, a in enumerate(cmd) if a == '-i']
        assert ins and all(x.startswith(('sine=', 'anoisesrc=')) for x in ins), 'generated tones and noise only: no audio file goes in'
        assert '-f' in cmd and 'lavfi' in cmd
    bed = ' '.join(pc.cmd_bed(ff, 'b.wav', 600))
    assert 'duration=600' in bed and 'afade=t=out:st=597.00' in bed and f'volume={pc.BED_GAIN}' in bed
    mix = ' '.join(pc.cmd_mix(ff, 'speech.wav', 'bed.wav', 'mixed.wav'))
    assert 'sidechaincompress' in mix and '[b][k]sidechaincompress' in mix and 'amix=inputs=2:duration=first' in mix
    assert pc.loud_first() == 'loudnorm=I=-16.0:TP=-1.0:LRA=11.0:print_format=json'
    m = {'input_i': '-20.1', 'input_tp': '-3.2', 'input_lra': '6.0', 'input_thresh': '-30.5', 'target_offset': '0.2'}
    fin = pc.cmd_final(ff, 'mixed.wav', 'ch.txt', 'o.mp3', m)
    j = ' '.join(fin)
    assert 'measured_I=-20.1' in j and 'linear=true' in j and '-map_chapters 1' in j and '-map_metadata 1' in j and 'libmp3lame' in j and '-id3v2_version 3' in j
    assert 'measured_I' not in ' '.join(pc.cmd_final(ff, 'a', 'b', 'c', None)), 'one pass when the first gave nothing'
    assert pc.cmd_line_wav(ff, 'l.mp3', 'l.wav')[-1] == 'l.wav' and '44100' in pc.cmd_line_wav(ff, 'l.mp3', 'l.wav')
    assert pc.cmd_concat(ff, 'list.txt', 's.wav')[-3:] == ['-c', 'copy', 's.wav']


def test_voice_provider_never_switches_mid_episode():
    assert pc.voice_provider(None, 9000) is None
    assert pc.voice_provider({'provider': 'edge'}, 9000) is None
    assert pc.voice_provider({'provider': 'eleven', 'eleven': {'left': 20000}}, 9000) is None
    assert pc.voice_provider({'provider': 'eleven', 'eleven': {'left': 5000}}, 9000) == 'edge', 'not enough budget: the whole episode on the free voice'


class _Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def test_script_call_is_never_retried_and_carries_the_release():
    calls = []

    def down(req, timeout):
        calls.append(req)
        raise urllib.error.URLError('down')
    assert hn.podcast_script('https://h', 'daily', opener=down, sleep=lambda s: None, log=lambda m: None) is None
    assert len(calls) == 1, 'one try: a retried POST could pay for a second model call'

    def ok(req, timeout):
        calls.append(req)
        return _Resp(json.dumps({'ok': True, 'segments': []}).encode())
    hn.podcast_script('https://h', 'flash', {'key': 'k', 'ccy': 'USD', 'ms': 1764855000000, 'name': 'NFP'}, model=False, opener=ok, log=lambda m: None)
    u = calls[-1].full_url
    assert u.startswith('https://h/api/helix/podcast/script?kind=flash') and 'model=0' in u and 'releaseMs=1764855000000' in u and 'releaseCcy=USD' in u
    assert calls[-1].get_method() == 'POST'


def test_voice_call_returns_bytes_and_does_not_retry_a_4xx():
    seen = []

    def ok(req, timeout):
        seen.append(json.loads(req.data))
        return _Resp(b'\xff\xfb' + b'\x00' * 2000)
    buf = hn.podcast_voice('https://h', 'Hello.', 'ANALYST', 'edge', opener=ok, log=lambda m: None)
    assert buf and len(buf) > 1000 and seen[-1] == {'text': 'Hello.', 'speaker': 'ANALYST', 'fallback': False, 'provider': 'edge'}
    n = []

    def refused(req, timeout):
        n.append(1)
        raise urllib.error.HTTPError(req.full_url, 403, 'no', {}, io.BytesIO(b'{}'))
    assert hn.podcast_voice('https://h', 'x', 'HOST', opener=refused, sleep=lambda s: None, log=lambda m: None) is None and n == [1]
    m = []

    def flaky(req, timeout):
        m.append(1)
        raise urllib.error.HTTPError(req.full_url, 502, 'no', {}, io.BytesIO(b'{}'))
    assert hn.podcast_voice('https://h', 'x', 'HOST', opener=flaky, sleep=lambda s: None, log=lambda m: None) is None and len(m) == 8   # rides out a ~2.5 min server restart (a deploy)
    waits = []
    hn.podcast_voice('https://h', 'x', 'HOST', opener=flaky, sleep=waits.append, log=lambda m: None)
    assert waits == [2, 4, 8, 16, 32, 45, 45]
    asked = []
    hn.podcast_voice('https://h', 'x', 'HOST', opener=lambda req, t: (asked.append(json.loads(req.data)['fallback']), flaky(req, t)), sleep=lambda s: None, log=lambda m: None)
    assert asked == [False] * 7 + [True], 'the fallback voice only on the last attempt'


def test_flash_hook_arguments():
    a = sc.flash_args({'key': '2026-12-04|USD|13:30', 'ccy': 'USD', 'ms': 1764855000000, 'name': 'Non-Farm Employment Change'})
    assert a[:2] == ['--kind', 'flash'] and a[a.index('--release-ms') + 1] == '1764855000000' and a[a.index('--release-ccy') + 1] == 'USD'


def test_wait_for_recorder_queues_and_gives_up():
    import podcast_build as pb
    seq = iter([4242, 4242, 0])
    assert pb.wait_for_recorder(Path(tempfile.gettempdir()), alive=lambda: next(seq), sleep=lambda s: None) is True
    assert pb.wait_for_recorder(Path(tempfile.gettempdir()), limit_s=-1, alive=lambda: 4242, sleep=lambda s: None) is False


def _ffmpeg():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def test_smoke_assembles_a_tiny_episode_with_chapters():
    """The ONE real ffmpeg run: two one-second tones as 'lines', the whole assembly, and the chapters read back from the MP3."""
    ff = _ffmpeg()
    if not ff:
        return
    import podcast_build as pb
    with tempfile.TemporaryDirectory() as d:
        w = Path(d)
        clips = []
        for i, f in enumerate((300, 500)):
            p = w / f'src_{i}.mp3'
            subprocess.run([ff, '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', f'sine=frequency={f}:duration=1', '-c:a', 'libmp3lame', str(p)], check=True)
            clips.append(p)
        segs = [{'speaker': 'HOST', 'text': 'a', 'chapter': 'Welcome'}, {'speaker': 'ANALYST', 'text': 'b', 'chapter': 'The story'}]
        res = pb.assemble(ff, clips, segs, w, w / 'ep.mp3', 'Smoke')
        assert (w / 'ep.mp3').stat().st_size > 5000
        assert [c['title'] for c in res['chapters']] == ['Welcome', 'The story'] and res['seconds'] > pc.INTRO_S + 2
        with wave.open(str(w / 'speech.wav'), 'rb') as sp:
            assert sp.getframerate() == pc.SR and sp.getnchannels() == 1
        probe = subprocess.run([ff, '-hide_banner', '-i', str(w / 'ep.mp3')], capture_output=True, text=True).stderr
        assert 'Chapter #0:1' in probe and 'The story' in probe


def test_gaps_follow_the_conversation():
    sp = ['HOST', 'ANALYST', 'HOST', 'ANALYST', 'ANALYST', 'HOST']
    d = [3.0, 0.8, 4.0, 20.0, 5.0, 3.0]
    assert pc.gap_after(0, d, sp) == pc.QUICK_S and pc.gap_after(1, d, sp) == pc.QUICK_S, 'a short reaction is picked up at once, both sides'
    assert pc.gap_after(3, d, sp) >= pc.GAP_S, 'same voice carries on: the usual gap or a touch more'
    assert pc.gap_after(4, d, sp) < pc.GAP_S, 'an ordinary handover is quick'
    assert pc.gap_after(2, [3.0, 0.8, 4.0, 20.0, 5.0, 3.0], ['HOST', 'ANALYST', 'HOST', 'ANALYST', 'HOST', 'HOST']) < pc.GAP_S
    assert pc.gap_after(0, [20.0, 3.0], ['ANALYST', 'HOST']) == pc.BREATH_S, 'a breath after a long explanation'
    assert pc.gap_after(5, d, sp) == pc.GAP_S, 'the last line'
    assert [pc.gap_after(i, d, sp) for i in range(6)] == [pc.gap_after(i, d, sp) for i in range(6)], 'fixed, not random'
    gaps = {pc.gap_after(i, [3.0] * 12, ['HOST', 'ANALYST'] * 6) for i in range(11)}
    assert len(gaps) > 2 and all(0.1 < g < 0.25 for g in gaps), 'ordinary handovers vary a little'


def test_sunday_catch_up_skips_when_the_episode_is_already_on_the_feed():
    """Two Sunday starts (18:50, 21:30): the second stops before any lock, script or voice when this week's episode is already published."""
    import podcast_build as pb
    calls, orig = [], (hn.published_ids, hn.podcast_script, pb.claim_lock, pb.pc.in_window)
    try:
        pb.pc.in_window = lambda kind, now: (True, None)
        pb.claim_lock = lambda out: calls.append('lock') or False
        hn.podcast_script = lambda *a, **k: calls.append('script')
        ep = pc.episode_id(datetime.now().date(), 'weekly')
        hn.published_ids = lambda base, **k: {ep}
        assert pb.main(['--kind', 'weekly']) == 0 and calls == [], 'published: nothing built'
        hn.published_ids = lambda base, **k: {'2026-11-29-podcast-weekly'}
        assert pb.main(['--kind', 'weekly']) == 0 and calls == ['lock'], 'not published yet: it goes on to build (here it stops at the lock)'
        calls.clear()
        hn.published_ids = lambda base, **k: None
        assert pb.main(['--kind', 'weekly']) == 0 and calls == ['lock'], 'the list could not be read: build anyway'
    finally:
        hn.published_ids, hn.podcast_script, pb.claim_lock, pb.pc.in_window = orig


def test_published_ids_reads_the_public_list():
    class R:
        def __init__(self, b): self.b = b
        def read(self): return self.b
        def __enter__(self): return self
        def __exit__(self, *a): return False
    body = json.dumps({'ok': True, 'episodes': [{'id': 'a'}, {'id': 'b'}, {'x': 1}]}).encode()
    assert hn.published_ids('https://x', opener=lambda req, t: R(body), sleep=lambda s: None, log=lambda m: None) == {'a', 'b'}
    assert hn.published_ids('https://x', opener=lambda req, t: R(b'{"ok":false}'), sleep=lambda s: None, log=lambda m: None) is None


def test_private_diary_catch_up_skips_on_the_local_marker():
    """The diary is never on the public list, so its 22:00 start stops on the marker left by the 19:30 upload (2026-12-16)."""
    import tempfile
    import podcast_build as pb
    calls, orig = [], (hn.published_ids, pb.claim_lock, pb.pc.in_window, pb.OUT)
    try:
        with tempfile.TemporaryDirectory() as d:
            pb.OUT = Path(d)
            pb.pc.in_window = lambda kind, now: (True, None)
            pb.claim_lock = lambda out: calls.append('lock') or False
            hn.published_ids = lambda base, **k: set()
            assert pb.main(['--kind', 'diary']) == 0 and calls == ['lock'], 'no marker: it goes on to build'
            (Path(d) / 'podcast' / pc.episode_id(datetime.now().date(), 'diary') / 'published.json').write_text('{}', encoding='utf-8')
            calls.clear()
            assert pb.main(['--kind', 'diary']) == 0 and calls == [], 'already uploaded: nothing built'
    finally:
        hn.published_ids, pb.claim_lock, pb.pc.in_window, pb.OUT = orig


def test_soften_cuts_fades_every_edge_of_digital_silence():
    # owner 2026-12-20: VibeVoice drops to exact silence and comes back at full level (a click); each edge gets an 8 ms fade
    from array import array
    import podcast_core as pcore
    sr = 44100
    tone = [8000 if (k // 20) % 2 else -8000 for k in range(sr // 10)]          # 100 ms of loud sound
    x = array('h', tone + [0] * (sr // 50) + tone)                               # 20 ms of digital silence between
    edges = pcore.soften_cuts(x, sr)
    assert edges == 2
    cut = len(tone) + sr // 50
    assert x[cut] == 0 and abs(x[cut + 30]) < 8000 * 0.1 and abs(x[cut + 400]) == 8000          # fades in from silence
    assert abs(x[len(tone) - 1]) < 100 and abs(x[len(tone) - 400]) == 8000                      # fades out into it
    assert x[0] == 0 and abs(x[-1]) < 100                                                       # the take's own start and end
    y = array('h', tone + [0] * 100 + tone)                                      # a gap shorter than 10 ms is speech, left alone
    assert pcore.soften_cuts(y, sr) == 0

