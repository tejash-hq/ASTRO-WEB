import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePranaPeriods,
  computeSookshmaPeriods,
  computeVimshottariDasha,
  findDashaPathForDate,
  formatDdmmyyyyInput,
  formatWindowDurationDays,
  getDivisionalRasi,
  MS_PER_DAY,
  parseDdmmyyyyDate,
} from './ephemeris';
import { DASHA_SEQUENCE, VARGA_OPTIONS } from '../data/astrologyData';

test('All 14 Parashari Divisional Charts (Vargas) match exact BPHS sign placements', () => {
  assert.equal(VARGA_OPTIONS.length, 14);
  assert.equal(VARGA_OPTIONS[0].id, 'D1');

  // Test vector 1: 12° Aries (odd, movable, fire -> rasi=0, deg=12)
  assert.equal(getDivisionalRasi(12, 'D1'), 0); // Aries
  assert.equal(getDivisionalRasi(12, 'D2'), 4); // Leo (0-15° odd)
  assert.equal(getDivisionalRasi(18, 'D2'), 3); // Cancer (15-30° odd)
  assert.equal(getDivisionalRasi(30 + 12, 'D2'), 3); // Cancer (0-15° even Taurus)
  assert.equal(getDivisionalRasi(30 + 18, 'D2'), 4); // Leo (15-30° even Taurus)

  // D3 Drekkana: 12° Aries -> 2nd decan -> Leo (4); 25° Aries -> 3rd decan -> Sagittarius (8)
  assert.equal(getDivisionalRasi(12, 'D3'), 4);
  assert.equal(getDivisionalRasi(25, 'D3'), 8);

  // D4 Chaturthamsa: 12° Aries -> part 1 (7.5-15°) -> Cancer (3)
  assert.equal(getDivisionalRasi(12, 'D4'), 3);
  assert.equal(getDivisionalRasi(23, 'D4'), 9); // part 3 -> Capricorn (9)

  // D7 Saptamsa: odd starts from same sign; even starts from 7th
  assert.equal(getDivisionalRasi(5, 'D7'), 1); // Aries part 1 -> Taurus (1)
  assert.equal(getDivisionalRasi(30 + 1, 'D7'), 7); // Taurus (even) part 0 -> Scorpio (7)

  // D9 Navamsa: 12° Aries (part 3) -> Cancer (3); 1° Taurus (part 0) -> Capricorn (9); 1° Gemini -> Libra (6); 1° Cancer -> Cancer (3)
  assert.equal(getDivisionalRasi(12, 'D9'), 3);
  assert.equal(getDivisionalRasi(31, 'D9'), 9);
  assert.equal(getDivisionalRasi(61, 'D9'), 6);
  assert.equal(getDivisionalRasi(91, 'D9'), 3);

  // D10 Dasamsa: odd starts from same; even starts from 9th
  assert.equal(getDivisionalRasi(12.5, 'D10'), 4); // Aries part 4 -> Leo (4)
  assert.equal(getDivisionalRasi(30 + 1, 'D10'), 9); // Taurus (1) + 8 = Capricorn (9)

  // D12 Dwadasamsa: 12.5° Aries -> part 5 -> Virgo (5)
  assert.equal(getDivisionalRasi(12.5, 'D12'), 5);

  // D16 Shodasamsa: Movable->Aries(0), Fixed->Leo(4), Dual->Sagittarius(8)
  assert.equal(getDivisionalRasi(0.5, 'D16'), 0);
  assert.equal(getDivisionalRasi(30.5, 'D16'), 4);
  assert.equal(getDivisionalRasi(60.5, 'D16'), 8);

  // D20 Vimsamsa: Movable->Aries(0), Fixed->Sagittarius(8), Dual->Leo(4)
  assert.equal(getDivisionalRasi(0.5, 'D20'), 0);
  assert.equal(getDivisionalRasi(30.5, 'D20'), 8);
  assert.equal(getDivisionalRasi(60.5, 'D20'), 4);

  // D24 Chaturvimsamsa: Odd->Leo(4), Even->Cancer(3)
  assert.equal(getDivisionalRasi(0.5, 'D24'), 4);
  assert.equal(getDivisionalRasi(30.5, 'D24'), 3);

  // D27 Saptavimsamsa: Fire->Aries(0), Earth->Cancer(3), Air->Libra(6), Water->Capricorn(9)
  assert.equal(getDivisionalRasi(0.5, 'D27'), 0);
  assert.equal(getDivisionalRasi(30.5, 'D27'), 3);
  assert.equal(getDivisionalRasi(60.5, 'D27'), 6);
  assert.equal(getDivisionalRasi(90.5, 'D27'), 9);

  // D30 Trimsamsa: odd (0-5 Ari, 5-10 Aqu, 10-18 Sag, 18-25 Gem, 25-30 Lib)
  assert.equal(getDivisionalRasi(3, 'D30'), 0);
  assert.equal(getDivisionalRasi(7, 'D30'), 10);
  assert.equal(getDivisionalRasi(14, 'D30'), 8);
  assert.equal(getDivisionalRasi(21, 'D30'), 2);
  assert.equal(getDivisionalRasi(28, 'D30'), 6);
  // D30 Trimsamsa: even (0-5 Tau, 5-12 Vir, 12-20 Pis, 20-25 Cap, 25-30 Sco)
  assert.equal(getDivisionalRasi(30 + 3, 'D30'), 1);
  assert.equal(getDivisionalRasi(30 + 9, 'D30'), 5);
  assert.equal(getDivisionalRasi(30 + 16, 'D30'), 11);
  assert.equal(getDivisionalRasi(30 + 22, 'D30'), 9);
  assert.equal(getDivisionalRasi(30 + 28, 'D30'), 7);

  // D60 Shashtiamsa: 0.5° per part starting from same sign
  assert.equal(getDivisionalRasi(0.25, 'D60'), 0);
  assert.equal(getDivisionalRasi(0.75, 'D60'), 1);
  assert.equal(getDivisionalRasi(30.75, 'D60'), 2);
});

test('Lazy Level 4 Sookshma and Level 5 Prana sub-periods match exact 120-year proportional durations', () => {
  const birth = new Date('1995-05-15T04:30:00Z');
  const dasha = computeVimshottariDasha(15.0, birth, new Date('2026-12-01T12:00:00Z'));

  // Pick a full unclipped Mahadasha (index 1: Sun -> Bhukti -> Antaram)
  const fullMaha = dasha.mahadashas[1];
  const fullBhukti = fullMaha.bhuktis[0];
  const fullAntaram = fullBhukti.antarams[0];

  const sookshmas = computeSookshmaPeriods(fullAntaram, fullAntaram.startDate);
  assert.equal(sookshmas.length, 9);
  assert.equal(sookshmas[0].lord, fullAntaram.lord);

  // Verify cyclic Vimshottari lord order & exact duration proportionality
  const antStartIdx = DASHA_SEQUENCE.findIndex((d) => d.lord === fullAntaram.lord);
  const antMs = fullAntaram.endDate.getTime() - fullAntaram.startDate.getTime();
  let sumSookshmaDays = 0;
  for (let i = 0; i < 9; i++) {
    const expected = DASHA_SEQUENCE[(antStartIdx + i) % 9];
    assert.equal(sookshmas[i].lord, expected.lord);
    const expectedDays = (antMs * (expected.years / 120)) / MS_PER_DAY;
    assert.ok(
      Math.abs(sookshmas[i].durationDays - expectedDays) < 1e-6,
      `Sookshma ${i} mismatch: got ${sookshmas[i].durationDays}, expected ${expectedDays}`
    );
    sumSookshmaDays += sookshmas[i].durationDays;
  }
  assert.ok(Math.abs(sumSookshmaDays - fullAntaram.durationDays) < 1e-6);

  // Verify Level 5 Prana inside first Sookshma
  const pranas = computePranaPeriods(sookshmas[0], sookshmas[0].startDate);
  assert.equal(pranas.length, 9);
  assert.equal(pranas[0].lord, sookshmas[0].lord);
  const sumPranaDays = pranas.reduce((acc, p) => acc + p.durationDays, 0);
  assert.ok(Math.abs(sumPranaDays - sookshmas[0].durationDays) < 1e-6);

  // Verify birth-clipped first Antaram still sums cleanly to clipped duration
  const firstClippedAntaram = dasha.mahadashas[0].bhuktis[0].antarams[0];
  const clippedSookshmas = computeSookshmaPeriods(firstClippedAntaram, birth);
  assert.ok(clippedSookshmas.length >= 1 && clippedSookshmas.length <= 9);
  const clippedSum = clippedSookshmas.reduce((acc, s) => acc + s.durationDays, 0);
  assert.ok(Math.abs(clippedSum - firstClippedAntaram.durationDays) < 1e-5);
});

test('DD/MM/YYYY formatting, validation, and findDashaPathForDate resolve full 5-level path accurately', () => {
  assert.equal(formatDdmmyyyyInput('15082035'), '15/08/2035');
  assert.equal(formatDdmmyyyyInput('15/08/2035'), '15/08/2035');
  assert.equal(formatDdmmyyyyInput('1508'), '15/08');
  assert.equal(formatDdmmyyyyInput('15'), '15');

  const valid = parseDdmmyyyyDate('15/08/2035');
  assert.deepEqual(valid, { day: 15, month: 8, year: 2035, isoDate: '2035-08-15' });
  assert.equal(parseDdmmyyyyDate('31/02/2035'), null); // invalid calendar day
  assert.equal(parseDdmmyyyyDate('29/02/2024')?.isoDate, '2024-02-29'); // leap year valid
  assert.equal(parseDdmmyyyyDate('29/02/2025'), null); // non-leap year invalid
  assert.equal(parseDdmmyyyyDate('15/8/2035'), null); // must be DD/MM/YYYY

  const birth = new Date('1995-05-15T04:30:00Z');
  const dasha = computeVimshottariDasha(15.0, birth, new Date('2026-12-01T12:00:00Z'));
  const target = new Date('2035-08-15T06:30:00Z');
  const path = findDashaPathForDate(dasha, target);

  assert.ok(path !== null);
  assert.ok(target >= path!.mahadasha.startDate && target < path!.mahadasha.endDate);
  assert.ok(target >= path!.bhukti.startDate && target < path!.bhukti.endDate);
  assert.ok(target >= path!.antaram.startDate && target < path!.antaram.endDate);
  assert.ok(path!.sookshma !== null);
  assert.ok(target >= path!.sookshma!.startDate && target < path!.sookshma!.endDate);
  assert.ok(path!.prana !== null);
  assert.ok(target >= path!.prana!.startDate && target < path!.prana!.endDate);

  // Out of 120-year range returns null
  assert.equal(findDashaPathForDate(dasha, new Date('1980-01-01T00:00:00Z')), null);
  assert.equal(findDashaPathForDate(dasha, new Date('2150-01-01T00:00:00Z')), null);
});

test('Window duration in days formats accurately for sub-day, multi-day, and long windows in EN and TA', () => {
  const t0 = new Date('1950-06-21T20:13:00Z');
  const t7_6 = new Date('1950-06-29T10:39:00Z');
  assert.equal(formatWindowDurationDays(t0, t7_6, 'en'), '7.6 days');
  assert.equal(formatWindowDurationDays(t0, t7_6, 'ta'), '7.6 நாட்கள்');

  const t1 = new Date(t0.getTime() + MS_PER_DAY);
  assert.equal(formatWindowDurationDays(t0, t1, 'en'), '1 day');
  assert.equal(formatWindowDurationDays(t0, t1, 'ta'), '1 நாள்');

  const t30 = new Date(t0.getTime() + 30.4 * MS_PER_DAY);
  assert.equal(formatWindowDurationDays(t0, t30, 'en'), '30 days');
  assert.equal(formatWindowDurationDays(t0, t30, 'ta'), '30 நாட்கள்');

  const t2h = new Date(t0.getTime() + 2 * 3600_000);
  assert.equal(formatWindowDurationDays(t0, t2h, 'en'), '0.1 days');

  const t20m = new Date(t0.getTime() + 20 * 60_000);
  assert.equal(formatWindowDurationDays(t0, t20m, 'en'), '<0.1 days');
});
