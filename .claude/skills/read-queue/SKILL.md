---
name: read-queue
description: Empties the research hub's drop box (research.html, "Drop in") in one go. Fetches every queued link, video, picture and text, runs each through the learn-intake pass, decides what each item is good for (test it, method, market knowledge, trader reasoning, a dated call, teaching, a tool idea, or nothing new) and files it in every place that fits. Then marks each item done on the hub and reports one line per item. Use whenever the owner types /read-queue, "read the queue", "process the queue", "process the research inbox", "empty the drop box" or "what's in the inbox", even with no other words.
---

# Read the queue

The owner drops things in on the research hub, from the desk or a phone, and then types `/read-queue`. That's
all the instruction you get. This skill is the routine. The per-item work is the `learn-intake` skill's pass; this
skill adds the batch loop around it and the **routing decision**, so each item ends up where it will actually be used.

## 1. Get the queue

```bash
node .claude/skills/research-director/scripts/shelf.mjs queue
```

- Needs env `RESEARCH_READ_TOKEN` (or `ROE_PUSH_TOKEN`). If the token is missing, say so in one line and stop.
- An empty queue means you say "Queue is empty" and stop. Don't go looking for other work.
- Pictures: `shelf.mjs image <id> <scratchpad file>`, then read the file.
- PDFs never come through here (they go to the Library's reading list).

List what's waiting in one short line per item (lane, what it is, the owner's note) and start straight away. Don't ask
for a go: typing the command was the go.

## 2. Per item: the learn-intake pass

Load the `learn-intake` skill and follow its pass for each item: check the ledger, get the full text (ReelScribe for
videos, following its spend rule), read it in full, write the note, screen every claim against the Evidence Book.
- Lane: the item's lane, or for `auto`, decide it from the creator via `learn-intake/references/sources.md`.
- The owner's note on the item says what caught their eye. Answer it in the note and in the report.
- Several videos: fetch all the transcripts first, then hand the informational and technical items to subagents
  (as learn-intake says). Cog items stay with you.

## 3. Per item: route it

Decide **what the item is good for** using `learn-intake/references/routing.md`. One item usually has two or three
routes. Every route has a destination file and a named reader; if nothing will read it, it isn't a route.
Write the decision down: the routes and a one-line reason, in the note's `## Routes` section and in the ledger's
Routes column. "Nothing new" is a valid answer, and saying so is better than padding.

## 4. Mark each item done on the hub

```bash
node .claude/skills/research-director/scripts/shelf.mjs done <id> --path <note path> --note "<lesson in a line> · routes: <routes>"
```

Use `--status failed` (with the reason) when a transcript couldn't be got, or `dropped` for a duplicate or something
off-topic. Never leave an item half-done without marking it; the hub shows the queue and the owner reads it.

## 5. Commit once, push once

One commit for the whole batch: the notes, `education/intake/INDEX.md`, the knowledge shelf files, the agendas and
running logs you touched. Stage only those files. Raw transcripts stay in `education/intake/raw/` (gitignored).
Follow `CLAUDE.md`: run the pre-push guard, push to `main` once at the end, never between 00:00 and 00:45 London.
Work in a temporary worktree off `origin/main` if the checkout has someone else's changes.

## 6. Report

Keep it short. One block per item:
- **What it was** (creator, title) and **the lesson** in a sentence.
- **Routes**, each with where it went: e.g. "Test → vol-forecast Q4", "Knowledge → vol.md", "Method → lesson #3".
- Anything that needs the owner: a claim that contradicts a banked verdict, a new creator to assign a lane, a
  method lesson that has reached the edit-a-skill threshold, a failed fetch.

End with the queue count left (normally zero).
