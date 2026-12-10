"""Send a programme that is NOT published to the owner's own Telegram chat, to look at first (owner 2026-12-10: "send me the video when it's done via telegram").
    python send_preview.py DIR [--caption TEXT]
DIR is a recording folder (the .mp4 and meta.json record_broadcast.py leaves). Over the cap, a 720p copy is made first (preview.mp4 in DIR); the original is never touched.
The server sends it (POST /api/helix/preview-video, owner token from push_secret.txt): one try, and the reason is printed when Telegram refuses."""
import argparse
import json
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlencode

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import helix_notify  # noqa: E402

CAP = 45 * 1024 * 1024          # under the server's 49 MB and Telegram's 50 MB
BASE = 'https://macrofxmodel-production.up.railway.app'


def ffmpeg_exe() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def small_copy(src: Path) -> Path:
    """A 720p H.264 copy that fits the cap (one pass at CRF 28; a second at CRF 33 if it is still too big)."""
    dst = src.with_name('preview.mp4')
    for crf in (28, 33):
        subprocess.run([ffmpeg_exe(), '-y', '-v', 'error', '-i', str(src), '-vf', 'scale=-2:720', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', str(crf),
                        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', str(dst)], check=True, timeout=1800)
        if dst.stat().st_size <= CAP:
            return dst
    raise RuntimeError(f'even the small copy is {dst.stat().st_size // 1048576} MB')


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('dir')
    ap.add_argument('--caption', default=None)
    ap.add_argument('--base', default=BASE)
    a = ap.parse_args(argv)
    d = Path(a.dir)
    mp4 = next((p for p in sorted(d.glob('*.mp4')) if p.name != 'preview.mp4'), None)
    if not mp4:
        print(f'no .mp4 in {d}')
        return 2
    meta = {}
    try:
        meta = json.loads((d / 'meta.json').read_text(encoding='utf-8'))
    except Exception:
        pass
    send = mp4 if mp4.stat().st_size <= CAP else small_copy(mp4)
    cap = a.caption or f"PREVIEW, not published: {meta.get('title') or mp4.stem} ({round(float(meta.get('seconds') or 0) / 60, 1)} min)"
    q = urlencode({'caption': cap, 'name': send.name if send.name != 'preview.mp4' else mp4.name})
    j = helix_notify.call(a.base, f'/api/helix/preview-video?{q}', data=send.read_bytes(), ctype='video/mp4', timeout=300, retries=1, log=print)
    print(f"sent {send.name} ({send.stat().st_size // 1048576} MB)" if j and j.get('ok') else f"not sent: {(j or {}).get('error', 'no answer')}")
    return 0 if j and j.get('ok') else 1


if __name__ == '__main__':
    sys.exit(main())
