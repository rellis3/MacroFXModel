# Building J.A.R.V.I.S. for Portfolio Management (from Scratch), livestream

| | |
|---|---|
| Lane / source | technical / quant-guild |
| Speaker(s) | QG = Roman Paolucci (tag every claim); chat questions are read out by QG and tagged CHAT |
| URL | https://www.youtube.com/watch?v=gCZfO5bBDuc |
| ReelScribe id | j57cx3w7cph4sfgdkcrkjh1zph8kxb5j · ~3h10m (11,362 s) |
| Recorded | unknown (2026, live) |
| Processed | 2026-12-12 (owner pasted the link; purpose: lessons for Helix and the Desk Terminal's Ask) |

## Lesson
QG builds a talking portfolio assistant live, with an AI coding tool. It connects Interactive Brokers TWS (paper account) to an
OpenAI model through function calling, behind a small Flask page. It has a news ticker, text-to-speech, and speech-to-text. The
build habits are the useful part for us:
- the model calls tools that compute, rather than predicting numbers;
- a compressed memory carries over between sessions;
- the portfolio is snapshotted on close, so it can answer "what changed since last time";
- the voice persona is tuned until it is short and doesn't ask questions back.

It is an engineering stream, not research. There is no data study and no backtest.

## Approach
- **Smoke-test each API on its own first** (TWS, the LLM, TTS, STT), then wire them together: "One thing at a time, right?" (QG).
- **Tools compute, the model routes.** His teaching example is "two plus two": extract the arguments and call `add(x, y)`, "rather
  than just trying to predict as a token" (QG). Portfolio value, positions and news all come through function calls.
- **Memory by compression.** On launch and close the model writes a compressed summary of the chat and the actions taken, "so it
  doesn't behave like a goldfish" (QG). It is reloaded at the next start.
- **Snapshot on close.** The portfolio is saved at close "so we can ask it what changed since the last session" (QG).
- **Persona tuning by ear.** He cuts the answer length ("Way too long. Needs to be more conversational"). He bans rhetorical
  questions ("I want to be concise"). He found the slowness came from punctuation in the speech engine and stopped sending it.
- **The human keeps the order types.** He is unhappy when the bot sends market orders: "I would never make a market order. Ever.
  I would place a limit at mid" (QG).

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | LLM tool calls should compute numbers rather than generate them (QG) | method (engineering) | ALREADY DO: the Desk Ask agent (`js/deskAskAgent.js`, PR #1806) reads every number from core tools; "every number from data" is a Helix rule |
| 2 | Compressed chat memory makes the assistant usable across sessions (QG) | method (engineering) | UNTESTED for us: Helix and Ask have no memory between questions (built after this note) |
| 3 | A "since last session" portfolio snapshot is the most useful opener (QG) | method (engineering) | UNTESTED for us: no last-seen state is kept (built after this note) |
| 4 | Spoken answers must be short and must not end in questions (QG) | method (UX) | PARTLY: Helix broadcasts are scripted short; the Ask answers were written for the screen |
| 5 | "HMMs are ideal. They only are if it's stable." (QG, answering CHAT) | method | ON FILE as a saying: playbook Failure modes "HMMs overfit" [hidden-markov-models] |
| 6 | NVDA/AVGO pairs trade run live by the bot | demo | Not a claim: no test, no costs. Ignored |

## What we could learn
- **ALREADY DO**: tools compute, the model writes words (claim 1). Read-only market access for the assistant (`js/core/oanda.js` allows only reads).
- **DO WORSE**: no memory, no "what changed" view, answers too long for speech, and no fast path. The Ask agent can take 30–60 s.
  QG's stream shows the same pain ("Dude, that is so painfully slow").
- **DON'T DO**: let the assistant place orders. Our rules already forbid it (description only; the trading bot is separate and untouched).

## Research ideas
None. This is a build item; there is nothing to test as a market question.

## Routes
- Build -> `education/knowledge/BUILD_IDEAS.md` ("Helix as a desk assistant: memory, since-last, short speech"). Items built in the session that filed this note.
- Method -> `PLAYBOOK.md` (Framing: engineering habits; Sayings).
- Nothing for the Evidence Book or the agendas.

## Quotes
- "We actually want to execute this as an operation. So, what we're going to do is we're going to actually extract the arguments two and two and have a function add X and Y" (QG)
- "Have the LLM write a summary, a compression of all text info … so it doesn't behave like a goldfish." (QG)
- "Should snapshot our portfolio on close, so we can ask it what changed since the last session." (QG)
- "Way too long. Needs to be more conversational." (QG)
- "I want to be concise." (QG, on banning rhetorical questions)
- "I would never make a market order. Ever. I would place a limit at mid and concede to either side of the spread" (QG)
- "HMMs are ideal. They only are if it's stable." (QG)
