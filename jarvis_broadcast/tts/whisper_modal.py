# whisper_modal.py: transcribe an episode with faster-whisper large-v3 on a Modal GPU, to check what VibeVoice actually said.
#   modal run whisper_modal.py --audio ep.wav --out ep.transcript.json
import modal

app = modal.App("helix-whisper")
vol = modal.Volume.from_name("vibevoice-weights", create_if_missing=True)
image = (modal.Image.from_registry("nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04", add_python="3.11")
         .pip_install("faster-whisper==1.1.1", "requests").env({"HF_HOME": "/weights/hf"}))


@app.function(image=image, gpu="L4", volumes={"/weights": vol}, timeout=1800)
def transcribe(audio: bytes) -> list:
    from faster_whisper import WhisperModel
    open("/tmp/a.wav", "wb").write(audio)
    m = WhisperModel("large-v3", device="cuda", compute_type="float16")
    segs, _ = m.transcribe("/tmp/a.wav", language="en", vad_filter=True, beam_size=5, condition_on_previous_text=False, word_timestamps=True)
    out = [{"start": round(s.start, 1), "end": round(s.end, 1), "text": s.text.strip(), "p": round(min((w.probability for w in s.words), default=1), 2)} for s in segs]
    vol.commit()
    return out


@app.local_entrypoint()
def main(audio: str, out: str):
    import json
    r = transcribe.remote(open(audio, "rb").read())
    json.dump(r, open(out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"{len(r)} segments -> {out}")

