"""Back up the bought Databento ES option trades to our private R2 bucket (owner 2026-12-30: "back up the files"). Licensed data: never served by a site route.
Never overwrites a different file; every upload is read back by size and MD5.   python oi_recon/databento_es_options_backup.py [--check]"""
import base64, hashlib, os, sys
from pathlib import Path
import boto3
from botocore.exceptions import ClientError
if not (os.environ.get('R2_ACCESS_KEY') and os.environ.get('R2_SECRET_KEY')): sys.exit('R2_ACCESS_KEY / R2_SECRET_KEY not set')
BASE = Path(os.environ['LOCALAPPDATA']) / 'MacroFXModel' / 'es_options'; PREFIX = 'vendor_private/databento_es_options/'; BUCKET = os.environ.get('R2_BUCKET') or 'r2-storage'
s3 = boto3.client('s3', endpoint_url=os.environ.get('R2_ENDPOINT') or 'https://3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com', aws_access_key_id=os.environ['R2_ACCESS_KEY'], aws_secret_access_key=os.environ['R2_SECRET_KEY'], region_name='auto')
def head(k):
    try: return s3.head_object(Bucket=BUCKET, Key=k)
    except ClientError as e:
        if e.response['ResponseMetadata']['HTTPStatusCode'] == 404: return None
        raise
ok = new = 0; bad = []; total = 0
for f in sorted((BASE / 'raw').glob('*.zst')) + [BASE / 'MANIFEST.json']:
    b = f.read_bytes(); md5 = hashlib.md5(b); k = PREFIX + f.name; h = head(k)
    if h is None and '--check' not in sys.argv:
        s3.put_object(Bucket=BUCKET, Key=k, Body=b, ContentMD5=base64.b64encode(md5.digest()).decode()); new += 1; h = head(k)
    if h and h['ContentLength'] == len(b) and h['ETag'].strip('"') == md5.hexdigest(): ok += 1; total += len(b)
    else: bad.append(f.name)
print(f'{ok} files match in the bucket ({total / 1e6:.0f} MB), {new} uploaded now; missing or different (left alone): {bad or "none"}'); sys.exit(1 if bad else 0)
