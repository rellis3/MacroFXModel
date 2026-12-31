# Correction baseline (2026-12-31)

Owner, 2026-12-31: "count the correction". How often the owner had to correct, repeat or push back in a Claude Code session on
this laptop, measured before the context work of 31 Dec (archived plans, repo / page / API / module maps, memory audit, cut rule
files, the "Finish what was asked" rule), so it can be measured again afterwards.

**Rule** (`scripts/correction-baseline/count.py`, committed in `f6c3d0e66` before the first run): an owner-typed message
(not tool output, system notes, summaries or agent prompts) that contains a correcting cue ("no,", "wrong", "I said", "I asked",
"you didn't", "you missed", "ignoring", "why did you", "stop"), a repeating cue ("again", "as I said", "I already") or frustration
("wtf", "ffs", "fighting"). A text match, not a judgement. Only totals are kept here; the repo is public.

## Result

| Month | Sessions | Owner messages | Flagged | Rate |
|---|---:|---:|---:|---:|
| 2026-09 | 2 | 897 | 72 | 8.0% |
| 2026-10 | 2 | 49 | 10 | 20.4% |
| 2026-11 | 14 | 1,070 | 66 | 6.2% |
| 2026-12 | 40 | 817 | 66 | 8.1% |
| **All** | **58** | **2,833** | **214** | **7.6%** |

- **How good the match is.** Two random samples of 40 flagged messages were read on the laptop: 23 and 16 were real
  corrections, repeats or complaints, so about half (40 to 58%) of the flags are real. Most of the rest is pasted material
  (transcripts, Discord threads) that happens to say "again" or "stop". Corrections phrased without a cue are missed and not measured.
- **So, roughly:** 1 owner message in 25 to 30 is a correction. No trend from November to December.
- **Variant, labelled post-hoc** (chosen after seeing the sample, so it is not the headline): pasted blocks stripped first gives
  203 of 2,830 (7.2%), December 7.7%.

## How to measure the change (written before any later session is counted)

Re-run `python scripts/correction-baseline/count.py <transcripts dir> <out.json>` and take only sessions dated after 2026-12-31.
The December baseline is 8.1% on 817 messages; its noise (one binomial standard error) is about 1 point. **Improved** = the rate
in at least 800 later owner messages is below 6.1% (two standard errors under). **No change** = 6.1% to 10.1%. **Worse** = above 10.1%.
Same rule, unchanged; the precision check (a read of 40 flagged messages) is repeated and reported beside it.
