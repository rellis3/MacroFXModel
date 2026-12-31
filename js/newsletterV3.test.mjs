// Tests for the V3 daily.   node js/newsletterV3.test.mjs
import { buildNewsletterV3, releaseNewsletterV3 } from './newsletterV3.js';
import { buildNewsletter } from './newsletter.js';
const buildNewsletterV2 = n => buildNewsletter({ ...n, layout: 'v2' });   // the layout V3 builds on (the V2 wrapper module was retired 2026-12-31)
import { todayTables } from './newsletterTables.js';
import { ASSETS, EVENING, NOW } from './morningTape.fixture.mjs';
let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };
const t = (h, m) => Date.UTC(2026, 9, 29, h, m), nowMs = t(7, 0), esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const events = [{ ms: t(12, 30), ccy: 'USD', event: 'Advance GDP q/q', impact: 'high' }, { ms: t(13, 15), ccy: 'EUR', event: 'ECB rate decision', impact: 'high' }];
const assets = [{ key: 'EURUSD', label: 'EUR/USD', price: '1.11', d1: 0.24, used: 0.48, hlMed: 0.5 }, { key: 'GOLD', label: 'Gold', price: '4026', d1: -0.71, used: 0.86 }, { key: 'DE30', label: 'DAX', price: '25729', d1: 0.45, hlMed: 1.27 }];
const input = { changes: [{ key: 'us10y', last: 4.99, d1: -1, lastDate: '2026-10-27' }, { key: 'vix', last: 17.5, d1: -0.87, lastDate: '2026-10-29' }], creditSpreads: [{ label: 'High-yield (junk) companies', bp: 318, d1: -12 }], fedPath: { hike: 90, hikeWeekAgo: 95, ref: '2026-12-16', asOf: '2026-10-26' }, strengths: [{ ccy: 'USD', score: -0.06 }, { ccy: 'CAD', score: 0.41 }], cb: [{ ccy: 'USD', bank: 'FOMC', regime: 'HAWKISH', trend: 'more hawkish' }], surprise: [{ ccy: 'USD', score: 0.5, stale: false }], assets, asia: { EURUSD: { band: 'wide', atr: 0.41, cutHigh: 0.35, netPct: -0.17 }, GOLD: { band: 'narrow', atr: 0.1, cutHigh: 0.34, netPct: 0.02 } }, events, nowMs, isoDate: '2026-10-29' };
const T = todayTables(input, esc);
console.log('the three tables');
ok('the backdrop rows carry the level, the day move and what it measures, and say when a row is dated earlier', /US 10-year yield<\/td><td class="v">4\.99% <small>as of 10-27<\/small><\/td><td class="m">−1bp<\/td><td class="w">What the government pays/.test(T.globalHtml) && /Junk-bond spread<\/td><td class="v">318bp<\/td><td class="m">−12bp</.test(T.globalHtml) && !/VIX<\/td><td class="v">17\.5 <small/.test(T.globalHtml));
ok('Fed odds are market-implied with their date and the change on the week', /Fed hike odds<\/td><td class="v">90%<\/td><td class="m">−5pp on the week<\/td><td class="w">Chance priced for a hike by 2026-12-16\. Market-implied, as of 2026-10-26\./.test(T.globalHtml));
ok('the currency table ranks by score and says what the score is', T.countryHtml.indexOf('1. CAD') < T.countryHtml.indexOf('2. USD') && /Fed hawkish, more hawkish/.test(T.countryHtml) && /Advance GDP q\/q 12:30/.test(T.countryHtml) && /average one-day move against the others/.test(T.countryHtml));
ok('the pair table shows the move, the share of a normal day used, Asia in a word and what each market waits on', /EUR\/USD<small>1\.11<\/small><\/td><td class="m"><b class="up3">\+0\.24%<\/b><\/td><td class="u">.*48%<\/td><td class="m">wide, −0\.2%<\/td><td class="w">Advance GDP q\/q 12:30/.test(T.pairsHtml) && /quiet<\/td>/.test(T.pairsHtml) && /DAX.*35%/.test(T.pairsHtml) && /DAX[\s\S]*?ECB rate decision 13:15/.test(T.pairsHtml));
ok('nothing is invented when a feed is missing: no rows, no empty table', todayTables({ nowMs, isoDate: '2026-10-29' }, esc).globalHtml === '' && todayTables({ nowMs }, esc).pairsHtml === '');
console.log('the V3 issue');
const v3 = buildNewsletterV3({ date: 'Thursday 29 October 2026', isoDate: '2026-10-29', ...input, regimeWord: 'MIXED' }), v2 = buildNewsletterV2({ date: 'Thursday 29 October 2026', isoDate: '2026-10-29', ...input, regimeWord: 'MIXED' });
ok('V3 is tagged and opens with the Today opening, then the today pages, then the backdrop', /V3 draft/.test(v3.html) && /class="hd"/.test(v3.html) && v3.html.indexOf('The state of the levels today') > v3.html.indexOf('class="hd"') && v3.html.indexOf('Pair by pair, today') > v3.html.indexOf('The state of the levels today'));
ok('V3 leaves out the reading and the four-explanations exhibits (they belong to the weekly); the chain and the data checks stay as the backdrop', !/Exhibit 2 · why it might be happening|Four ways to read the same move/.test(v3.html));
ok('V2 is unchanged by V3: no today tables, still tagged V2', !/The state of the levels today/.test(v2.html) && /V2 draft/.test(v2.html));
ok('the weekly never takes the V3 layout', !/The state of the levels today/.test(buildNewsletterV3({ date: 'x', isoDate: '2026-10-29', edition: 'weekly', ...input }).html));
console.log('the released daily');
{ const rel = releaseNewsletterV3({ date: 'Thursday 29 October 2026', isoDate: '2026-10-29', ...input, regimeWord: 'MIXED' }), wk = releaseNewsletterV3({ date: 'x', isoDate: '2026-10-29', edition: 'weekly', ...input });
  ok('the release carries no draft tag and still opens with the Today layout', !/V3 draft|V2 draft/.test(rel.html) && /The state of the levels today/.test(rel.html));
  ok('the email subject and preview come from the Today opening, not the 20-day story', rel.subject.length > 0 && rel.subject.length <= 78 && /^(Credit|Asia|Yields|Gold|Asia stays)/.test(rel.subject) && !/20 days/.test(rel.subject) && rel.preheader.length > 20, rel.subject + ' | ' + rel.preheader);
  ok('the page title is that subject', rel.html.includes('<title>' + esc(rel.subject) + '</title>'), rel.subject);
  ok('a weekly built through the release function is not a V3 page', !/The state of the levels today/.test(wk.html)); }
console.log('late in the day');
{ const late = releaseNewsletterV3({ date: 'Thursday 29 October 2026', isoDate: '2026-10-29', ...input, events: [], pastEvents: events, nowMs: t(18, 36), regimeWord: 'MIXED' });
  ok('releases that already landed come in as past events: still an ECB day, not a quiet one', /ECB day/.test(late.html) && !/Quiet day/.test(late.html)); }
console.log('the opening written with the brief');
{ const op = { headline: 'Borrowing costs slip but the Nasdaq still sags as the ECB waits', lede: 'The US 10-year yield eased 1bp to 4.99%, and junk-bond spreads tightened 12bp, so lenders are a little less nervous. The ECB decides at 13:15 UK time.' };
  const mk = (extra) => releaseNewsletterV3({ date: 'Thursday 29 October 2026', isoDate: '2026-10-29', ...input, nowMs: t(9, 0), regimeWord: 'MIXED', ...extra });
  const w = mk({ brief: { opening: op }, generatedAt: new Date(t(8, 12)).toISOString() });
  ok('a brief from today supplies the headline, the lede and the subject, and says when it was written', /Borrowing costs slip/.test(w.html) && /junk-bond spreads tightened 12bp/.test(w.html) && /^Borrowing costs slip/.test(w.subject) && /written with this morning/.test(w.html) && /08:12 UK time/.test(w.html), w.subject);
  ok('the clock and the board stay rule-built', /On the clock/.test(w.html) && /JUNK SPREAD|Junk spread/i.test(w.html));
  const old = mk({ brief: { opening: op }, generatedAt: new Date(t(8, 12) - 864e5).toISOString() });
  ok('a brief from yesterday is ignored and the rule-built opening stands', !/Borrowing costs slip/.test(old.html) && !/written with this morning/.test(old.html)); }
console.log('from the desk (owner 2026-12-06: human, argues a little, never a signal)');
{ const fromDesk = { title: 'Lenders relax, but the Nasdaq is not listening', paras: ['The thing that matters this morning is credit.', 'The case for it is in the bond market.', 'The case against us is the Nasdaq, and a wider spread by 13:15 would prove us wrong.'] };
  const mk = (extra) => releaseNewsletterV3({ date: 'Thursday 29 October 2026', isoDate: '2026-10-29', ...input, nowMs: t(9, 0), regimeWord: 'MIXED', ...extra });
  const w = mk({ brief: { fromDesk }, generatedAt: new Date(t(8, 12)).toISOString() });
  ok('a column from today is on the front page and in the text, labelled as a view and not advice', /From the desk/.test(w.html) && /Lenders relax, but the Nasdaq is not listening/.test(w.html) && /Analysis, not advice/.test(w.html) && /FROM THE DESK: Lenders relax/.test(w.text));
  ok('a column that advises is not printed even if it was stored', !/From the desk/.test(mk({ brief: { fromDesk: { ...fromDesk, paras: [...fromDesk.paras, 'We would buy this dip.'] } }, generatedAt: new Date(t(8, 12)).toISOString() }).html));
  ok('a column from yesterday is not printed', !/From the desk/.test(mk({ brief: { fromDesk }, generatedAt: new Date(t(8, 12) - 864e5).toISOString() }).html)); }
console.log('the morning tape, 5-6 Nov 2026 (yesterday and overnight, in normal days)');
{ const Tt = todayTables({ assets: ASSETS, events: [], nowMs: NOW, isoDate: '2026-11-06' }, esc).pairsHtml;
  ok("the Nasdaq cell carries Thursday's full day with its multiple, then the overnight, then where it sits in Thursday's range", /Nasdaq<small>26883\.3<\/small><\/td><td class="m"><b class="dn3">Thu −7\.03%<\/b> <small>\(4\.1×\)<\/small><br><small>since close <span class="up3">\+1\.33%<\/span> \(0\.8×\)<\/small><br><small>21% of Thu's range, bottom third<\/small><\/td>/.test(Tt), (Tt.match(/Nasdaq<small>[^]*?<\/td><td class="m">[^]*?<\/td>/) ?? [''])[0]);
  ok('the S&P with no live price shows the full day alone and where it closed', /S&amp;P 500<small><\/small><\/td><td class="m"><b class="dn3">Thu −4\.90%<\/b> <small>\(3\.6×\)<\/small><br><small>closed at 6% of Thu's range, bottom third<\/small><\/td>/.test(Tt));
  ok('AUD/USD says it is below Thursday\'s low', /AUD\/USD[^]*?below Thu's low/.test(Tt));
  ok('the footnote says what × means, the stress caveat and what each line is', /× = the move divided by the market's forecast median day range \(high to low\)/.test(Tt) && /runs narrow in stress/.test(Tt) && /Thu: that market's last full day, close to close/.test(Tt) && /Since the close: the live price against that close/.test(Tt));
  const iss = releaseNewsletterV3({ date: 'Friday 6 November 2026', isoDate: '2026-11-06', assets: ASSETS, events: [], nowMs: NOW, regimeWord: 'MIXED' });
  ok('the issue opens with yesterday in one line, labelled as the full day', /Yesterday in one line, the last full day<\/span><b>Thursday's full day: Nasdaq −7\.0% \(4\.1× a normal day\), S&amp;P 500 −4\.9% \(3\.6×\), AUD\/USD −1\.1% \(1\.7×\)<\/b>/.test(iss.html) && iss.html.indexOf('Yesterday in one line') < iss.html.indexOf('class="hd"'));
  ok('the plain text carries the yesterday line and every move as a pair with multiples', /YESTERDAY: Thursday's full day: Nasdaq −7\.0% \(4\.1× a normal day\)/.test(iss.text) && /- Nasdaq: Thu −7\.03% \(4\.1×\) · \+1\.33% \(0\.8×\) since Thu's close · 21% of Thu's range, bottom third/.test(iss.text) && iss.text.indexOf('- Nasdaq:') < iss.text.indexOf('- S&P 500:'), (iss.text.match(/MOVES[^]*?\n\n/) ?? [''])[0]);
  ok('the preview line leads with yesterday', /^Thursday's full day: Nasdaq −7\.0%/.test(iss.preheader), iss.preheader);
  const ev = releaseNewsletterV3({ date: 'Friday 6 November 2026', isoDate: '2026-11-06', assets: ASSETS, evening: EVENING, events: [], nowMs: NOW, regimeWord: 'MIXED' });
  ok("with last night's evening edition stored, its headline is the line and the sizes follow", /Yesterday in one line, from last night's evening edition<\/span><b>Thursday, from last night's evening edition: The Nasdaq's worst day in years, and the dollar bid<\/b> Thursday's full day: Nasdaq −7\.0%/.test(ev.html.replace(/&#39;/g, "'")), (ev.html.match(/class="mo yd"[^]*?<\/p>/) ?? [''])[0]); }
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
if (failures) process.exit(1);
