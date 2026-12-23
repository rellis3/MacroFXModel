/* js/terminal/loadFail.js: a read that failed says so, with the time, instead of leaving a blank or an empty table (2026-12-23).
 *   loadFail.failed(answer)            true when an answer is missing, { ok: false } or carries an error (an owner-only refusal is not a failure)
 *   loadFail.text('COT table')         "COT table: could not load (09:14 London)."
 *   loadFail.html('COT table', why)    the same as a quiet card line, marked data-load-failed for the page checks
 * A CLASSIC script like callOfRecord.js (loaded in <head> of desk-terminal.html, so the page script can use it); modules and tests side-effect import it.
 * The clock is read when the sentence is written: the time the reader sees is the time of the failed read. Tested in loadFail.test.mjs.
 */
(function () {
  'use strict';
  var g = typeof globalThis !== 'undefined' ? globalThis : window;
  if (g.loadFail) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
  var plain = function (why) { var w = why && why.message ? why.message : why; return typeof w === 'string' ? w : ''; };
  function ownerOnly(a) { return !!(a && /^owner only$/i.test(plain(a.error))); }
  function failed(a) { return !ownerOnly(a) && (a == null || a.ok === false || !!a.error || a.status === 'error'); }
  function text(what, now) { return what + ': could not load (' + fmt.format(now == null ? Date.now() : now) + ' London).'; }
  function html(what, why, opts) {
    opts = opts || {};
    var w = plain(why && why.error !== undefined ? why.error : why);
    var body = '<span data-load-failed="' + esc(what) + '" title="' + esc(w) + '"><b class="gold">' + esc(text(what, opts.now)) + '</b> <span class="muted">It is asked for again when the page refreshes.</span></span>';
    return opts.inline ? body : '<div class="card" role="status">' + body + '</div>';
  }
  g.loadFail = { failed: failed, ownerOnly: ownerOnly, text: text, html: html };
})();
