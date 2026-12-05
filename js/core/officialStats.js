// The one door to the official statistics sources (core layer 0): the central banks and finance ministries that publish yields,
// policy rates and money-market series as free files. Japan MoF, Bundesbank, Bank of England, Bank of Canada, RBA, ECB, SNB,
// RBNZ, Riksbank and Norges Bank. Before this file each reader built its own URL and its own fetch: the MoF JGB history
// file alone was downloaded by eight readers.
//
//   statFetch(url, { as, timeoutMs, headers, label, maxAgeMs, fetchImpl })
//     as         'text' (default), 'json' or 'buffer'
//     label      the reader's own error text: `${label} ${status}`, or a function (status, url, body) => message.
//                Default `${host} HTTP ${status}`, the text most readers already threw.
//     maxAgeMs   serve a copy fetched within this many ms (default 0: always a fresh pull)
//     fetchImpl  a test's fake fetch; injected calls are never shared or cached
//   Identical requests in flight share one download. The error carries .status.
//
//   URLS  the one place the source addresses live: each reader asks for its file here.
//   jgbFiles({ history })  the MoF current-month and full-history CSVs. The history file (several MB, changes once a month)
//     is kept 6 h inside the same UTC month; the current-month file is always pulled fresh, so the merged series is the
//     same one every reader built before.

export const HOSTS = ['www.mof.go.jp', 'api.statistiken.bundesbank.de', 'www.bankofengland.co.uk', 'www.bankofcanada.ca',
  'www.rba.gov.au', 'data-api.ecb.europa.eu', 'data.snb.ch', 'www.rbnz.govt.nz', 'api.riksbank.se', 'data.norges-bank.no'];

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MOF = 'https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/';

export const URLS = {
  mofJgb: MOF + 'jgbcme.csv',
  mofJgbAll: MOF + 'historical/jgbcme_all.csv',
  /** Bundesbank BBSIS daily par yield of Federal securities, code e.g. 'R10XX'. */
  buba: code => `https://api.statistiken.bundesbank.de/rest/download/BBSIS/D.I.ZAR.ZI.EUR.S1311.B.A604.${code}.R.A.A._Z._Z.A?format=csv&lang=en`,
  /** BoE IADB CSV; from is a Date, an ISO date or an already formatted 'DD/Mon/YYYY'. */
  boeIadb: (codes, from) => `https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=${boeDate(from)}&Dateto=now&SeriesCodes=${[].concat(codes).join(',')}&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N`,
  /** Bank of Canada Valet JSON for one or more series; query e.g. 'recent=5' or 'start_date=2020-01-01'. */
  valet: (ids, query = '') => `https://www.bankofcanada.ca/valet/observations/${[].concat(ids).join(',')}/json${query ? `?${query}` : ''}`,
  /** RBA statistical table CSV, name e.g. 'f2' or 'i2'. */
  rba: name => `https://www.rba.gov.au/statistics/tables/csv/${name}-data.csv`,
  /** ECB data API CSV, key e.g. 'YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y'; query e.g. 'startPeriod=2020-01-01'. */
  ecb: (key, query = '') => `https://data-api.ecb.europa.eu/service/data/${key}?format=csvdata${query ? `&${query}` : ''}`,
};

/** 'DD/Mon/YYYY' for the BoE IADB. A string already in that form passes through. */
export function boeDate(from) {
  if (typeof from === 'string' && /^\d{2}\/[A-Z][a-z]{2}\/\d{4}$/.test(from)) return from;
  const d = new Date(from);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${MON[d.getUTCMonth()]}/${d.getUTCFullYear()}`;
}

const _inflight = new Map(), _cache = new Map(), _stats = { pulls: 0, shared: 0, cached: 0, failed: 0, byHost: {} };
const _hostOf = url => { try { return new URL(url).host; } catch { return ''; } };

export async function statFetch(url, { as = 'text', timeoutMs = 30_000, headers = { 'User-Agent': 'Mozilla/5.0 MacroFXDashboard' }, label, maxAgeMs = 0, fetchImpl, cacheTag = '' } = {}) {
  const host = _hostOf(url);
  if (!HOSTS.includes(host)) throw new Error(`officialStats: ${host || url} is not an official statistics source`);
  const pull = async f => {
    const r = await f(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) {
      const body = typeof label === 'function' ? await r.text().catch(() => '') : '';
      const msg = typeof label === 'function' ? label(r.status, url, body) : `${label ?? `${host} HTTP`} ${r.status}`;
      throw Object.assign(new Error(msg), { status: r.status });
    }
    return as === 'json' ? r.json() : as === 'buffer' ? Buffer.from(await r.arrayBuffer()) : r.text();
  };
  if (fetchImpl) return pull(fetchImpl);   // a test's fake: never shared
  const key = `${as} ${url}`;
  if (maxAgeMs > 0) { const hit = _cache.get(key); if (hit && hit.tag === cacheTag && Date.now() - hit.at < maxAgeMs) { _stats.cached++; return hit.v; } }
  if (_inflight.has(key)) { _stats.shared++; return _inflight.get(key); }
  _stats.pulls++; _stats.byHost[host] = (_stats.byHost[host] ?? 0) + 1;
  const p = pull(fetch).then(v => { _cache.set(key, { at: Date.now(), tag: cacheTag, v }); return v; },
    e => { _stats.failed++; throw e; }).finally(() => _inflight.delete(key));
  _inflight.set(key, p);
  return p;
}

const HIST_MS = 6 * 3600_000;
/** The MoF JGB CSVs as text: { cur, all } (all is '' with history false). Each timeout and label is the reader's own. */
export async function jgbFiles({ history = true, timeoutMs = 45_000, historyTimeoutMs = 90_000, headers, label, fetchImpl } = {}) {
  const [cur, all] = await Promise.all([
    statFetch(URLS.mofJgb, { timeoutMs, headers, label, fetchImpl }),
    history ? jgbHistory({ timeoutMs: historyTimeoutMs, headers, label, fetchImpl }) : '',
  ]);
  return { cur, all };
}
/** The MoF full-history CSV alone (kept 6 h inside the same UTC month). */
export const jgbHistory = ({ timeoutMs = 90_000, headers, label, fetchImpl } = {}) =>
  statFetch(URLS.mofJgbAll, { timeoutMs, headers, label, fetchImpl, maxAgeMs: HIST_MS, cacheTag: new Date().toISOString().slice(0, 7) });

export const stats = () => ({ ..._stats, byHost: { ..._stats.byHost }, cachedFiles: _cache.size });
export const _resetForTest = () => { _inflight.clear(); _cache.clear(); Object.assign(_stats, { pulls: 0, shared: 0, cached: 0, failed: 0, byHost: {} }); };
