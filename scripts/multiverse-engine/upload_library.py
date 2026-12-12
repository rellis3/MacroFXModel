"""Publish the live library exports to R2 under multiverse/lib15/ only (the server reads them; js/multiverseRoutes.js).

    railway run python scripts/multiverse-engine/upload_library.py --dry-run
    railway run python scripts/multiverse-engine/upload_library.py

Uploads analysis/output/multiverse-engine/live/<INST>.json (never the *_dev.json files: dev libraries are for plumbing
checks and must not reach the live desk) and multiverse/lib15/index.json last (instrument, sessions, first/last date,
bytes, sha256). SAFETY: every key is asserted to start with multiverse/; nothing else in the bucket is touched.
Env (names only): R2_ACCESS_KEY, R2_SECRET_KEY, optional R2_BUCKET (default r2-storage) and R2_ENDPOINT, as js/r2Store.js.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

DEFAULT_ENDPOINT = "https://3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com"
PREFIX = "multiverse/lib15/"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    files = sorted(p for p in (C.OUT / "live").glob("*.json") if not p.stem.endswith("_dev"))
    if not files:
        raise SystemExit("no live exports: run build_library.py first (dev exports are never uploaded)")
    kp = ""                                   # js/r2Store.js uses bare keys
    index = dict(built=datetime.now(timezone.utc).isoformat(timespec="seconds"), insts={})
    plan = []
    for p in files:
        j = json.loads(p.read_text())
        assert not j.get("dev"), f"{p.name} is a dev library"
        b = p.read_bytes()
        index["insts"][j["inst"]] = dict(n=j["n"], first=j["dates"][0], last=j["dates"][-1], bytes=len(b),
                                         sha256=hashlib.sha256(b).hexdigest(), source=j["source"])
        plan.append((kp + PREFIX + f"{j['inst']}.json", b))
    plan.append((kp + PREFIX + "index.json", json.dumps(index, indent=1).encode()))
    for key, b in plan:
        assert key[len(kp):].startswith("multiverse/"), key
        print(f"{'(dry) ' if a.dry_run else ''}put {key} {len(b):,} bytes")
    if a.dry_run:
        return
    import boto3
    s3 = boto3.client("s3", endpoint_url=os.environ.get("R2_ENDPOINT", DEFAULT_ENDPOINT),
                      aws_access_key_id=os.environ["R2_ACCESS_KEY"], aws_secret_access_key=os.environ["R2_SECRET_KEY"],
                      region_name="auto")
    for key, b in plan:
        s3.put_object(Bucket=os.environ.get("R2_BUCKET", "r2-storage"), Key=key, Body=b, ContentType="application/json")
    print(f"uploaded {len(plan)} objects")


if __name__ == "__main__":
    main()
