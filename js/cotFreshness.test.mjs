// Tests for js/cotFreshness.js.   node js/cotFreshness.test.mjs
import { expectedReportDate, cotCacheIsStale, reportWeekTuesday, reportCovers, makeSourceProbe, weeklyRows, releaseAt } from './cotFreshness.js';
let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };
const t = s => Date.parse(s);

ok('on the weekend after a Friday release the expected report is that week\'s Tuesday', expectedReportDate(t('2026-10-24T08:00:00Z')) === '2026-10-20');
ok('on Friday before the release the previous Tuesday is still the newest', expectedReportDate(t('2026-10-23T18:00:00Z')) === '2026-10-13');
ok('on Friday after the release the new Tuesday is expected', expectedReportDate(t('2026-10-23T21:30:00Z')) === '2026-10-20');
ok('midweek it is still the Tuesday of last Friday\'s release', expectedReportDate(t('2026-10-21T12:00:00Z')) === '2026-10-13' && expectedReportDate(t('2026-10-27T12:00:00Z')) === '2026-10-20');
ok('across a winter-time Friday the release hour still holds', expectedReportDate(t('2026-11-06T20:45:00Z')) === '2026-10-27' && expectedReportDate(t('2026-11-06T21:05:00Z')) === '2026-11-03');
const stale = { cachedReportDate: '2026-10-13', cachedAtMs: t('2026-10-20T10:00:00Z'), nowMs: t('2026-10-24T08:00:00Z') };
ok('a cache holding last week\'s report is stale once the new one is out', cotCacheIsStale(stale) === true);
ok('a cache holding the newest report is not stale', cotCacheIsStale({ ...stale, cachedReportDate: '2026-10-20' }) === false);
ok('a cache refreshed minutes ago is left alone even if the new report is late (holiday)', cotCacheIsStale({ ...stale, cachedAtMs: t('2026-10-24T07:30:00Z') }) === false);
ok('with no report date cached the old rule applies', cotCacheIsStale({ ...stale, cachedReportDate: null }) === false);
// Holiday weeks, Dec 2026: the CFTC dated reports Mon 14, Wed 16 and Mon 21, and published the last on Wed 23 Dec.
const xmas = { cachedReportDate: '2026-12-16', cachedAtMs: t('2026-12-19T10:00:00Z'), nowMs: t('2026-12-25T08:00:00Z') };
ok('the source decides: a Monday report out early makes our copy stale at once', cotCacheIsStale({ ...xmas, sourceReportDate: '2026-12-21' }) === true);
ok('when we hold the source\'s newest we do not refetch, even after the usual Friday', cotCacheIsStale({ ...xmas, cachedReportDate: '2026-12-21', nowMs: t('2026-12-26T08:00:00Z'), sourceReportDate: '2026-12-21' }) === false);
ok('source unknown, Christmas Day a Friday: nothing was published, the Monday report is still the newest due', cotCacheIsStale({ ...xmas, cachedReportDate: '2026-12-21', nowMs: t('2026-12-26T08:00:00Z') }) === false);
ok('source unknown, an ordinary week: after the Friday slot the Wednesday report is due, so the Monday one is behind', cotCacheIsStale({ cachedReportDate: '2027-01-11', cachedAtMs: t('2027-01-14T08:00:00Z'), nowMs: t('2027-01-16T08:00:00Z') }) === true);
ok('source unknown: before the Friday slot the Monday report is the newest due', cotCacheIsStale({ ...xmas, cachedReportDate: '2026-12-21', nowMs: t('2026-12-24T08:00:00Z') }) === false);
ok('a market whose fetch failed is retried after three hours', cotCacheIsStale({ ...xmas, cachedReportDate: '2026-12-21', sourceReportDate: '2026-12-21', carried: true }) === true);
ok('report weeks', reportWeekTuesday('2026-12-21') === '2026-12-22' && reportWeekTuesday('2026-12-16') === '2026-12-15' && reportCovers('2026-11-23', '2026-11-24') && !reportCovers('2026-11-17', '2026-11-24'));
// TWICE A WEEK from the report of Mon 14 Dec 2026: Monday's positions out Wednesday, Wednesday's out Friday
ok('before the first Wednesday release the weekly Tuesday is still expected', expectedReportDate(t('2026-12-16T12:00:00Z')) === '2026-12-08');
ok('after the first Wednesday release: the Monday report', expectedReportDate(t('2026-12-16T21:30:00Z')) === '2026-12-14');
ok('after the Friday release: the Wednesday report', expectedReportDate(t('2026-12-18T21:30:00Z')) === '2026-12-16');
ok('over the weekend and to Wednesday evening it stays the Wednesday report', expectedReportDate(t('2026-12-23T12:00:00Z')) === '2026-12-16');
ok('twice a week: only the same report or a newer one covers', reportCovers('2026-12-21', '2026-12-21') && !reportCovers('2026-12-16', '2026-12-21'));
ok('release: Monday report on Wednesday, Wednesday report on Friday', releaseAt('2026-12-21') === '2026-12-23T20:30:00.000Z' && releaseAt('2026-12-16') === '2026-12-18T20:30:00.000Z' && releaseAt('2026-12-08') === '2026-12-11T20:30:00.000Z');
{ const ds = ['2026-12-21', '2026-12-16', '2026-12-14', '2026-12-08', '2026-12-01', '2026-11-24'], w = weeklyRows(ds.map(date => ({ date })), r => r.date).map(r => r.date);
  ok('history keeps one report a week behind the newest', JSON.stringify(w) === JSON.stringify(['2026-12-21', '2026-12-16', '2026-12-08', '2026-12-01', '2026-11-24']), JSON.stringify(w));
  const w2 = weeklyRows(['2026-12-23', ...ds].map(date => ({ date })), r => r.date, { keep: 3 }).map(r => r.date);
  ok('a Wednesday newest: the Monday of its week steps aside; keep limits the rows', JSON.stringify(w2) === JSON.stringify(['2026-12-23', '2026-12-16', '2026-12-08']), JSON.stringify(w2)); }
{ let n = 0; const p = makeSourceProbe(async () => { n++; return ['2026-12-21', '2026-12-16']; });
  ok('the probe takes the older dataset and asks once an hour', await p(1e12) === '2026-12-16' && await p(1e12 + 6e4) === '2026-12-16' && n === 1);
  ok('a failed probe says it does not know', await makeSourceProbe(async () => { throw new Error('x'); })(1e12) === null && await makeSourceProbe(async () => ['2026-12-21', null])(1e12) === null); }
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
