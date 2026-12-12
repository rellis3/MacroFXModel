# Talk to Helix from your phone (hands-free, in the car)

Say **"Hey Helix"**, ask your question out loud, and Helix speaks the answer back. (On iPhone this uses Vocal Shortcuts, step 3
below; "Hey Siri, Helix" also works. On Android: "Hey Google, Helix".) It uses the same agent as
Ask the desk: today's book, the core datasets, live prices, the news wire, the platform's other engines, the Evidence Book,
what the desk has learned, your live book (read only), and the web when that switch is on. Description only, never advice.

On the phone Helix gives a short spoken answer (one or two sentences); the full answer is in Ask the desk. It remembers the
recent conversation, so "and gold?" or "why?" works as a follow-up. **"What's changed?"** is a quick catch-up: what moved since
the last time you asked it (prices, the book's ratings, new headlines, the risk state), in one model call.

## Ask a specialist

Start the question with a specialist's name, and that specialist answers from their own lane:

| Say | Who answers | Their lane |
|---|---|---|
| "ask Rates …" (or Fed, central banks, yields, Mac) | Rates | central-bank pricing, 2y yields, curves, central-bank language |
| "ask Flow …" (or positioning, COT, options) | Flow | COT positioning, options open interest, currency strength |
| "ask Vol …" (or volatility, ranges, levels) | Vol | vol forecasts, expected ranges, intraday and session levels |
| "ask Calendar …" (or events, data, news, Earl) | Calendar | economic calendar, release surprises, macro series |
| "ask Markets …" (or market, risk, credit, Mark) | Markets | risk state, regime, cross-asset, day card |
| anything else | Helix | the whole desk |

Examples: "ask Markets what's going on today", "ask Rates what's priced for the Fed in March", "ask Flow where specs are most crowded".

## One-time setup

### 1. Set the phone token on the server

In Railway, add the variable `HELIX_PHONE_TOKEN` with a long random value (24 characters or more), for example the output of
`openssl rand -hex 24`. Without it, the phone route refuses every request.

### 2. iPhone: make the shortcut

In the Shortcuts app, make a new shortcut called **Helix** with these four actions:

1. **Dictate Text** (language English (UK); stop listening: After Pause).
2. **Get Contents of URL**
   - URL: `https://macrofxmodel-production.up.railway.app/api/helix/phone-ask`
   - Method: POST
   - Headers: `Authorization` = `Bearer <your HELIX_PHONE_TOKEN>`
   - Request Body: JSON, one field `q` (Text) = **Dictated Text**
3. **Get Text from Input** (takes the reply as text).
4. **Speak Text** (pick a British voice if you like).

Then say "Hey Siri, Helix" to check it works.

### 3. iPhone: "Hey Helix" with no Siri (iOS 18 or later)

Settings → Accessibility → **Vocal Shortcuts** → Set Up → Shortcut → **Helix**, then say "Hey Helix" three times so it learns your
voice. From then on "Hey Helix" runs the shortcut directly. It is tuned to your voice: if it misses in the car, record the phrase again in
the car. Check that it fires with the phone locked and in CarPlay; where it does not, "Hey Siri, Helix" always works. An answer takes about 20 to 60 seconds, because Helix
looks things up before it replies.

### 4. Android: the same with HTTP Shortcuts

Install the HTTP Shortcuts app, make a shortcut that POSTs to the same URL with the same header and the body `{"q": "{{dictation}}"}`
(use its "ask for input via speech" variable), and set the response to be read aloud. Add it to Google Assistant as a routine
("Hey Google, Helix"). Google does not let the wake word change.

**"Hey Helix" on Android (Tasker + AutoVoice, about 15 minutes, both paid apps of a few pounds):**
1. In AutoVoice, turn on Continuous listening (or use its Google Assistant integration) so it hears "hey helix".
2. In Tasker, make a Profile: Event > Plugin > AutoVoice Recognized, command filter `hey helix`.
3. Its Task:
   - AutoVoice > Recognize (or Get Voice) to capture the question into `%avcomm` (or `%VOICE`);
   - Net > HTTP Request: method POST, the same URL, header `Authorization: Bearer <your token>`, header
     `Content-Type: application/json`, body `{"q":"%avcomm"}`, timeout 120 seconds;
   - Alert > Say: text `%http_data`.
4. Keep Tasker and AutoVoice exempt from battery optimisation, or Android will stop them listening.

The easiest option needs no app: open the Helix page in Chrome, turn the mic on, and say "Hey Helix, ...". The screen has
to stay on.

## What the route does

`POST /api/helix/phone-ask`
- Takes JSON `{ "q": "...", "who": optional specialist }` or the raw text as `text/plain`.
- Runs in voice mode: the spoken answer is the short version (one or two sentences).
- Answers with plain text ready to speak: no markdown; "%" and "bp" read as words; currency pairs spelt out.
- Add `?format=json` to get the full answer with its sources and the list of what it looked at.
- Shares Ask the desk's cap of 60 questions a day and answers one question at a time.
- A wrong or missing token gets a 401 that says so in one spoken sentence.
