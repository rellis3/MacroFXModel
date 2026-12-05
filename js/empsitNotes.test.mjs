// The notes in the BLS jobs release (js/empsitNotes.js): BLS's boxed notices, one-off effects, the revisions paragraph.
//   node --test js/empsitNotes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseEmpsit, notesLine } from './empsitNotes.js';

const nov2024 = fs.readFileSync(new URL('./fixtures/empsit_2024-11-01.txt', import.meta.url), 'utf8');

test('the October 2024 report: hurricanes boxed, the Boeing strike named as an effect, the revisions read', () => {
  const n = parseEmpsit(nov2024);
  assert.equal(n.releaseDate, '2024-11-01'); assert.equal(n.month, '2024-10');
  assert.match(n.headline, /essentially unchanged in October \(\+12,000\)/);
  assert.ok(n.boxes.some(b => b.title === 'Hurricanes Helene and Milton' && b.tags.includes('weather')));
  assert.ok(n.effects.some(e => e.tags.includes('strike') && /strike activity/.test(e.text)));
  assert.equal(n.effects.filter(e => /^Employment declined in manufacturing due to strike activity/.test(e.text)).length, 1, 'the same sentence once');
  assert.equal(n.revision.combinedK, -112);
  assert.deepEqual([n.distortion, n.method], [true, false]);
  assert.match(notesLine(n), /^Hurricanes Helene and Milton.*strike activity/);
});

test('a plain month: no notes, the revisions still read', () => {
  const t = `Transmission of material in this news release is embargoed until  USDL-26-1632
8:30 a.m. (ET) Friday, November 6, 2026

                            THE EMPLOYMENT SITUATION - OCTOBER 2026


Total nonfarm payroll employment rose by 165,000 in October, and the unemployment rate changed
little at 4.1 percent, the U.S. Bureau of Labor Statistics reported today.

The change in total nonfarm payroll employment for August was revised up by 53,000, from +133,000 to
+186,000, and the change for September was revised up by 31,000, from +29,000 to +60,000. With these
revisions, employment in August and September combined is 84,000 higher than previously reported.
(Monthly revisions result from additional reports received from businesses.)`;
  const n = parseEmpsit(t);
  assert.deepEqual([n.releaseDate, n.month, n.revision.combinedK, n.distortion, n.method, n.boxes.length], ['2026-11-06', '2026-10', 84, false, false, 0]);
  assert.ok(!/Monthly revisions result/.test(n.revision.text));
  assert.equal(notesLine(n), null);
});

test('the older wording: "(EDT)" in the embargo line and "were ... less than previously reported"', () => {
  const n = parseEmpsit(`8:30 a.m. (EDT) Friday, October 6, 2017

THE EMPLOYMENT SITUATION -- SEPTEMBER 2017

The change in total nonfarm payroll employment for July was revised down from +189,000 to +138,000, and the change for August was revised up from +156,000 to +169,000. With these revisions, employment gains in July and August combined were 38,000 less than previously reported.`);
  assert.deepEqual([n.releaseDate, n.month, n.revision.combinedK], ['2017-10-06', '2017-09', -38]);
});

test('the yearly population-controls note is not census hiring; a drawn box line is not an effect', async () => {
  const { parseEmpsit } = await import('./empsitNotes.js');
  const txt = (body) => `<pre>Transmission of material in this release is embargoed until 8:30 a.m. (ET) Friday, February 7, 2020\n\nTHE EMPLOYMENT SITUATION -- JANUARY 2020\n\n${body}\n</pre>`;
  assert.equal(parseEmpsit(txt('Each year, the Census Bureau updates the estimates to reflect new information and assumptions about the growth of the population during the decade.')).distortion, false);
  assert.deepEqual(parseEmpsit(txt('Federal employment increased by 8,000, reflecting the hiring of 7,000 temporary workers for the 2020 Census.')).tags, ['census']);
  assert.equal(parseEmpsit(txt('Our analysis suggests that Hurricane Sandy did not | |substantively impact the national employment estimates.')).effects.length, 0);
});
