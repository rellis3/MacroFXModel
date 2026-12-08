# tighten_refs_modal.py: re-cut VCTK reference voices so they flow (gaps between the stitched sentences capped at 0.12 s).
#   modal run tighten_refs_modal.py --speakers p232,p243,p254,p268,p276
import modal

app = modal.App("helix-tighten-refs")
vol = modal.Volume.from_name("vibevoice-weights", create_if_missing=True)
image = modal.Image.debian_slim(python_version="3.11").pip_install("numpy", "soundfile")


@app.function(image=image, volumes={"/weights": vol}, timeout=600)
def tighten_all(speakers: list[str], max_gap: float = 0.12) -> dict:
    import numpy as np, soundfile as sf
    out = {}
    for sp in speakers:
        a, sr = sf.read(f"/weights/refs/vctk/{sp}.wav", dtype="float32")
        win = int(sr * 0.02); n = len(a) // win
        e = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1))
        quiet = e < max(e.max() * 0.04, 1e-4); keep, run = [], 0
        for i in range(n):
            run = run + 1 if quiet[i] else 0
            if run * win <= max_gap * sr: keep.append(a[i * win:(i + 1) * win])
        b = np.concatenate(keep)
        sf.write(f"/weights/refs/vctk/{sp}_tight.wav", b, sr)
        out[sp] = f"{len(a) / sr:.1f} s -> {len(b) / sr:.1f} s"
    vol.commit()
    return out


@app.local_entrypoint()
def main(speakers: str):
    for k, v in tighten_all.remote([s.strip() for s in speakers.split(",")]).items():
        print(k, v)
