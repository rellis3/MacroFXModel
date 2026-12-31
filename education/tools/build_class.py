"""Render the narration for Theory Lab classes (theory-lab/class/<slug>.json) with the free local Kokoro voice.

Output per class:
  theory-lab/class/audio/<slug>.m4a      AAC mono 48 kbps (also the podcast episode). NOT in git: upload it to R2 with
                                         scripts/upload_class_audio_r2.py (writes audio/manifest.json; server streams it)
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
    voice = c.get('voice', VOICE)              # a class can pin its narrator (the 2026-11-28 pilots keep George)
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
                a, sr = kokoro.create(sp, voice=voice, speed=SPEED, lang='en-gb')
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
    json.dump({'slug': slug, 'hash': h, 'voice': voice, 'speed': SPEED, 'duration': round(t, 3), 'steps': steps},
              open(tpath, 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
    print(f'{slug}: {t / 60:.1f} min -> {os.path.relpath(apath, ROOT)} ({os.path.getsize(apath) / 1e6:.1f} MB)')


def index():
    rows = []
    for p in sorted(glob.glob(os.path.join(CDIR, '*.json'))):
        if p.endswith('.timing.json') or p.endswith('index.json'):
            continue
        c = json.load(open(p, encoding='utf-8'))
        tp = p[:-5] + '.timing.json'          # the real length once narrated; the script's own estimate before that
        mins = round(json.load(open(tp, encoding='utf-8'))['duration'] / 60) if os.path.exists(tp) else c.get('minutes')
        rows.append({'slug': c['slug'], 'title': c['title'], 'minutes': max(1, mins) if mins else mins, 'blurb': c.get('blurb', ''), 'lesson': c['lesson']})
    json.dump({'classes': rows}, open(os.path.join(CDIR, 'index.json'), 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
    sync_links(rows)
    sync_cog_links(rows)


# Each lesson with a class carries a "Watch the class" callout right after its Visual Guide callout, between
# CLASS markers so server.js (HIDE_CLASS_EDUCATION) can strip it for readers who can't see classes. A lesson whose
# class was deleted loses the callout. Classes with no audio rendered yet still get it (the page falls back to the
# browser's voice).
CLASS_BLOCK = re.compile(r'[ \t]*<!-- CLASS:START -->.*?<!-- CLASS:END -->\r?\n?', re.S)
MICRO_CALLOUT = re.compile(r'<div class="tl-callout">\s*<strong>Prefer pictures to prose\?</strong>.*?</div>\r?\n?', re.S)


def callout(c, nl, up='../', name='Class'):
    mins = f', about {c["minutes"]} minutes' if c.get('minutes') else ''
    return (f'  <!-- CLASS:START -->{nl}  <div class="tl-callout tl-class-callout">{nl}'
            f'    <strong>Rather be talked through it?</strong> Watch {"the " if name == "Class" else ""}<a href="{up}class.html?l={c["slug"]}">{name}</a>: '
            f'a teacher explains this lesson while the whiteboard draws it{mins}.{nl}  </div>{nl}  <!-- CLASS:END -->{nl}')


def sync_links(rows):
    have = {r['slug']: r for r in rows}
    for p in glob.glob(os.path.join(ROOT, 'theory-lab', 'lessons', '*.html')):
        slug = os.path.basename(p)[:-5]
        if slug.endswith('-micro'):
            continue
        raw = open(p, encoding='utf-8', newline='').read()
        nl = '\r\n' if '\r\n' in raw else '\n'
        s = CLASS_BLOCK.sub('', raw)
        if slug in have:
            m = MICRO_CALLOUT.search(s)
            if not m:
                print(f'{slug}: no Visual Guide callout to sit beside; class link not added'); continue
            s = s[:m.end()] + callout(have[slug], nl) + s[m.end():]
        if s != raw:
            open(p, 'w', encoding='utf-8', newline='').write(s)
            print(f'{slug}: class link {"added/updated" if slug in have else "removed"}')


# COG hub classes (slug cog-*, owner only: js/learnClasses.js) teach a page in cog/lessons/, which may have more than one class and no Visual Guide.
# Their links go after the Visual Guide callout, or before the page's first <h2> when it has none.
def sync_cog_links(rows):
    by = {}
    for r in rows:
        if r['slug'].startswith('cog-'):
            by.setdefault(os.path.basename(r['lesson']), []).append(r)
    for p in glob.glob(os.path.join(ROOT, 'cog', 'lessons', '*.html')):
        raw = open(p, encoding='utf-8', newline='').read()
        nl = '\r\n' if '\r\n' in raw else '\n'
        s = CLASS_BLOCK.sub('', raw)
        for r in reversed(by.get(os.path.basename(p), [])):
            m = MICRO_CALLOUT.search(s)
            at = m.end() if m else s.rindex('\n', 0, s.index('<h2')) + 1
            s = s[:at] + callout(r, nl, '../../theory-lab/', f'the {r["title"]} Class') + s[at:]
        if s != raw:
            open(p, 'w', encoding='utf-8', newline='').write(s)
            print(f'cog/{os.path.basename(p)}: class links synced')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', help='folder holding kokoro-v1.0.int8.onnx and voices-v1.0.bin')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--links-only', action='store_true', help='only rebuild class/index.json and the lessons\' class links')
    ap.add_argument('slugs', nargs='*')
    a = ap.parse_args()
    if a.links_only:
        index(); return
    if not a.models:
        ap.error('--models is required to render narration')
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
