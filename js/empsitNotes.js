// The notes in the BLS Employment Situation release (the US jobs report), read from its text. Pure: no I/O.
//
// The release is a fixed-wording statistical text, so there is no tone to score: its numbers come from the BLS API
// (js/blsJobs.js). What the text adds is the reason a print may not mean what it seems:
//   - BLS's boxed notices at the top: hurricanes, wildfires, winter weather, strikes, a lapse in appropriations, the
//     annual benchmark and population controls ("Hurricanes Helene and Milton", "Changes to The Employment Situation Data")
//   - effect sentences in the narrative ("Employment declined in manufacturing due to strike activity")
//   - the revisions paragraph ("... employment in August and September combined is 112,000 lower than previously reported")
// Each note is tagged; a `distortion` tag (weather, strike, shutdown, census, pandemic) means the month's print carries a
// one-off, a `method` tag (benchmark, population controls, seasonal factors) that its comparison with earlier months is
// affected. Source: the release text from bls.gov via the Internet Archive (bls.gov refuses automated fetches).

export const NOTES_VERSION = 'empsit-notes-v1';
export const TAGS = {
  weather: /hurricane|tropical storm|wildfire|winter weather|severe weather|snowstorm|blizzard|flood/i,
  strike: /\bstrikes?\b|strike activity|labor dispute|work stoppage|returned to work after/i,
  shutdown: /lapse in (federal )?appropriations|government shutdown|federal shutdown|partial shutdown|delayed (release|publication)/i,
  census: /census (hiring|workers)|decennial census|temporary (census )?workers (for|hired for) the (2010|2020|2030) census/i,
  pandemic: /coronavirus|covid|pandemic/i,
  response: /response rates?|collection rates?/i,
  method: /benchmark|population controls?|population (estimates|adjustments)|seasonal adjustment factors|seasonally adjusted household survey data|redesign|methodolog|industry classification/i,
};
// a box that announces something coming (a preliminary benchmark "will be released on", "Upcoming changes") is a notice, not a change to this month
const NOTICE = /^upcoming|will be released|to be released|preliminary benchmark revision/i;
// pandemic and shutdown come from BLS's own boxed notices only: after 2021 the text carries monthly telework and closure statistics "due to the
// pandemic", and a shutdown is named in passing ("delayed by a month due to the 2025 shutdown"), neither a one-off in that month's print
const BOX_ONLY = ['pandemic', 'shutdown'];
export const DISTORTION = ['weather', 'strike', 'shutdown', 'census', 'pandemic'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const decode = s => String(s ?? '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/�/g, "'");
const squash = s => s.replace(/\s+/g, ' ').trim();
const tagsOf = s => Object.entries(TAGS).filter(([, re]) => re.test(s)).map(([k]) => k);

/** The release's plain text: the <pre> block of the bls.gov page (or the text itself). */
export function releaseText(html) {
  const s = String(html ?? ''), m = s.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  if (!m && /<html|<body/i.test(s)) return '';   // a page with no release block (an archive copy of the wrong page): nothing, not its sidebar
  return decode((m ? m[1] : s).replace(/<[^>]+>/g, ''));
}

/** A boxed notice: "____ | | | Title | | | | body ... |" -> { title, text }. */
function boxOf(para) {
  if (!/^_{20,}/.test(para.trim())) return null;
  const lines = para.split('\n').map(l => l.replace(/^\s*\|?/, '').replace(/\|\s*$/, '').trim()).filter(l => l && !/^_+$/.test(l));
  if (!lines.length) return null;
  const title = squash(lines[0]);
  if (!/[a-z]{3}/i.test(title) || /\||^(table|level)/i.test(title)) return null;   // a table drawn with underscores, not a notice
  return { title, text: squash(lines.slice(1).join(' ')) };
}

/**
 * The notes of one release. Returns { version, releaseDate, month, headline, boxes[], effects[], revision, tags[], distortion, method }.
 * releaseDate from the embargo line ("8:30 a.m. (ET) Friday, November 6, 2026"), month from the title ("... - OCTOBER 2026").
 */
export function parseEmpsit(htmlOrText) {
  const t = releaseText(htmlOrText);
  const paras = t.split(/\n\s*\n/).map(p => p.replace(/\r/g, '')).filter(p => p.trim());
  const emb = t.match(/\((?:ET|EDT|EST)\)\s+\w+,\s+(\w+)\s+(\d{1,2}),\s+(\d{4})/), ttl = t.match(/THE EMPLOYMENT SITUATION\s*[-–—]+\s*([A-Z]+)\s+(\d{4})/i);
  const mi = name => MONTHS.indexOf(String(name).toLowerCase());
  const releaseDate = emb && mi(emb[1]) >= 0 ? `${emb[3]}-${String(mi(emb[1]) + 1).padStart(2, '0')}-${emb[2].padStart(2, '0')}` : null;
  const month = ttl && mi(ttl[1]) >= 0 ? `${ttl[2]}-${String(mi(ttl[1]) + 1).padStart(2, '0')}` : null;
  const boxes = [], effects = [];
  let headline = null, revision = null;
  // the narrative ends where the tables and the technical note begin
  const end = paras.findIndex(p => /^\s*(Technical Note|HOUSEHOLD DATA\s*$|Summary table A)/i.test(p.trim()));
  const body = end > 0 ? paras.slice(0, end) : paras;
  for (const p of body) {
    const box = boxOf(p);
    if (box) { const tags = NOTICE.test(box.title) ? ['notice'] : tagsOf(`${box.title} ${box.text}`); if (!boxes.some(b => b.title === box.title)) boxes.push({ ...box, text: box.text.slice(0, 900), tags }); continue; }
    const s = squash(p);
    if (!headline && /reported today/i.test(s)) headline = s;
    if (!revision && /^The change in total nonfarm payroll employment for/i.test(s) && /revised/i.test(s)) {
      // the combined revision as BLS states it, else the sum of the "from X to Y" pairs (the older wording has no combined sentence)
      const c = s.match(/combined (?:is|was|were) ([\d,]+) (lower|higher|less|more) than previously reported/i);
      const pairs = [...s.matchAll(/from ([+-]?[\d,]+) to ([+-]?[\d,]+)/g)].map(m => Number(m[2].replace(/[,+]/g, '')) - Number(m[1].replace(/[,+]/g, '')));
      const k = c ? Math.round(Number(c[1].replace(/,/g, '')) / 1000) * (/lower|less/i.test(c[2]) ? -1 : 1) : pairs.length ? Math.round(pairs.reduce((a, b) => a + b, 0) / 1000) : null;
      revision = { text: s.replace(/\s*\(Monthly revisions result[\s\S]*$/i, ''), combinedK: k };
      continue;
    }
    // effect sentences: a one-off named as the cause of a move ("due to strike activity", "reflected the impact of Hurricanes")
    for (const raw of s.split(/(?<=\.)\s+(?=[A-Z])/)) {
      const sent = raw.replace(/\s*\((?:See|For) [^)]*\)\.?/g, '').trim(), key = sent.toLowerCase().replace(/[^a-z]+/g, ' ').slice(0, 70);
      if (/\||-{5,}/.test(sent)) continue;   // a line of a drawn box caught in the paragraph, not narrative
      // census only as hiring: the yearly population-controls note ("the Census Bureau updates the estimates") is a method change, not a one-off
      const tags = tagsOf(sent).filter(k => DISTORTION.includes(k) && !BOX_ONLY.includes(k) && (k !== 'census' || /hir(ing|ed)|temporary/i.test(sent)));
      if (tags.length && /due to|reflect|impact|affected|because of|as a result of|off payrolls|returned (to work )?from|returned to work/i.test(sent) && !effects.some(e => e.key === key)) effects.push({ text: sent, tags, key });
    }
  }
  const tags = [...new Set([...boxes.flatMap(b => b.tags), ...effects.flatMap(e => e.tags)])];
  return { version: NOTES_VERSION, releaseDate, month, headline, boxes, effects: effects.slice(0, 6).map(({ key, ...e }) => e), revision, tags,
    distortion: tags.some(k => DISTORTION.includes(k)), method: tags.includes('method') };
}

/** One line for a page or a message: what the notes say, or null when nothing is flagged. */
export function notesLine(n) {
  if (!n) return null;
  const parts = [];
  for (const b of n.boxes) parts.push(b.title);
  const seen = new Set(n.boxes.flatMap(b => b.tags));   // one effect sentence per kind the boxes do not already name
  for (const e of n.effects) if (!e.tags.some(t => seen.has(t))) { parts.push(e.text); e.tags.forEach(t => seen.add(t)); }
  return parts.length ? parts.join(' · ') : null;
}
