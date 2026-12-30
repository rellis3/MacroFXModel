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
  // Calendar & News (site map 2.17 and 2.18, step 5 of the build order)
  { surface: 'panel.cal.surprisestrip', tab: 'Calendar & News \u203a Calendar', hash: '#cal', title: 'Live surprises and the surprise strip', state: 'folded', date: '2026-12-30',
    why: 'Merged into the calendar grid as its Released view: one bar under the grid says what has just printed, and one press shows the prints with their surprise and what past prints did. As its own panel it said "none has printed since" beside prints in the grid above it.', asked: '30 Dec 2026: "one surprise score on display (the core\'s)". No dated request for the panel itself found in the code.' },
  { surface: 'panel.ana.fans', tab: 'Calendar & News \u203a Calendar', hash: '#cal', title: 'Release reactions, other markets', state: 'moved', date: '2026-12-30', from: 'Record \u203a Analytics',
    why: 'It shows how markets moved after past releases of the kinds due next, which is a Calendar question. It sits folded under the grid, beside each release\'s own usual move; Record keeps a pointer.', asked: 'No dated request found in the code.' },
  { surface: 'tab.charts', tab: 'Calendar & News \u203a Calendar', hash: '#cal', title: 'Data surprises, 120 days by currency', state: 'moved', date: '2026-12-30', from: 'Record \u203a Book & history',
    why: 'Whose data has been beating or missing belongs beside the releases it scores. It sits folded under the calendar grid; Record keeps a pointer and then holds only the past calls.', asked: 'No dated request found in the code.' },
  { surface: 'tab.news', tab: 'More \u203a Data status', hash: '#datastatus', title: 'Sending settings (Telegram feeds, Share channel)', state: 'moved', date: '2026-12-30', from: 'Calendar & News \u203a News',
    why: 'Settings for where headlines are sent, not news. The same two buttons now sit at the foot of Data status; the News tab opens on the top stories.', asked: '11 Nov 2026: the Share channel settings. 30 Nov 2026: one on/off per Telegram message type (Telegram feeds).' },
  // RATES (site map 2.12 and 2.13, step 4 of the build order)
  { surface: 'panel.macro.ratecycle', tab: 'Rates \u203a Rates & central banks', hash: '#macro/policy', title: 'The world\'s rate cycle', state: 'moved', date: '2026-12-30', from: 'Rates \u203a Rates & central banks, a fold of its own',
    why: 'Its fold held one sentence and a button. Both are now the first line of the bank summary, where the count of banks hiking and cutting opens the page.', asked: '26 Nov 2026: the rate cycle on the globe said "as of October" (the daily series was added). The pointer itself: no dated request found in the code.' },
  { surface: 'panel.macro.cbfutures', tab: 'Rates \u203a Rates & central banks', hash: '#macro/policy/cbfutures', title: 'What the futures price, 3, 6 and 12 months', state: 'moved', date: '2026-12-30', from: 'Rates \u203a Rates & central banks, a fold of its own',
    why: 'The same figures as the meeting-by-meeting board, drawn as bars. It now opens inside that board as another view of it, and the one thing only it held, each contract\'s four-week move, is in the summary row as "what repriced".', asked: 'No dated request found in the code.' },
  { surface: 'panel.macro.cbcards', tab: 'Rates \u203a Rates & central banks', hash: '#macro/policy/cbcards', title: 'Central banks: the eight cards', state: 'folded', date: '2026-12-30',
    why: 'Two thirds of each card repeats the summary row. The part only the cards held, the 10-year yield after inflation, is now the last column of the summary; the cards stay under Reference.', asked: 'No dated request found in the code.' },
  { surface: 'panel.macro.speakers', tab: 'Rates \u203a Rates & central banks', hash: '#macro/policy/speakers', title: 'Central-bank speakers this week', state: 'moved', date: '2026-12-30', from: 'Rates \u203a Rates & central banks, a fold of its own',
    why: 'Three thin boards about the same thing, when central bankers speak and what they said, now share one "Central-bank calendar" fold. Today\'s central-bank events are on the line above the summary.', asked: 'No dated request found in the code.' },
  { surface: 'panel.macro.speechdrift', tab: 'Rates \u203a Rates & central banks', hash: '#macro/policy/speechdrift', title: 'Speech drift', state: 'moved', date: '2026-12-30', from: 'Rates \u203a Rates & central banks, a fold of its own',
    why: 'Inside the "Central-bank calendar" fold, under the speakers it scores. With one speech a bank it says little on its own.', asked: '4 Nov 2026: every new central-bank speech scored against the last statement (build list item 4).' },
  { surface: 'panel.macro.fomcstrip', tab: 'Rates \u203a Rates & central banks', hash: '#macro/policy/fomcstrip', title: 'FOMC day, the two windows', state: 'moved', date: '2026-12-30', from: 'Rates \u203a Rates & central banks, a fold of its own',
    why: 'Inside the "Central-bank calendar" fold: it is a calendar of Fed days, and no measured figure is shown on it yet.', asked: 'No dated request found in the code.' },
  { surface: 'panel.macro.cbboard', tab: 'Rates \u203a Rates & central banks', hash: '#macro/policy/cbboard', title: 'Central-bank statements board: the nine cards', state: 'peek', date: '2026-12-30',
    why: 'About 3,000 pixels of generated text stood above the ranking table, which is the answer. The ranking now leads; the cards, one per bank, are one press under it.', asked: '13 Nov 2026: nothing that reads as a trade instruction (the board describes tone only).' },
  { surface: 'panel.macro.curve', tab: 'Rates \u203a Curve & yields', hash: '#macro/rates/curve', title: 'The curve through time', state: 'folded', date: '2026-12-30',
    why: 'The US curve card above it already carries the slopes and the sentence. The history sliders, the coupling card and the month-by-month ridge are reference, one press away, with the reading on the bar.', asked: 'No dated request found in the code.' },
  { surface: 'panel.macro.ratesnight', tab: 'Rates \u203a Curve & yields', hash: '#macro/rates/ratesnight', title: 'Rates overnight: the rows without today\'s print', state: 'peek', date: '2026-12-30',
    why: 'On most mornings six of the eight rows have no fresh print and were drawn dimmed. The rows with one stay; the rest sit under one line that names them and why.', asked: '22 Dec 2026: "the analysis made better and correct, one answer per quantity, every number dated" (the rates read).' },
  { surface: 'panel.macro.fiscalauct', tab: 'Rates \u203a Curve & yields', hash: '#macro/rates/fiscalauct', title: 'Budgets and refundings', state: 'peek', date: '2026-12-30',
    why: 'The auctions now lead the card, with a sentence on how the newest three went. The budget and refunding reads are older documents and fold under them.', asked: 'No dated request found in the code.' },
  // ── site map step 2, Markets > Pair (2026-12-30) ──
  { surface: 'panel.insight.reach', tab: 'Markets \u203a Pair', hash: '#pair', title: 'Level engine', state: 'moved', date: '2026-12-30', from: 'Markets \u203a Insight',
    why: 'It gives the chance of reaching any price, which is a question about one market. On Insight you had to pick the market again; on Pair it opens on the market already chosen, folded under the chart. Insight keeps a line that says where it went.', asked: 'No dated request found in the code. 14 Dec 2026 applies: "How far only, never which way."' },
  { surface: 'tab.pair', tab: 'Markets \u203a Pair', hash: '#pair', title: 'Pair: the Levels list, the headline line, Deep read and More', state: 'moved', date: '2026-12-30', from: 'their own places on Pair',
    why: 'The Levels list repeated the Morning sheet\'s sixteen rows, so the sheet is now the one ladder, beside the chart. The headline line (undated, right about as often as chance), the paid Deep read and the More links are each folded to one line. The forecast lines on the page are now the QLIKE lines, dated on every tag.', asked: '24 Nov 2026: the full market view is tidy, with one level ladder. 26 Nov and 30 Dec 2026: the QLIKE lines are the terminal\'s forecast lines. 29 Dec 2026: news arrows removed.' },
  { surface: 'panel.pair.surprises', tab: 'Markets \u203a Pair', hash: '#pair', title: 'Surprises since the last close', state: 'moved', date: '2026-12-30', from: 'its own line on Pair',
    why: 'Merged with Releases ahead into one fold, "Due and just printed": what is coming and what has just come out are one question.', asked: 'No dated request found in the code.' },
  { surface: 'panel.pair.driveshort', tab: 'Markets \u203a Pair', hash: '#pair', title: 'The desk\'s view (group analysts)', state: 'moved', date: '2026-12-30', from: 'its own fold on Pair',
    why: 'Four panels answered "what drives this" in four vocabularies. The group analysts\' note is now the first block inside What drives this, with its time.', asked: 'No dated request found in the code.' },
  { surface: 'panel.deep.rates', tab: 'Markets \u203a Pair', hash: '#pair', title: 'Rates and the rate gap (on Pair)', state: 'folded', date: '2026-12-30',
    why: 'The same card is in the Deep dive. On Pair it is one line that carries its own headline sentence; one press opens the card.', asked: '29 Dec 2026: the rate gap against price, one pair on one dated chart.' },
  { surface: 'panel.deep.opt', tab: 'Markets \u203a Pair', hash: '#pair', title: 'Options, positioning and lines (on Pair)', state: 'folded', date: '2026-12-30',
    why: 'The same card is in the Deep dive and on the Options tab. On Pair it is one line; one press opens the card.', asked: '4 Nov 2026: options are a lens on positioning, never a signal on their own.' },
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
  // RECORD (site map 2.21, step 8 of the build order). `ovsec` = the Overview section whose fold bar this is (js/terminal/overviewSections.js draws it); `own` = the bar is
  // drawn by the panel's own view (js/terminal/recordBoardView.js), only while no market carries a call.
  { surface: 'panel.ov.week', ovsec: 'desk', tab: 'Record \u203a Calls', hash: '#overview/week', title: 'This week, the weekly strategist', state: 'folded', date: '2026-12-30',
    why: 'No week view has been scored, and on most days none has been written. It stays shut to one line until it has a record; the records table on the same page says so.', asked: '30 Dec 2026, layout decision 6: "This week and The day\'s shape folded until each has a record".' },
  { surface: 'panel.ov.dayshape', ovsec: 'risk', tab: 'Today \u203a Risk & markets', hash: '#overview/dayshape', title: 'The day\'s shape', state: 'folded', date: '2026-12-30',
    why: 'Nothing it has said has been scored yet. It stays shut to one line until it has a record; the records table on Record, Calls says so.', asked: '30 Dec 2026, layout decision 6: "This week and The day\'s shape folded until each has a record".' },
  { surface: 'panel.insight.evidence', tab: 'Record \u203a Calls', hash: '#overview/records', title: 'Evidence week', state: 'moved', date: '2026-12-30', from: 'Markets \u203a Insight',
    why: 'It is the record of what the tests found, and very long when opened; it is not a read of this morning. It now sits in the "Studies and reference" fold at the foot of Record, Calls, and the records table above it carries its 30-day count. Insight keeps a line that says where it went.', asked: '13 Dec 2026: what the Evidence Book banked this week (the board). 30 Dec 2026: "Yes to all six" (change 3: Evidence week to Record).' },
  { surface: 'panel.ov.bookintel', own: true, tab: 'Record \u203a Calls', hash: '#overview/desk', title: 'The calls as a book: five panels that are empty when there is no call', state: 'folded', date: '2026-12-30',
    why: 'The strongest calls, What could go wrong, The calls as one book, What the calls add up to and Book against the tape each said "no call" on a morning with none. With no call they are one line and one press shows them; with a call they draw as before.', asked: '30 Dec 2026, layout decision 8: "empty panels shrink to one line". 13 Nov 2026: The strongest calls stay hidden from the desk login.' },
  { surface: 'panel.ana.risk', own: true, tab: 'Record \u203a Analytics', hash: '#ana/calls', title: 'The calls\' risk: factor risk, the scenario map and the correlation web', state: 'folded', date: '2026-12-30',
    why: 'Three boxes with nothing in them when no market carries a call. They are one line then, and one press shows them; with a call they draw as before.', asked: '30 Dec 2026, layout decision 8: "empty panels shrink to one line".' },
  { surface: 'panel.charts.bookflow', own: true, tab: 'Record \u203a Book & history', hash: '#charts', title: 'The site\'s calls by currency', state: 'folded', date: '2026-12-30',
    why: 'It said "No call either way right now" three times over when no market carries a call. It is one line then, and one press shows it; with a call it draws as before.', asked: '30 Dec 2026, layout decision 8: "empty panels shrink to one line".' },
];
export const TODAY_FOLDS = PANELS.filter(p => p.tab === 'Today' && (p.state === 'folded' || p.state === 'peek'));
/** The fold bars of each Overview section: Today's, and since step 8 the calls' ("This week") and Risk & markets' ("The day's shape"). */
export const OV_FOLDS = { today: TODAY_FOLDS, desk: PANELS.filter(p => p.ovsec === 'desk' && (p.state === 'folded' || p.state === 'peek')), risk: PANELS.filter(p => p.ovsec === 'risk' && (p.state === 'folded' || p.state === 'peek')) };
/** A fold that is not a registered panel is found by its selector (`sel`); the rest by their surface id. */
export const selOf = p => p.sel ?? `.sfc[data-surface="${p.surface}"]`;
export const foldOf = surface => Object.values(OV_FOLDS).flat().find(p => p.surface === surface) ?? null;
/** Is this panel shut now? stored = { [surface]: 'open' | 'shut' } (the reader's own choice, kept per browser); with no choice a listed panel starts shut. */
export const isShut = (surface, stored = {}) => !!foldOf(surface) && stored?.[surface] !== 'open';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WORD = { folded: 'folded', peek: 'shortened', moved: 'moved', retired: 'retired' };
/** The bar a folded panel carries: its name, why it is folded, and the button. */
export function barHtml(p, shut) {
  return `<button type="button" class="ovs-foldbar" data-ovs-fold="${esc(p.surface)}" aria-expanded="${!shut}" title="${esc(`${WORD[p.state]} on ${p.date}: ${p.why}`)}"><span class="ovs-foldt">${shut ? '\u25B8' : '\u25BE'} ${esc(p.title)}</span><span class="ovs-foldw">${shut ? esc(p.state === 'peek' ? 'first lines only' : 'folded') : ''}</span><span class="ovs-foldb">${shut ? (p.state === 'peek' ? 'show all' : 'open') : 'fold'}</span></button>`;
}
/** The Access page's list: every panel that was folded, moved or retired, with the date, the reason and the request it came from. */
// The Access page's list is grouped by tab, in the order of the tab bar (2026-12-30: it holds about forty rows). Every row keeps its date, its reason and the request it came from.
export const TAB_ORDER = ['Today', 'Currencies', 'Markets', 'Rates', 'Macro', 'Calendar & News', 'Options', 'Record', 'More'];
export const topTab = p => String(p.tab ?? '').split(' \u203a ')[0];
const dayOf = d => { const t = Date.parse(`${d}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : String(d); };
/** [[tab, rows]] in tab-bar order; a tab not in the bar comes last. Inside a tab the rows keep the order they were written in. */
export function groupByTab(panels = PANELS) {
  const m = new Map(); for (const p of panels) { const k = topTab(p); if (!m.has(k)) m.set(k, []); m.get(k).push(p); }
  const at = k => { const i = TAB_ORDER.indexOf(k); return i < 0 ? TAB_ORDER.length : i; };
  return [...m].sort((a, b) => at(a[0]) - at(b[0]));
}
export function listHtml(panels = PANELS) {
  const where = p => { const sub = String(p.tab ?? '').split(' \u203a ').slice(1).join(' \u203a '); return `${sub ? esc(sub) : 'the tab\'s first page'}${p.from ? `, from ${esc(p.from)}` : ''}`; };
  const row = p => `<tr><td><b>${esc(p.title)}</b><br><span class="muted">${where(p)}</span></td><td><span class="chip">${esc(WORD[p.state])}</span><br><span class="muted">${esc(dayOf(p.date))}</span></td><td>${esc(p.why)}</td><td class="muted">${esc(p.asked)}</td><td><a href="desk-terminal.html${esc(p.hash)}" target="_blank" rel="noopener">open it</a></td></tr>`;
  const retired = panels.filter(p => p.state === 'retired'), groups = groupByTab(panels);
  const tally = ps => ['folded', 'peek', 'moved', 'retired'].map(s => [WORD[s], ps.filter(p => p.state === s).length]).filter(([, n]) => n).map(([w, n]) => `${n} ${w}`).join(', ');
  const slug = k => `fold-${k.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  return `<p class="sub">Nothing here is deleted. A folded panel is still on its tab, one press away. A moved panel is on another tab. A retired panel is off every tab and opens only from this list.${retired.length ? '' : ' <b>No panel has been retired yet.</b>'}</p>
<p class="fold-nav"><b>${panels.length} panels</b> (${tally(panels)}), by the tab each is on now: ${groups.map(([k, ps]) => `<a href="#${slug(k)}">${esc(k)} <span class="muted">${ps.length}</span></a>`).join('')}</p>
${groups.map(([k, ps]) => `<details class="fold-g" id="${slug(k)}" open><summary><b>${esc(k)}</b><span class="muted">${ps.length} ${ps.length === 1 ? 'panel' : 'panels'}: ${tally(ps)}</span></summary>
<table class="fold-t"><thead><tr><th>Panel, and where on the tab</th><th>What happened</th><th>Why</th><th>The request it came from</th><th></th></tr></thead><tbody>${ps.map(row).join('')}</tbody></table></details>`).join('')}`;
}
