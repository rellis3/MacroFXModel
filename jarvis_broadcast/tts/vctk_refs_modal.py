# vctk_refs_modal.py: build British reference voices for VibeVoice from the VCTK corpus (University of Edinburgh CSTR,
# CC BY 4.0: speakers recorded with consent for speech-synthesis research). Runs on Modal (CPU), keeps the refs in the
# vibevoice-weights volume under /weights/refs/vctk/<speaker>.wav and returns a table of the English-accent speakers.
#   modal run vctk_refs_modal.py
import modal

app = modal.App("helix-vctk-refs")
vol = modal.Volume.from_name("vibevoice-weights", create_if_missing=True)
image = modal.Image.debian_slim(python_version="3.11").pip_install("pyarrow", "soundfile", "numpy", "scipy", "huggingface_hub[hf_transfer]").env({"HF_HUB_ENABLE_HF_TRANSFER": "1"})


@app.function(image=image, volumes={"/weights": vol}, timeout=3600, cpu=4, memory=8192)
def build(target_s: float = 24.0) -> list:
    import io, os, json, numpy as np, soundfile as sf, pyarrow.parquet as pq
    from scipy.signal import resample_poly
    from huggingface_hub import HfApi, hf_hub_download
    files = sorted(f for f in HfApi().list_repo_files("sanchit-gandhi/vctk", repo_type="dataset") if f.endswith(".parquet"))
    os.makedirs("/weights/refs/vctk", exist_ok=True)
    got, meta = {}, {}
    for f in files:
        p = hf_hub_download("sanchit-gandhi/vctk", f, repo_type="dataset", local_dir="/tmp/vctk")
        pf = pq.ParquetFile(p)
        for rg in range(pf.num_row_groups):
            t = pf.read_row_group(rg).to_pylist()
            for r in t:
                if (r.get("accent") or "").strip() != "English": continue
                sp = r["speaker_id"]
                meta.setdefault(sp, {k: r.get(k) for k in ("speaker_id", "gender", "age", "region", "comment")})
                if sum(len(a) for a in got.get(sp, [])) / 24000 >= target_s: continue
                if int(r.get("text_id") or 0) <= 24: continue          # skip the shared elicitation paragraph
                a, sr = sf.read(io.BytesIO(r["audio"]["bytes"]), dtype="float32")
                if a.ndim > 1: a = a.mean(axis=1)
                a = resample_poly(a, 1, 2) if sr == 48000 else a       # 48 kHz -> 24 kHz
                e = np.abs(a); thr = max(e.max() * 0.03, 1e-4); idx = np.where(e > thr)[0]
                if len(idx) < 2400: continue
                a = a[max(0, idx[0] - 1200): idx[-1] + 2400]           # trim silence, keep a breath either side
                if not 1.5 <= len(a) / 24000 <= 7: continue
                got.setdefault(sp, []).append(a)
        os.remove(p)
    out = []
    for sp, parts in sorted(got.items()):
        gap = np.zeros(int(24000 * 0.35), dtype=np.float32)
        a = np.concatenate([x for c in parts for x in (c, gap)])
        a = a / max(1e-6, np.abs(a).max()) * 0.9
        sf.write(f"/weights/refs/vctk/{sp}.wav", a, 24000)
        out.append({**meta[sp], "seconds": round(len(a) / 24000, 1)})
    json.dump(out, open("/weights/refs/vctk/speakers.json", "w"), indent=1)
    vol.commit()
    return out


@app.local_entrypoint()
def main():
    for r in build.remote():
        print(r)
