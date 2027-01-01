// js/historicalSynthesisRoutes.js: the historical analysis synthesis (a statistical summary sent to the model). Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountHistoricalSynthesis() where the code stood.

export function mountHistoricalSynthesis(app, { _aiAnyKey, _antText, _ownerOnly, callModel }) {
// ── Historical analysis synthesis — sends statistical summary to Claude ────────
app.post('/api/analysis-historical', _ownerOnly, async (req, res) => {
  if (!_aiAnyKey()) return res.status(503).json({ error: 'no model provider configured (set ANT_KEY, DEEPSEEK_KEY or MOONSHOT_KEY)' });

  const { summary } = req.body ?? {};
  if (!summary) return res.status(400).json({ error: 'Missing summary' });

  const prompt = `You are a patient trading coach explaining backtest results to someone who is brand new to trading. They do not understand statistics, percentages, R-multiples, or jargon. Speak like a friend who trades for a living — plain English only.

The data below is from a 5-year test of a strategy that trades specific price levels (Fibonacci confluence levels) during the London and New York sessions. Here are the results broken down by different conditions.

DATA:
${JSON.stringify(summary, null, 2)}

Your job: translate this into simple plain-English advice. DO NOT use raw numbers, percentages, or R-values in your output. Instead say things like "works well", "rarely works", "about half the time", "strong edge", "avoid this", "best time to trade", etc. Use analogies if helpful.

Return a JSON object with EXACTLY these keys — each value is an array of short plain-English strings (1-2 sentences each, no numbers, no jargon):

{
  "filter_recommendations": [
    "Simple rule 1 a beginner can follow tomorrow — what condition to look for",
    "Simple rule 2",
    "Simple rule 3",
    "Simple rule 4"
  ],
  "structural_edges": [
    "One thing that genuinely works — explain WHY in plain English as if explaining to a friend",
    "Another thing that works"
  ],
  "key_findings": [
    "The single most important thing this data is telling you — no numbers, just what it means",
    "Second most important finding",
    "Third finding"
  ],
  "regime_insights": [
    "When does this strategy work best — what market conditions favour it",
    "When does it struggle"
  ],
  "setups_to_avoid": [
    "A specific situation to avoid — describe it simply so a beginner knows what NOT to do",
    "Another situation to avoid"
  ],
  "data_artefact_warnings": [
    "One result that looks good in the data but probably won't repeat — warn them not to rely on it"
  ]
}

Rules for your response:
- Write like you are texting a friend who just started trading
- Never use a percentage, decimal, or R-value
- Never use words like: quantitative, regime, artefact, confluence, asymmetric, magnitude, percentile, winRate, avgR
- DO use words like: works, doesn't work, strong, weak, often, rarely, best, worst, avoid, look for, wait for
- Each string must be one or two plain sentences maximum
- Respond with valid JSON only, no markdown`;


  try {
    const antRes = await callModel({ task: 'misc', maxTokens: 2000,
      prompt: prompt });
    const antData = antRes;
    const raw   = _antText(antData);
    const clean = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
    let parsed;
    try { parsed = JSON.parse(clean); } catch { parsed = { raw_text: clean }; }
    res.json({ ok: true, analysis: parsed });
  } catch (e) {
    console.error('[analysis-historical]', e.message);
    res.status(500).json({ error: e.message });
  }
});
}
