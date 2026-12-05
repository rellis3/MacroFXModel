// The one Yahoo Finance chart client (core layer 0): indices, VIX, futures, ETFs and Treasury yield indices from
// query1.finance.yahoo.com/v8/finance/chart. Before this file thirteen readers built their own chart URL and fetch.
//
//   chart(ticker, query, opts) -> the chart JSON. query is the URL query, as a string ('interval=1d&range=6mo') or an
//     object ({ interval: '1d', period1, period2 }). opts go to js/core/pull.js (timeoutMs, headers, label, maxAgeMs,
//     fetchImpl). Default User-Agent 'Mozilla/5.0' (Yahoo refuses requests without one), timeout 20 s.
//   chartUrl(ticker, query) -> the address.
// The crumb-authenticated endpoints (quoteSummary, the session cookie in yahooFundAum.js and cogHistoricalDataLoader.js)
// and the headline RSS feed are separate and stay with their readers.

import { pull } from './pull.js';

export const CHART_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';
const qs = q => (typeof q === 'string' ? q : new URLSearchParams(Object.entries(q ?? {}).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString());

export const chartUrl = (ticker, query) => { const s = qs(query); return `${CHART_BASE}/${encodeURIComponent(ticker)}${s ? `?${s}` : ''}`; };

export const chart = (ticker, query, opts = {}) =>
  pull(chartUrl(ticker, query), { as: 'json', headers: { 'User-Agent': 'Mozilla/5.0' }, timeoutMs: 20_000, ...opts });
