// js/terminal/foldedPanels.js: THE LIST OF PANELS THAT WERE FOLDED, MOVED OR RETIRED (owner, 2026-12-30: "Wherever a panel is folded or removed, can we move it into
// maybe a retired page that's hidden just behind me ... just so that we don't lose that work. Or in future we can always look at it and actually say, does it need to
// come back or not?"). The rule it serves (plans/OWNER_DECISIONS.md, 2026-12-30): a panel the owner asked for is never deleted; where it sits and whether it starts
// folded is decided looking at the whole page, and each move is written here with the date, the reason and the original request.
//   state   'folded'  still on its tab, shut to one line; one press opens it and the browser remembers
//           'peek'    still on its tab, cut to its first lines with a "show all" bar
//           'moved'   now on another tab
//           'retired' off every tab; opened only from the Access page (none yet)
// Pure data. The Today tab's folds read it (js/terminal/overviewSections.js); the Access page lists it (desk-admin.html).
export const FOLD_LS = 'deskOvFolds:v1';
export const PANELS = [
  { surface: 'panel.ov.morningboard', tab: 'Today', hash: '#overview/morningboard', title: 'Morning sheet board', state: 'folded', date: '2026-12-30',
    why: 'Merged into the currencies and pairs table above it: range used, the nearest level each side, the release and the call are all there, once. The board repeated them eight times, with the same release on every row.', asked: '29 Dec 2026: "By January I want this dashboard to be my morning review" (the morning sheet).' },
  { surface: 'panel.risk.strip', sel: '.rfs-compact', tab: 'Today', hash: '#overview/today', title: 'Risk flags over time', state: 'folded', date: '2026-12-30',
    why: 'A history chart of alarms. On most mornings none is on; the flags that are on show in At a glance.', asked: 'No dated request found in the code.' },
  { surface: 'panel.ov.overnight', tab: 'Today', hash: '#overview/overnight', title: 'Overnight moves', state: 'folded', date: '2026-12-30',
    why: 'The first screen of Today now answers which currencies are strong and what that means for the pairs. The overnight strip repeats the price tape.', asked: 'No dated request found in the code.' },
  { surface: 'panel.ov.ratesnight', tab: 'Today', hash: '#overview/ratesnight', title: 'Rates overnight', state: 'folded', date: '2026-12-30',
    why: 'A full table of eight yield curves. It is the Rates tab\'s job; on Today it pushed everything else two screens down.', asked: '22 Dec 2026: "the analysis made better and correct, one answer per quantity, every number dated" (the rates read).' },
  { surface: 'panel.ov.regime', tab: 'Today', hash: '#overview/regime', title: 'The desk\'s regime read', state: 'folded', date: '2026-12-30',
    why: 'Long desk commentary, untested. The risk word it explains is already in At a glance.', asked: 'No dated request found in the code.' },
  { surface: 'panel.ov.wire', tab: 'Today', hash: '#overview/wire', title: 'The wire', state: 'peek', date: '2026-12-30',
    why: 'Fourteen headlines ran three screens. The first few show; the rest are one press away. The up and down arrows were removed: they were right 35% of the time, the same as chance.', asked: '5 Nov 2026: the news wire\'s market read. 29 Dec 2026: remove the arrows, keep the headlines.' },
  { surface: 'panel.ov.alerts', tab: 'Today', hash: '#overview/alerts', title: 'Desk alerts', state: 'folded', date: '2026-12-30',
    why: 'Mostly laptop, podcast and feed notices, which are about the site, not the market. Data status lists the same faults by who must act.', asked: '4 Nov 2026: one Telegram message per state change (desk alerts).' },
  { surface: 'panel.ov.sizesignals', tab: 'Today', hash: '#overview/sizesignals', title: 'Bigger-day signals', state: 'moved', date: '2026-12-30', from: 'Record \u203a Calls',
    why: 'The best-tested panel on the site sat among the calls. It is about the size of today, so it belongs on Today.', asked: '23 Dec 2026: "wire in the others now" (the three core size reads, shown where the owner looks).' },
  { surface: 'panel.opt.orders', tab: 'Options \u203a Levels', hash: '#options', title: 'Level orders (textbook)', state: 'folded', date: '2026-12-30',
    why: 'Its levels tested no better than chance.', asked: '22 Dec 2026: OI Lab v2 card 00b ported to the Options tab.' },
  { surface: 'tab.oireplay', tab: 'Options \u203a OI Replay', hash: '#oireplay', title: 'The bot\'s backtest trade markers', state: 'folded', date: '2026-12-30',
    why: 'The backtest lost 0.14 of risk a trade. The markers start switched off; the Bot trades button turns them on.', asked: '27 Dec 2026: "run the backtest and add the trade markers".' },
  // site map step 3, Currencies (owner, 2026-12-30: "Yes to all six"; change 2: the Overview's own Currencies section empties and its pill goes)
  { surface: 'panel.ov.priceread', tab: 'Currencies', hash: '#tab/ccy', title: 'Analyst read vs price read', state: 'moved', date: '2026-12-30', from: 'Today \u203a Overview \u203a Currencies',
    why: 'It answers "does the desk agree with price", which is the Currencies tab\'s question. It now sits there under the strength board; the Overview section it was in is empty and has no pill.', asked: 'No dated request found in the code.' },
  { surface: 'panel.ov.strength', tab: 'Today', hash: '#overview/strength', title: 'Currency strength, the desk\'s ranking (one line)', state: 'moved', date: '2026-12-30', from: 'Today \u203a Overview \u203a Currencies',
    why: 'Merged into the currencies and pairs table on Today: its "desk\'s view" column says the same thing for all eight currencies. The line was a pointer to the Currencies tab. The link here opens Today with the old line shown.', asked: '22 Dec 2026: "I don\'t want the same site showing contradictory info" (one currency-strength read).' },
  { surface: 'panel.ov.ccystrength', tab: 'Today', hash: '#overview/ccystrength', title: 'Currency strength by price (one line)', state: 'moved', date: '2026-12-30', from: 'Today \u203a Overview \u203a Currencies',
    why: 'Merged into the currencies and pairs table on Today, which prints strength today, over a day and over a week for every currency. The line was a pointer to the strength board. The link here opens Today with the old line shown.', asked: '22 Dec 2026: "I don\'t want the same site showing contradictory info" (one currency-strength read). 3 Dec 2026: "today" is since 00:00 London.' },
  { surface: 'tab.ccy', sel: '#ccyfxffold', tab: 'Currencies', hash: '#tab/ccy', title: 'G10 factor scorecard; Key drivers and On the wire in each currency card; the card faces', state: 'folded', date: '2026-12-30',
    why: 'The scorecard is reference, not a read: every column is untested, tested with no result, or has too little data; it is last on the tab, shut to one line. In a currency card the drivers (shared paragraphs of up to twenty figures) and the headlines are one line each under the macro picture. Each card face shows the read in a sentence, what holds it and the next date; the Full cards button brings back the pricing line, today\'s strength, the factor bar, the bank\'s statement and the record. Every one opens with one press and the browser remembers.', asked: 'No dated request found in the code.' },
  { surface: 'panel.ccy.tone', tab: 'Currencies', hash: '#tab/ccy', title: 'How the bank\'s tone has moved (in each currency card)', state: 'folded', date: '2026-12-30',
    why: 'Context for tone and timing, not a signal. Inside a currency card it is one line under the macro picture; one press opens it and the browser remembers.', asked: 'No dated request found in the code.' },
];
export const TODAY_FOLDS = PANELS.filter(p => p.tab === 'Today' && (p.state === 'folded' || p.state === 'peek'));
/** A fold that is not a registered panel is found by its selector (`sel`); the rest by their surface id. */
export const selOf = p => p.sel ?? `.sfc[data-surface="${p.surface}"]`;
export const foldOf = surface => TODAY_FOLDS.find(p => p.surface === surface) ?? null;
/** Is this panel shut now? stored = { [surface]: 'open' | 'shut' } (the reader's own choice, kept per browser); with no choice a listed panel starts shut. */
export const isShut = (surface, stored = {}) => !!foldOf(surface) && stored?.[surface] !== 'open';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WORD = { folded: 'folded', peek: 'shortened', moved: 'moved', retired: 'retired' };
/** The bar a folded panel carries: its name, why it is folded, and the button. */
export function barHtml(p, shut) {
  return `<button type="button" class="ovs-foldbar" data-ovs-fold="${esc(p.surface)}" aria-expanded="${!shut}" title="${esc(`${WORD[p.state]} on ${p.date}: ${p.why}`)}"><span class="ovs-foldt">${shut ? '\u25B8' : '\u25BE'} ${esc(p.title)}</span><span class="ovs-foldw">${shut ? esc(p.state === 'peek' ? 'first lines only' : 'folded') : ''}</span><span class="ovs-foldb">${shut ? (p.state === 'peek' ? 'show all' : 'open') : 'fold'}</span></button>`;
}
/** The Access page's list: every panel that was folded, moved or retired, with the date, the reason and the request it came from. */
export function listHtml(panels = PANELS) {
  const row = p => `<tr><td><b>${esc(p.title)}</b><br><span class="muted">${esc(p.tab)}${p.from ? `, from ${esc(p.from)}` : ''}</span></td><td><span class="chip">${esc(WORD[p.state])}</span><br><span class="muted">${esc(p.date)}</span></td><td>${esc(p.why)}</td><td class="muted">${esc(p.asked)}</td><td><a href="desk-terminal.html${esc(p.hash)}" target="_blank" rel="noopener">open it</a></td></tr>`;
  const retired = panels.filter(p => p.state === 'retired');
  return `<p class="sub">Nothing here is deleted. A folded panel is still on its tab, one press away. A moved panel is on another tab. A retired panel is off every tab and opens only from this list.${retired.length ? '' : ' <b>No panel has been retired yet.</b>'}</p>
<table class="fold-t"><thead><tr><th>Panel</th><th>What happened</th><th>Why</th><th>Where it came from</th><th></th></tr></thead><tbody>${panels.map(row).join('')}</tbody></table>`;
}
