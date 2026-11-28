"""Record a Theory Lab class (theory-lab/class.html?l=<slug>&video=1) to an MP4 with its narration underneath.

Needs the narration first (education/tools/build_class.py), playwright with Chromium, and imageio-ffmpeg.
Serves theory-lab/ on a local port, plays the class on the page's own clock in a headless 1280x720 browser while
Playwright records it, then trims the recording to the moment the class started and lays the .m4a under it.
The MP4 is written OUTSIDE the repo (default ~/Videos/TheoryLab) because videos are large.

Run:   python education/tools/render_class.py <slug> [--out DIR]
"""
import argparse, functools, http.server, json, os, shutil, socketserver, subprocess, sys, tempfile, threading, time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TL = os.path.join(ROOT, 'theory-lab')


def ffmpeg():
    if os.environ.get('FFMPEG'):
        return os.environ['FFMPEG']
    if shutil.which('ffmpeg'):
        return shutil.which('ffmpeg')
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=TL)
    h.log_message = lambda *a, **k: None
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('slug')
    ap.add_argument('--out', default=os.path.join(os.path.expanduser('~'), 'Videos', 'TheoryLab'))
    a = ap.parse_args()
    tm = json.load(open(os.path.join(TL, 'class', a.slug + '.timing.json'), encoding='utf-8'))
    audio = os.path.join(TL, 'class', 'audio', a.slug + '.m4a')
    os.makedirs(a.out, exist_ok=True)
    srv = serve(); port = srv.server_address[1]
    from playwright.sync_api import sync_playwright
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = br.new_context(viewport={'width': 1280, 'height': 720}, record_video_dir=td, record_video_size={'width': 1280, 'height': 720},
                             reduced_motion='no-preference')
        page = ctx.new_page(); t_page = time.monotonic()
        page.goto(f'http://127.0.0.1:{port}/class.html?l={a.slug}&video=1')
        page.wait_for_function('window.__classReady === true', timeout=60000)
        page.wait_for_timeout(2500)            # fonts in, first frame steady
        page.evaluate('document.fonts.ready')
        dur = page.evaluate('window.__classGo()'); t_go = time.monotonic()
        print(f'{a.slug}: recording {dur / 60:.1f} min ...', flush=True)
        page.wait_for_timeout(int(dur * 1000) + 800)
        vpath = page.video.path()
        ctx.close(); br.close()
        offset = max(0.0, t_go - t_page - 0.05)
        out = os.path.join(a.out, a.slug + '.mp4')
        subprocess.run([ffmpeg(), '-y', '-loglevel', 'error', '-ss', f'{offset:.3f}', '-i', vpath, '-i', audio,
                        '-map', '0:v', '-map', '1:a', '-t', f'{dur:.3f}', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24',
                        '-pix_fmt', 'yuv420p', '-r', '25', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out], check=True)
    srv.shutdown()
    print(f'{a.slug}: {out} ({os.path.getsize(out) / 1e6:.1f} MB)')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
