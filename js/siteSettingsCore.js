// The alert filters on site-settings.html: the stored record (KV ai_alert_cfg) to form values and back. Pure; tested in siteSettingsCore.test.mjs.
// The server's copy is the only truth. The old front page's box loaded this browser's copy and overwrote the server's with it.
import { PIP_BASIS } from './goldPipMigration.js';
import { OFF_BY_DEFAULT } from './telegramGuard.js';
export const GRADES = ['A+', 'A', 'B', 'C', 'D'], VMC = ['off', 'info', 'filter'];
export const FLAGS = { enabled: false, serverEnabled: true, browserEnabled: true, onlyAligned: false, regimeChangeAlerts: true, suppressBlocked: false, macroContextAlerts: true, dailyToneAlerts: true };
export const PROX = { default: 5, 'XAU/USD': 0.8, NAS100_USD: 30 };
const num = v => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; };

/** Stored record → what the form shows, plus plain-English notes on stored values that cannot work. */
export function toForm(cfg = {}) {
  const f = { notes: [] };
  for (const [k, d] of Object.entries(FLAGS)) f[k] = typeof cfg[k] === 'boolean' ? cfg[k] : d;
  f.minGrade = GRADES.includes(cfg.minGrade) ? cfg.minGrade : 'B';
  f.vuManChu = VMC.includes(cfg.vuManChu) ? cfg.vuManChu : 'info';
  f.cooldownMin = num(cfg.cooldownMin) ?? 60;
  f.flipCandles = num(cfg.flipCandles) ?? 3;
  f.prox = {};
  for (const [k, d] of Object.entries(PROX)) {
    const v = num(cfg.proxPips?.[k]);
    f.prox[k] = v > 0 ? v : d;
    if (v != null && !(v > 0)) f.notes.push(`${k === 'default' ? 'FX' : k} distance is stored as ${v}, so those level alerts can never fire. ${d} is shown here; Save stores it.`);
  }
  f.pairs = Array.isArray(cfg.pairs) ? cfg.pairs : [];
  f.activeDays = Array.isArray(cfg.activeDays) ? cfg.activeDays : [1, 2, 3, 4, 5];
  return f;
}

/** Form values merged over the stored record. Returns { error } or { cfg }. tgMaster: the server's current sender switches (null = keep the stored ones). */
export function fromForm(stored, f, tgMaster = null) {
  const cooldown = num(f.cooldownMin), flip = num(f.flipCandles), prox = {};
  for (const k of Object.keys(PROX)) { prox[k] = num(f.prox?.[k]); if (!(prox[k] > 0)) return { error: 'Every distance must be a number above zero.' }; }
  if (!(cooldown > 0)) return { error: 'The wait between alerts must be above zero minutes.' };
  if (!(flip >= 1)) return { error: 'Flip candles must be 1 or more.' };
  if (!GRADES.includes(f.minGrade) || !VMC.includes(f.vuManChu)) return { error: 'Pick a grade and a momentum setting from the list.' };
  const cfg = { ...(stored ?? {}) };
  for (const k of Object.keys(FLAGS)) cfg[k] = f[k] === true;
  return { cfg: { ...cfg, minGrade: f.minGrade, vuManChu: f.vuManChu, cooldownMin: Math.round(cooldown), flipCandles: Math.round(flip),
    proxPips: { ...(stored?.proxPips ?? {}), ...prox }, pairs: (f.pairs ?? []).map(s => String(s).trim()).filter(Boolean),
    activeDays: (f.activeDays ?? []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6), tgMaster: tgMaster ?? stored?.tgMaster ?? {}, pipBasis: PIP_BASIS } };
}

/** The off switches as they are stored: senders from GET /api/telegram/senders over the stored ones (a sender the server does not list is kept). */
export function switchesOff(stored, senders) {
  const out = { ...(stored ?? {}) };
  for (const s of senders ?? []) { if (s.switch === false) out[s.key] = false; else if (OFF_BY_DEFAULT.has(s.key)) out[s.key] = true; else delete out[s.key]; }
  return out;
}
