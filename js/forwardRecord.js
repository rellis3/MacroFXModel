/**
 * Confirmation: a validated result is re-tested on data it never saw.
 *
 * Owner, 2026-12-13: "we also need a way for the tests when validated to be tested [forward]". A study that passes its registered
 * gate has passed on the sample it was fitted and scored on. The claim that it WORKS is a different claim, and the only honest way
 * to make it is to freeze the rule, wait, and score it on sessions that did not exist when it was registered.
 *
 * So banking VALIDATED is not the end of a study: it opens a second, lighter registration — a forward record. This module says which
 * validated results have one, which are waiting, which are due to be scored, and which have none at all. It judges nothing and reads
 * nothing from disk: the Evidence Book list and the parsed register rows go in, a list of gaps comes out.
 *
 * Three stages, as the research hub shows them: discovery (the study) -> confirmation (the forward record) -> use (the desk says it).
 * Pure. Tested by js/forwardRecord.test.mjs.
 */

/** How long after banking a validated result its forward record should be opened. Not a judgement date: the date by which the rule is frozen and the recorder is running. */
export const OPEN_WITHIN_DAYS = 30;
/** The default stretch of new sessions a forward record collects before anyone looks, when the prereg names no other. */
export const DEFAULT_WINDOW_DAYS = 120;

const d = s => (s ? new Date(`${String(s).slice(0, 10)}T00:00:00Z`) : null);
const iso = t => new Date(t).toISOString().slice(0, 10);
export const addDays = (date, days) => (d(date) ? iso(d(date).getTime() + days * 864e5) : null);
export const daysBetween = (a, b) => (d(a) && d(b) ? Math.round((d(b) - d(a)) / 864e5) : null);

/** The id a study's forward record carries, so the two can always be joined. */
export const forwardIdOf = id => `${String(id).replace(/-forward(-record)?$/, '')}-forward`;
/** Is this entry itself a forward record, rather than a study wanting one? */
export const isForwardRecord = e => /-forward(-record)?$|-shadow$|-scoreboard$/.test(String(e?.id ?? '')) || /^forward only\b|\bforward (record|shadow|scoreboard)\b/i.test(String(e?.claim ?? '').slice(0, 120));

/**
 * The register rows that could be this study's forward record: its own forward id, or a FORWARD row whose question or ledger names it.
 * A row is only accepted as a forward record if its status says FORWARD or it is banked under the forward id, so an ordinary
 * re-run row is never mistaken for one.
 */
export function forwardRowsFor(id, rows = []) {
  const fid = forwardIdOf(id), base = String(id);
  return rows.filter(r => {
    const rid = String(r.id ?? '');
    if (rid === fid) return true;
    if (r.status !== 'FORWARD') return false;
    if (confirmsOf(r).includes(base)) return true;
    return rid.startsWith(`${base}-`) || new RegExp(`\\b${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(`${r.question ?? ''} ${r.ledger ?? ''}`);
  });
}

/**
 * Which studies a forward row says it confirms. A forward record is usually registered under a name of its own
 * (`line-system-forward-record`), so nothing joins it to the studies it is re-testing unless the row says so. The marker is
 * "confirms: <id>, <id>" anywhere in the row's question or Next column, and the bank script writes it into the row it drafts.
 * On 2026-12-13 the register carried 13 FORWARD rows and not one named a study, so forwardRecords() counts those apart rather
 * than pretending a validated result has been confirmed or that the records do not exist.
 */
export function confirmsOf(row) {
  const m = /\bconfirms:\s*([^|·\n]+)/i.exec(`${row?.question ?? ''} ${row?.next ?? ''}`);
  return m ? m[1].split(/[,;]/).map(x => x.trim().replace(/[`'"]/g, '')).filter(x => /^[a-z0-9][a-z0-9-]*$/i.test(x)) : [];
}

/** Every FORWARD row, split by whether it names the studies it confirms. The unlinked ones are work waiting, not an absence. */
export function forwardRecords(rows = []) {
  const fwd = rows.filter(r => r.status === 'FORWARD');
  return { rows: fwd, linked: fwd.filter(r => confirmsOf(r).length), unlinked: fwd.filter(r => !confirmsOf(r).length) };
}

/**
 * Every validated result and where its confirmation stands.
 *   state 'confirmed'  a forward record is banked in the Evidence Book
 *         'due'        a FORWARD row exists and its score date has arrived
 *         'waiting'    a FORWARD row exists and the data is still coming in
 *         'open'       no forward record, and the study was banked within OPEN_WITHIN_DAYS: still in time to open one
 *         'none'       no forward record, and the window to open one has passed
 * -> [{ id, date, claim, state, forwardId, row, due, age, openBy }], newest first.
 */
export function confirmationStatus(evidence = [], rows = [], { today = new Date().toISOString().slice(0, 10) } = {}) {
  const byId = new Map(evidence.filter(e => e?.id).map(e => [String(e.id), e]));
  return evidence
    .filter(e => String(e?.verdict ?? '').toLowerCase() === 'validated' && e.id && !isForwardRecord(e))
    .map(e => {
      const id = String(e.id), fid = forwardIdOf(id);
      const mine = forwardRowsFor(id, rows);
      const bankedForward = [...byId.keys()].find(k => k === fid || (k.startsWith(`${id}-`) && /forward/.test(k)));
      const row = mine.find(r => r.due) ?? mine[0] ?? null;
      const due = row?.due ?? null;
      const state = bankedForward ? 'confirmed'
        : row ? (due && due <= today ? 'due' : 'waiting')
        : (daysBetween(e.date, today) ?? 0) <= OPEN_WITHIN_DAYS ? 'open' : 'none';
      return { id, date: e.date ?? null, claim: e.claim ?? null, state, forwardId: bankedForward ?? fid, row: row?.id ?? null, due,
        age: daysBetween(e.date, today), openBy: addDays(e.date, OPEN_WITHIN_DAYS) };
    })
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
}

/** Just the ones with no forward record at all, newest first. The hub's "validated, never re-tested" count. */
export const confirmationGaps = (evidence, rows, opt) => confirmationStatus(evidence, rows, opt).filter(s => s.state === 'open' || s.state === 'none');

/** One line of counts for the hub tile and the desk. */
export function confirmationSummary(evidence = [], rows = [], opt = {}) {
  const all = confirmationStatus(evidence, rows, opt);
  const by = s => all.filter(x => x.state === s).length;
  const rec = forwardRecords(rows);
  return { validated: all.length, confirmed: by('confirmed'), due: by('due'), waiting: by('waiting'), open: by('open'), none: by('none'),
    gaps: by('open') + by('none'), records: rec.rows.length, unlinked: rec.unlinked.length, text: all.length
      ? `${all.length} validated · ${by('confirmed')} confirmed forward · ${by('waiting')} waiting${by('due') ? ` · ${by('due')} due to score` : ''} · ${by('open') + by('none')} with no forward record${rec.unlinked.length ? ` · ${rec.unlinked.length} forward record${rec.unlinked.length === 1 ? '' : 's'} on the register name no study (add "confirms: <id>")` : ''}`
      : 'no validated results' };
}

/**
 * The register row to paste when a validated result is banked. The question is written so the next session knows what was frozen;
 * the Next column carries the date the record may be scored, which parseRegister's dueDate() reads back.
 */
export function forwardRow(entry, { today = new Date().toISOString().slice(0, 10), branch = 'main', windowDays = DEFAULT_WINDOW_DAYS, start = null } = {}) {
  const id = forwardIdOf(entry.id);
  const from = start ?? today, to = addDays(from, windowDays);
  const what = String(entry.claim ?? '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  const q = `Forward only (sessions ${from} -> ${to}): does the rule banked as ${entry.id} still hold on data it never saw? ${what ? `${what.slice(0, 220)}. ` : ''}Frozen at the ${entry.verdict ?? 'validated'} bank of ${entry.date ?? today}; the discovery sample is the control`;
  return `| ${id} | ${q} | FORWARD | ${branch} | ${today} | TODO: forge/${id.replace(/[^a-z0-9]+/gi, '_').toUpperCase()}_PREREG.md | — | — | confirms: ${entry.id} · waiting for data: score on/after ${addDays(to, 1)} |`;
}

/** What the bank script prints under a validated draft. */
export function forwardAsk(entry, opt = {}) {
  return [
    `This is banked as VALIDATED, which says it passed on the sample it was scored on. It does not yet say it WORKS.`,
    `Open its forward record now (research-protocol, step 7): freeze the rule, start the recorder, and add this row to plans/RESEARCH_REGISTER.md under ## Active:`,
    '',
    forwardRow(entry, opt),
    '',
    `Then write the short prereg it names: what is frozen (code, parameters, data path), the kill rules, and the one date it is read.`,
    `Until that record is scored, the desk may say "validated in sample", never "it works".`,
  ].join('\n');
}
