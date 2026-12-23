// The level settings record (KV 'caps'): what is stored, what a save may change, what a read returns. Pure; used by _worker.js
// (/api/config/caps) and tested in capsConfig.test.mjs. Until 2026-12-23 a save kept only fx, gold and nas100, so the other index
// groups, the 5m filter, the zone window, the level count and the server's own atlasBooksRebuild flag were thrown away while the form
// said "Saved"; it also threw away the pip stamp, so gold's confluence window was divided by ten again on every read.
import { migrateCapsConfig, PIP_BASIS } from './goldPipMigration.js';

export const REQUIRED_GROUPS = ['fx', 'gold', 'nas100'];
export const OPTIONAL_GROUPS = ['spx500', 'de30', 'uk100', 'us30', 'us2000', 'kalman5m'];
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const positive = v => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Every form since this instant shows gold in whole-dollar pips, so a record saved after it is already in that unit even without a stamp. */
export const PIP_FIX_AT = Date.parse('2026-08-24T21:00:00Z');

/** The stored record in today's units: { ...stored, pipBasis }. */
export function normaliseCaps(stored) {
  if (!isObj(stored)) return stored;
  if (stored.pipBasis !== PIP_BASIS && Date.parse(stored.updatedAt ?? '') >= PIP_FIX_AT) return { ...stored, pipBasis: PIP_BASIS };
  return migrateCapsConfig(stored);
}

/** One save merged over the stored record. Returns { error } or { caps }. Anything the form does not send is kept as it was. */
export function mergeCaps(stored, body, now = Date.now()) {
  if (!isObj(body) || !REQUIRED_GROUPS.every(g => isObj(body[g]))) return { error: 'Missing fx, gold or nas100 config' };
  const groups = [...REQUIRED_GROUPS, ...OPTIONAL_GROUPS].filter(g => body[g] !== undefined);
  for (const g of groups) if (!isObj(body[g]) || !Object.values(body[g]).every(positive)) return { error: `All cap values must be positive numbers (${g})` };
  const old = isObj(stored) ? normaliseCaps(stored) : {}, caps = { ...old };
  for (const g of groups) caps[g] = { ...(isObj(old[g]) ? old[g] : {}), ...body[g] };
  caps.confluencePriceMode = ['midpoint', 'lowest', 'highest'].includes(body.confluencePriceMode) ? body.confluencePriceMode : (old.confluencePriceMode ?? 'midpoint');
  caps.clusterMerge = body.clusterMerge !== false;
  caps.slMaxAtrMult = positive(body.slMaxAtrMult) ? body.slMaxAtrMult : (old.slMaxAtrMult ?? 0.5);
  for (const k of ['zoneWindowAtrMult', 'maxZones']) if (positive(body[k])) caps[k] = body[k];
  for (const k of ['enableZscoreConviction', 'volBookRebuild', 'levelEngineBotEnabled']) caps[k] = body[k] === true;
  caps.pipBasis = PIP_BASIS;
  caps.updatedAt = new Date(now).toISOString();
  return { caps };
}

/** What a read returns: the stored values over the defaults. Groups with no stored value are left out, so the page's own defaults show. */
export function viewCaps(stored, defaults) {
  if (!isObj(stored)) return { ...defaults, pipBasis: PIP_BASIS };
  const s = normaliseCaps(stored), out = {};
  for (const g of REQUIRED_GROUPS) out[g] = { ...defaults[g], ...(s[g] || {}) };
  for (const g of OPTIONAL_GROUPS) if (isObj(s[g])) out[g] = s[g];
  for (const k of ['confluencePriceMode', 'clusterMerge', 'slMaxAtrMult', 'enableZscoreConviction']) out[k] = s[k] ?? defaults[k];
  for (const k of ['zoneWindowAtrMult', 'maxZones']) if (s[k] != null) out[k] = s[k];
  out.volBookRebuild = s.volBookRebuild === true;
  out.levelEngineBotEnabled = s.levelEngineBotEnabled === true;
  out.pipBasis = s.pipBasis;
  out.updatedAt = s.updatedAt || null;
  return out;
}
