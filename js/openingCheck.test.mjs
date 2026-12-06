import { checkOpening, briefOpening, checkFromDesk, briefFromDesk, fromDeskIsSafe } from './openingCheck.js';
let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };
const facts = 'US 10-year 4.99% (-1bp on the day). Junk spread 314bp (-4bp). Nasdaq -0.17%. VIX 16.9 (-0.6). Gold 4006.82. ECB decision 13:15. Yield change 0.27 from 4.72 to 4.99.';
const good = { headline: 'Borrowing costs slip but the Nasdaq still sags as the ECB waits', lede: 'The US 10-year yield eased 1bp to 4.99%, and junk-bond spreads tightened 4bp to 314bp, so lenders are a little less nervous. The Nasdaq still fell 0.17% and the VIX dropped 0.6 points to 16.9. The ECB decides at 13:15 UK time, so the middle of the day is the part to watch.' };
console.log('the check');
ok('a clean opening whose figures are all in the data passes', checkOpening(good, facts).ok);
ok('a figure that is not in the data is rejected and named', (r => !r.ok && /7\.5/.test(r.reason))(checkOpening({ ...good, lede: good.lede.replace('0.17%', '7.5%') }, facts)));
ok('a forecast is rejected', !checkOpening({ ...good, lede: good.lede + ' The Nasdaq will rise tomorrow.' }, facts).ok);
ok('a rounded figure still passes, and so does a yield in percent quoted in basis points', checkOpening({ ...good, lede: good.lede.replace('1bp', '1bp').replace('0.17%', '0.2%') }, facts).ok && checkOpening({ ...good, lede: good.lede + ' The move was 27bp over the period.' }, facts).ok);
ok('times, years and small counts are not treated as figures', checkOpening({ ...good, lede: good.lede + ' Three releases land in 2026 by 14:45.' }, facts).ok);
ok('too short or missing is rejected', !checkOpening({ headline: 'Short', lede: 'x' }, facts).ok && !checkOpening(null, facts).ok);
console.log('the saved opening');
const brief = { opening: good }, at = Date.UTC(2026, 9, 29, 8, 12);
ok('the same UK day gives the opening and the time it was written', (b => b && b.headline === good.headline && b.writtenAt === '08:12')(briefOpening({ brief, generatedAt: new Date(at).toISOString(), nowMs: Date.UTC(2026, 9, 29, 14, 30) })));
ok('a brief from yesterday is not used', briefOpening({ brief, generatedAt: new Date(at - 864e5).toISOString(), nowMs: Date.UTC(2026, 9, 29, 14, 30) }) === null);
ok('no opening in the brief gives null', briefOpening({ brief: {}, generatedAt: new Date(at).toISOString(), nowMs: at }) === null);
console.log('from the desk');
const fd = { title: 'Lenders relax, but the Nasdaq is not listening', paras: [
  'The thing that matters this morning is credit, not the Nasdaq. Junk-bond spreads tightened 4bp to 314bp, which says the people lending to the weakest companies are getting a little more comfortable, and that is usually the market to believe first.',
  'The case for that reading is in the bond market too. The US 10-year yield eased 1bp to 4.99%, so the cost of money is not the thing doing the damage today. The VIX dropped 0.6 points to 16.9, which fits lenders, not the headline index, setting the tone.',
  'The case against us is simple: the Nasdaq still fell 0.17%, and growth stocks are where nerves usually show first. If spreads widen back out by the time the ECB decides at 13:15, our explanation is wrong and the softness in tech was the real message.',
  'So which market is telling the truth this morning, the lenders or the shareholders? That is the question we would want answered before reading much into either.',
] };
ok('a human-voiced column whose figures are in the data passes', (r => r.ok || console.log(r))(checkFromDesk(fd, facts)));
ok('telling the reader to trade is rejected', !checkFromDesk({ ...fd, paras: [...fd.paras.slice(0, 3), 'We would buy the dip here and go long into the ECB.'] }, facts).ok);
ok('a level to act at is rejected', !fromDeskIsSafe('A stop-loss below 4.90% makes sense.') && !fromDeskIsSafe('This is a clean trade setup.') && !fromDeskIsSafe('You should hedge before 13:15.'));
ok('market vocabulary is not mistaken for advice', fromDeskIsSafe('The long end of the curve barely moved, in short, and the inflation target is unchanged.') && fromDeskIsSafe('Speculators are positioned for a cut.'));
ok('an invented figure is rejected', !checkFromDesk({ ...fd, paras: [fd.paras[0].replace('314bp', '355bp'), ...fd.paras.slice(1)] }, facts).ok);
ok('too few paragraphs is rejected', !checkFromDesk({ title: fd.title, paras: fd.paras.slice(0, 2) }, facts).ok);
ok('the saved column is used on the same UK day only', (b => b && b.writtenAt === '08:12')(briefFromDesk({ brief: { fromDesk: fd }, generatedAt: new Date(at).toISOString(), nowMs: Date.UTC(2026, 9, 29, 14, 30) })) && briefFromDesk({ brief: { fromDesk: fd }, generatedAt: new Date(at - 864e5).toISOString(), nowMs: Date.UTC(2026, 9, 29, 14, 30) }) === null);
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
