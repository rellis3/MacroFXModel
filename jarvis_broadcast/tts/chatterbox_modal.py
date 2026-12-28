# chatterbox_modal.py: voice a podcast episode with Chatterbox (Resemble AI, MIT) on a rented Modal GPU.
# The engine for every podcast since the owner's decision of 2026-12-22 ("use this going forward for all podcasts. Sounds
# better quality and no random sounds"), chosen in the bake-off (tts/bakeoff_modal.py) over VibeVoice, which screamed,
# screeched and changed a host's accent mid-episode. The settings are the ones of the episode the owner approved
# (21 Dec Market Profile, re-voiced): exaggeration 0.5, cfg_weight 0.5, the cast's VCTK references, lines trimmed of
# their own silence and joined with context-aware gaps.
#
#   modal run chatterbox_modal.py --spec parts.json --out folder
#
# parts.json: {"parts": [{"lines": [["SOPHIE", "speakable text"], ...], "seed": 1}, ...],
#              "refs": {"SOPHIE": "vctk:p276_tight", ...}}
# The lines arrive ALREADY speakable (jarvis_broadcast/podcast_speak.py runs where the job is built), so neither this
# image nor the Modal client needs num2words. Writes part_000.wav ... and done.json into the folder.
import json
import modal

app = modal.App("helix-chatterbox")
weights = modal.Volume.from_name("vibevoice-weights", create_if_missing=True)

TORCH = ["torch==2.6.0", "torchaudio==2.6.0"]
CUDA = "https://download.pytorch.org/whl/cu124"
image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "ffmpeg")
    .pip_install(*TORCH, index_url=CUDA)
    .pip_install("chatterbox-tts", "soundfile", "numpy")
    .env({"HF_HOME": "/weights/hf"})
)


def _ref_path(v: str) -> str:
    name = v.split(":", 1)[1] if ":" in v else v
    return f"/weights/refs/vctk/{name}.wav"


def _gap_for(prev_text, this_text):
    """The pause before a turn (bake-off, 2026-12-22): an answer comes straight back, a short interjection lands fast,
    a long statement after a long statement can breathe."""
    p = (prev_text or "").strip()
    t = (this_text or "").strip()
    if not p:
        return 0.0
    if p.endswith("?"):
        return 0.05
    if len(t.split()) <= 4:
        return 0.04
    if len(p.split()) <= 4:
        return 0.08
    return 0.14


def _trim(a, sr, thr_rel=0.06, pad=0.03):
    """Cut a line's own leading and trailing silence, so the only pause between turns is the one chosen."""
    import numpy as np
    w = max(1, int(0.02 * sr))
    r = np.sqrt(np.array([(a[i:i + w] ** 2).mean() for i in range(0, max(1, len(a) - w), w)]))
    loud = np.where(r > (np.median(r[r > 0.005]) if (r > 0.005).any() else 0) * thr_rel)[0]
    if not len(loud):
        return a
    i0 = max(0, int((loud[0] * 0.02 - pad) * sr))
    i1 = min(len(a), int((loud[-1] * 0.02 + pad) * sr) + w)
    return a[i0:i1]


def _join(pieces, sr):
    import numpy as np
    out = []
    for k, (seat, a, text) in enumerate(pieces):
        gap = np.zeros(int(_gap_for(pieces[k - 1][2] if k else None, text) * sr), dtype=np.float32)
        a = _trim(np.asarray(a, dtype=np.float32).reshape(-1), sr)
        m = float(np.abs(a).max() or 1.0)
        out.append(gap)
        out.append(a / m * 0.22)                 # even level per line, so one loud take cannot skew the mix
    return np.concatenate(out) if out else np.zeros(1, dtype=np.float32)


@app.function(image=image, gpu="L40S", volumes={"/weights": weights}, timeout=3600)
def voice(spec: dict, exaggeration: float = 0.5, cfg_weight: float = 0.5) -> dict:
    import io, time, numpy as np, soundfile as sf, torch
    from chatterbox.tts import ChatterboxTTS
    t0 = time.time()
    m = ChatterboxTTS.from_pretrained(device="cuda")
    weights.commit()
    load_s = time.time() - t0
    refs = {seat: _ref_path(v) for seat, v in spec["refs"].items()}
    wavs, t1 = [], time.time()
    for p in spec["parts"]:
        torch.manual_seed(int(p.get("seed", 1)))  # a re-voice passes another seed: Chatterbox samples, so a new seed is a new take
        pieces = []
        for seat, text in p["lines"]:
            w = m.generate(text, audio_prompt_path=refs[seat], exaggeration=exaggeration, cfg_weight=cfg_weight)
            a = w.squeeze(0).detach().cpu().numpy() if isinstance(w, torch.Tensor) else np.asarray(w).reshape(-1)
            pieces.append((seat, a, text))
        buf = io.BytesIO()
        sf.write(buf, _join(pieces, m.sr), m.sr, format="WAV", subtype="PCM_16")
        wavs.append(buf.getvalue())
    return {"wavs": wavs, "sr": m.sr, "load_s": round(load_s, 1), "gen_s": round(time.time() - t1, 1)}


@app.local_entrypoint()
def main(spec: str, out: str):
    import os
    s = json.loads(open(spec, encoding="utf-8").read())
    r = voice.remote(s)
    os.makedirs(out, exist_ok=True)
    for i, b in enumerate(r["wavs"]):
        open(os.path.join(out, f"part_{i:03d}.wav"), "wb").write(b)
    json.dump({"engine": "chatterbox", "load_s": r["load_s"], "gen_s": r["gen_s"], "sr": r["sr"], "parts": len(r["wavs"])},
              open(os.path.join(out, "done.json"), "w"))
    print(f"{len(r['wavs'])} parts in {r['gen_s']:.1f} s -> {out}")
