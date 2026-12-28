# Owner decisions

The owner's standing decisions, one row each, newest first. Read this before you change, build or run anything it covers.
When the owner says "going forward", "from now on", "use this for all" or picks between options, the session writes the row here
in the same turn, before any other work. A decision stands until the owner changes it here. A session never re-asks it, and a
handoff or summary never downgrades it to "unconfirmed".

Status: DONE (built and live), TO BUILD (decided, not built yet: whoever touches the area builds it or says why not), CHANGED (replaced by a later row).

| Date | Area | Decision (owner's words where possible) | Status | Where it lives / what is left |
|---|---|---|---|---|
| 2026-12-28 | Weekly podcast: Helix's clip | The weekly's Helix clip is always introduced by a host (owner: "say 'here is a clip from what helix said' or something to make it realise that it was a clip"): a Chatterbox host says "Here's how Helix put it on <weekday>'s morning video.", then the clip plays, then the hosts carry on. A clip that cannot be introduced is left out. A clip of the stock "plain record of what moved" story (a day with no desk story) is never kept or played. | DONE 2026-12-28 | `podcast_core.splice_clip(intro=...)`, `clip_intro`, `intro_speaker`; `podcast_build.with_thesis_clip(voice_intro=...)`; `broadcast_core.is_stock_story` (used by `record_broadcast.save_thesis_clip` and the weekly). The week of 21 Dec had only stock clips (23 and 24 Dec), so the 27 Dec weekly opens the argument on the hosts. |
| 2026-12-28 | Podcast voices: when Chatterbox fails | Once Chatterbox is the default, VibeVoice is off. Edge is only a last resort when Chatterbox cannot run at all, and then the episode is **held** and a failure note sent, never published on Edge (or VibeVoice) in its place. A chapter that misses the transcript check after one re-voice keeps its better Chatterbox take; it does not change the engine. | DONE 2026-12-28 (live in the runtime copy) | `podcast_build.voice_engine` ('hold' when Chatterbox is not set up), `podcast_cb.render` (raises only when Chatterbox cannot run; the builder then holds). VibeVoice or Edge only by hand: `HELIX_PODCAST_ENGINE=vibevoice|edge`. |
| 2026-12-22 | Podcast voices | Chatterbox (Resemble AI, open source, on Modal) replaces VibeVoice for **all** podcasts: "I think we should use this going forward for all podcasts. Sounds better quality and no random sounds." Chosen after the 22 Dec bake-off (VibeVoice: screeches, a scream at 10:40, a host changing accent). Conditions: Helix said as a word, numbers and NULL read like a person (fixed in `jarvis_broadcast/podcast_speak.py`). | DONE 2026-12-28 (missed 22 to 28 Dec, see note) | `jarvis_broadcast/podcast_cb.py` + `tts/chatterbox_modal.py`: every show voiced on Chatterbox, text through `podcast_speak.py`, pauses through `podcast_pace.py`, the Whisper transcript check and one re-voice. Live in `C:\Users\relli\JarvisBroadcast` from 28 Dec 14:22. The 27 Dec weekly was re-voiced from its own script and replaced on the feed (17:12, 12 of 12 chapters clean). |

Note on the podcast row: the 22 Dec session judged the rollout "its own piece of work", and its handoff summary then recorded it as
"unconfirmed, do not start without the owner's go-ahead". The owner had already given that go. Nothing was built, and the episodes
of 23 to 27 Dec went out on VibeVoice or Edge. The 27 Dec weekly went out entirely on Edge.
