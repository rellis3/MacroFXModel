# Podcast voices: VibeVoice on Modal

The podcast's four hosts are voiced by VibeVoice-7B (Microsoft, MIT weights). The laptop has no NVIDIA card, so the model runs on a rented Modal GPU (an L40S).

**Where it runs**
- The laptop copy is `C:\Users\relli\JarvisBroadcast\tts\`.
- It has its own `.venv` holding the Modal client and kokoro-onnx. Never install these into the recorder's `.venv-local`.
- The Modal token is in `~/.modal.toml` (workspace rellis3).

**Files**

| File | What it does |
|---|---|
| `vibevoice_modal.py` | Voices a script: `--script x.txt --out x.wav --voices a,b,c,d`. With `--parts`, voices a whole episode in one call (used by `podcast_vv.py`). With `--audition`, voices one line per voice. |
| `vctk_refs_modal.py` | Builds the English reference voices from the VCTK corpus (Edinburgh CSTR, CC BY 4.0, speakers recorded with consent). |
| `tighten_refs_modal.py` | Cuts the gaps inside a reference to 0.12 s. VibeVoice copies the pacing of its reference, so gappy references gave choppy pauses. |

**The cast** (owner, 2026-12-08) is set in `../podcast_vv.py`:

| Host | Role | VCTK speaker | Voice |
|---|---|---|---|
| Sophie | host | p276 | woman, Oxford |
| Tom | quant | p243 | man, London |
| Hannah | macro | p268 | woman, Southern England |
| Graham | sceptic | p232 | man, Southern England |
| guest | | p254 | man, Surrey |

**Who is on which show** is set once in `js/jarvis/helixPodcastPublic.js` (`SHOWS`, `PEOPLE`): the player shows it, and the script writer reads it.

**Cost and speed:** about 1 s of GPU time per second of speech (roughly 50p for an 8-minute episode). The Starter plan includes about $30 a month of free compute.

**Off by default (8 Dec 2026).** VibeVoice sometimes ad-libs, babbles or swears: one test episode had an ad-libbed "ah shit". It stays opt-in (set `HELIX_PODCAST_VV=1`) until the builder checks every part with a Whisper transcript (`whisper_modal.py` and `check_transcript.py` in the laptop folder) and cuts or re-voices anything not in the script.

**If it fails:** `podcast_build.py` falls back to the free voices for that episode and does not retry. Set `HELIX_PODCAST_EDGE=1` to force the free voices.
