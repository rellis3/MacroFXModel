"""Render the narration for Theory Lab classes (theory-lab/class/<slug>.json) with the free local Kokoro voice.

Output per class:
  theory-lab/class/audio/<slug>.m4a      AAC mono 48 kbps (also the podcast episode)
  theory-lab/class/<slug>.timing.json    per step its start / end, per sentence start / end / subtitle text,
                                         and the hash of the narration text (assets/class.js plays the file only
                                         when the hash matches the script, otherwise it falls back to the browser voice)
and theory-lab/class/index.json (the class list on class.html).

Each step's "say" is the subtitle; an optional "speak" is what the voice reads (numbers and symbols spelled out). Both
are split into sentences the same way and must have the same number of sentences.

Setup (once):  pip install kokoro-onnx soundfile imageio-ffmpeg
  curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx
  curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
Run:   python education/tools/build_class.py --models DIR [slug ...]     (no slug = every class; unchanged ones are skipped)
"""
import argparse, glob, json, os, re, subprocess, sys, tempfile

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CDIR = os.path.join(ROOT, 'theory-lab', 'class')
VOICE, SPEED, SR = 'bm_daniel', 0.96, 24000   # owner 2026-11-28: Daniel, not George (classes made before keep George)
LEAD, TAIL, GAP_SENT, GAP_STEP, GAP_SCENE = 2.6, 2.4, 0.28, 0.75, 1.3
SENT = re.compile(r'.+?(?:[.!?]+["”’)]*(?=\s|$)|$)', re.S)   # a full stop inside a number (0.07) is not a sentence end


def fnv1a(text):
    """32-bit FNV-1a over UTF-16 code units, matching fnv() in theory-lab/assets/class.js."""
    h = 0x811c9dc5
    for unit in np.frombuffer(text.encode('utf-16-le'), dtype='<u2'):
        h ^= int(unit); h = (h * 0x01000193) & 0xFFFFFFFF
    return '%08x' % h


def ask_key(t):
    a = t.get('ask')
    return f"\n?{a['q']}|{a.get('wait', 6):g}" if a else ''


def say_text(c):
    return '\n\n'.join('\n'.join((t.get('speak') or t['say']) + ask_key(t) for t in s['steps']) for s in c['scenes'])


def sentences(text):
    return [p.strip() for p in SENT.findall(text) if p.strip()]


def ffmpeg():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def build(slug, kokoro, force=False):
    c = json.load(open(os.path.join(CDIR, slug + '.json'), encoding='utf-8'))
    h = fnv1a(say_text(c))
    tpath = os.path.join(CDIR, slug + '.timing.json')
    apath = os.path.join(CDIR, 'audio', slug + '.m4a')
    if not force and os.path.exists(tpath) and os.path.exists(apath) and json.load(open(tpath, encoding='utf-8')).get('hash') == h:
        print(f'{slug}: unchanged, skipped'); return
    chunks, t, steps = [np.zeros(int(LEAD * SR), np.float32)], LEAD, []
    for si, sc in enumerate(c['scenes']):
        if si:
            chunks.append(np.zeros(int(GAP_SCENE * SR), np.float32)); t += GAP_SCENE
        for k, st in enumerate(sc['steps']):
            if k:
                chunks.append(np.zeros(int(GAP_STEP * SR), np.float32)); t += GAP_STEP
            subs, spk = sentences(st['say']), sentences(st.get('speak') or st['say'])
            if len(subs) != len(spk):
                raise SystemExit(f'{slug} scene {si + 1} step {k + 1}: "say" has {len(subs)} sentences, "speak" {len(spk)}')
            row = {'start': round(t, 3), 'sents': []}
            for j, (sub, sp) in enumerate(zip(subs, spk)):
                if j:
                    chunks.append(np.zeros(int(GAP_SENT * SR), np.float32)); t += GAP_SENT
                a, sr = kokoro.create(sp, voice=VOICE, speed=SPEED, lang='en-gb')
                assert sr == SR
                a = np.asarray(a, np.float32)
                row['sents'].append([round(t, 3), round(t + len(a) / SR, 3), sub])
                chunks.append(a); t += len(a) / SR
            row['end'] = round(t, 3)
            if st.get('ask'):                       # pause-and-predict: silence that the video counts down over
                w = float(st['ask'].get('wait', 6))
                row['ask'] = {'q': st['ask']['q'], 'at': round(t, 3), 'wait': w}
                chunks.append(np.zeros(int(w * SR), np.float32)); t += w
            steps.append(row)
        print(f'{slug}: scene {si + 1}/{len(c["scenes"])} rendered ({t:.0f} s)', flush=True)
    chunks.append(np.zeros(int(TAIL * SR), np.float32)); t += TAIL
    audio = np.concatenate(chunks)
    peak = float(np.max(np.abs(audio)))
    if peak > 0:
        audio = audio * (0.89 / peak)
    import soundfile as sf
    os.makedirs(os.path.dirname(apath), exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, 'a.wav'); sf.write(wav, audio, SR)
        subprocess.run([ffmpeg(), '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-c:a', 'aac', '-b:a', '48k',
                        '-metadata', f'title={c["title"]}', '-metadata', 'artist=Theory Lab', apath], check=True)
    json.dump({'slug': slug, 'hash': h, 'voice': VOICE, 'speed': SPEED, 'duration': round(t, 3), 'steps': steps},
              open(tpath, 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
    print(f'{slug}: {t / 60:.1f} min -> {os.path.relpath(apath, ROOT)} ({os.path.getsize(apath) / 1e6:.1f} MB)')


def index():
    rows = []
    for p in sorted(glob.glob(os.path.join(CDIR, '*.json'))):
        if p.endswith('.timing.json') or p.endswith('index.json'):
            continue
        c = json.load(open(p, encoding='utf-8'))
        rows.append({'slug': c['slug'], 'title': c['title'], 'minutes': c.get('minutes'), 'blurb': c.get('blurb', ''), 'lesson': c['lesson']})
    json.dump({'classes': rows}, open(os.path.join(CDIR, 'index.json'), 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', required=True, help='folder holding kokoro-v1.0.int8.onnx and voices-v1.0.bin')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('slugs', nargs='*')
    a = ap.parse_args()
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(a.models, 'kokoro-v1.0.int8.onnx'), os.path.join(a.models, 'voices-v1.0.bin'))
    slugs = a.slugs or [os.path.basename(p)[:-5] for p in glob.glob(os.path.join(CDIR, '*.json'))
                        if not p.endswith('.timing.json') and not p.endswith('index.json')]
    for s in slugs:
        build(s, k, a.force)
    index()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
