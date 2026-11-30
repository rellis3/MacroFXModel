#!/usr/bin/env python3
"""Upload Theory Lab Class narration (theory-lab/class/audio/<slug>.m4a) to R2 and record it in the manifest.

The class audio is NOT in git or the Docker image (it was ~750 MB and growing, and broke a Railway image push on
2026-11-30). server.js serves /theory-lab/class/audio/<slug>.m4a from the local file when there is one (local dev),
otherwise streams it from R2 key theory-lab/class/audio/<slug>.m4a, behind the same class gate.

For each file: skip if R2 already holds the same bytes (HEAD: size + ETag == MD5), else PUT, then HEAD again and check
size and ETag. The first failure stops the run (R2 is a paid API: no retry loops). Then
theory-lab/class/audio/manifest.json (committed; js/theoryLabClassGate.test.mjs reads it) gets slug -> bytes, sha256,
md5 and the timing hash of theory-lab/class/<slug>.timing.json, so the test can check every published class has audio
in R2 that matches its timing.

Needs R2_ACCESS_KEY / R2_SECRET_KEY (laptop: run under `railway run` from the linked checkout).
  python scripts/upload_class_audio_r2.py [--root DIR] [--no-manifest] [slug ...]     (no slug = every local .m4a)
"""
import argparse, base64, hashlib, json, os, sys
from concurrent.futures import ThreadPoolExecutor

import boto3
from botocore.config import Config

R2_ENDPOINT = os.environ.get('R2_ENDPOINT') or 'https://3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com'
BUCKET = os.environ.get('R2_BUCKET') or 'r2-storage'
PREFIX = 'theory-lab/class/audio/'


def digests(path):
    sha, md5, n = hashlib.sha256(), hashlib.md5(), 0
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            sha.update(chunk); md5.update(chunk); n += len(chunk)
    return n, sha.hexdigest(), md5.hexdigest()


def head(s3, key):
    try:
        return s3.head_object(Bucket=BUCKET, Key=key)
    except s3.exceptions.ClientError as e:
        if e.response.get('Error', {}).get('Code') in ('404', 'NoSuchKey', 'NotFound'):
            return None
        raise


def upload_one(s3, adir, slug):
    path = os.path.join(adir, slug + '.m4a')
    n, sha, md5 = digests(path)
    key = PREFIX + slug + '.m4a'
    h = head(s3, key)
    if h and h['ContentLength'] == n and h['ETag'].strip('"') == md5:
        return slug, n, sha, md5, 'same'
    with open(path, 'rb') as f:
        s3.put_object(Bucket=BUCKET, Key=key, Body=f, ContentType='audio/mp4', ContentMD5=base64.b64encode(bytes.fromhex(md5)).decode(),
                      Metadata={'sha256': sha})
    h = head(s3, key)
    if not h or h['ContentLength'] != n or h['ETag'].strip('"') != md5:
        raise RuntimeError(f'{slug}: verify failed after upload (R2 says {h and h["ContentLength"]} bytes, ETag {h and h["ETag"]})')
    return slug, n, sha, md5, 'uploaded'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('slugs', nargs='*')
    ap.add_argument('--root', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    ap.add_argument('--no-manifest', action='store_true')
    ap.add_argument('--workers', type=int, default=4)
    a = ap.parse_args()
    if not (os.environ.get('R2_ACCESS_KEY') and os.environ.get('R2_SECRET_KEY')):
        sys.exit('R2_ACCESS_KEY / R2_SECRET_KEY not set (run under `railway run`)')
    cdir = os.path.join(a.root, 'theory-lab', 'class')
    adir = os.path.join(cdir, 'audio')
    slugs = a.slugs or sorted(f[:-4] for f in os.listdir(adir) if f.endswith('.m4a'))
    for s in slugs:
        if not os.path.isfile(os.path.join(adir, s + '.m4a')):
            sys.exit(f'{s}: no {s}.m4a in {adir}')
    s3 = boto3.client('s3', endpoint_url=R2_ENDPOINT, region_name='auto',
                      aws_access_key_id=os.environ['R2_ACCESS_KEY'], aws_secret_access_key=os.environ['R2_SECRET_KEY'],
                      config=Config(retries={'max_attempts': 2, 'mode': 'standard'}, connect_timeout=15, read_timeout=120))
    done, failed = [], None
    with ThreadPoolExecutor(max_workers=max(1, a.workers)) as ex:
        futs = [ex.submit(upload_one, s3, adir, s) for s in slugs]
        for f in futs:
            try:
                r = f.result()
                done.append(r)
                print(f'  {r[4]:8s} {r[0]}  {r[1] / 1e6:.1f} MB', flush=True)
            except Exception as e:                       # stop on the first failure: cancel what has not started
                failed = e
                for g in futs: g.cancel()
                break
    if done and not a.no_manifest:
        mp = os.path.join(adir, 'manifest.json')
        m = json.load(open(mp, encoding='utf-8')) if os.path.exists(mp) else {}
        m.setdefault('_note', 'Class narration lives in R2 (key theory-lab/class/audio/<slug>.m4a), not git. '
                              'Written by scripts/upload_class_audio_r2.py; timing = hash in <slug>.timing.json the audio was rendered with.')
        cls = m.setdefault('classes', {})
        for slug, n, sha, md5, _ in done:
            tp = os.path.join(cdir, slug + '.timing.json')
            timing = json.load(open(tp, encoding='utf-8')).get('hash') if os.path.exists(tp) else None
            cls[slug] = {'bytes': n, 'sha256': sha, 'md5': md5, 'timing': timing}
        m['classes'] = dict(sorted(cls.items()))
        with open(mp, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(m, f, indent=1, ensure_ascii=False); f.write('\n')
    tot = sum(r[1] for r in done)
    print(f'{len(done)}/{len(slugs)} in R2 ({sum(r[4] == "uploaded" for r in done)} uploaded), {tot / 1e6:.1f} MB')
    if failed:
        sys.exit(f'STOPPED on failure (not retried): {failed}')


if __name__ == '__main__':
    main()
