// js/terminal/leansOff.js: THE ONE SWITCH for the up/down leans and calls on the main pages. Owner, 2027-01-01 (plans/OWNER_DECISIONS.md): they are off Today, Pair, Assets, World
// and Changed, and live in Record, still scored each day. Nothing is deleted: turning this on puts every one of them back where it was. A lean earns its way back by its
// forward record, and the change is made here, in one place. How far a market moves, and what drives it, are not leans: those stay.
// Pure apart from the one flag the page's own script reads (globalThis.deskLeansOn). Tested in leansOff.test.mjs.
let on = false;
/** Do the main pages print up/down leans and calls? */
export const leansOn = () => on;
/** For the tests, and for the day a lean earns its place back. */
export const setLeans = v => { on = !!v; };
/** A list of what-changed items without the desk's own opinions (a card's lean, the desk run's currency read). */
export const withoutLeans = items => (on ? items : (items ?? []).filter(x => x.kind !== 'card' && x.kind !== 'bias'));
globalThis.deskLeansOn = leansOn;
