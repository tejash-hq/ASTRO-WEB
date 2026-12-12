import assert from 'node:assert/strict';
import test from 'node:test';
import { computeChart, computeVimshottariDasha, localDateTimeToUtc } from './ephemeris';
import {
  buildLagnaSignature,
  computeParallelDashaTimeline,
  computePoruthamAnalysis,
  evaluateAllSevenClashes,
  getDynamicHouseNumber,
  getLagnaAxisInfo,
  mutualNaturalRelationship,
  rateMahadashaForLagna,
  type LagnaSignature,
} from './porutham';
import type { ChartData, PlanetId, PlanetPosition, RasiIndex } from '../types/astrology';

function makeMockChart(
  lagnaRasi: RasiIndex,
  overrides: Partial<Record<PlanetId, { rasi: RasiIndex; dignity?: PlanetPosition['dignity'] }>> = {}
): ChartData {
  const base = computeChart(
    localDateTimeToUtc('1995-05-15', '08:30:00', '+05:30'),
    13.0827,
    80.2707,
    'thirukanidha',
    'true'
  );
  const positions = { ...base.positions };
  positions.lagna = { ...positions.lagna, rasi: lagnaRasi, degreeInRasi: 12.5 };

  for (const [id, spec] of Object.entries(overrides) as Array<
    [PlanetId, { rasi: RasiIndex; dignity?: PlanetPosition['dignity'] }]
  >) {
    positions[id] = {
      ...positions[id],
      rasi: spec.rasi,
      dignity: spec.dignity ?? positions[id].dignity,
    };
  }

  return {
    ...base,
    positions,
    orderedPositions: base.orderedPositions.map((p) => positions[p.id]),
  };
}

test('Dynamic Lagna-anchored house numbering maps ASC to 1 and advances clockwise 1..12', () => {
  // Libra Lagna (rasi 6): Libra=1, Scorpio=2, Aries=7, Virgo=12
  assert.equal(getDynamicHouseNumber(6, 6), 1);
  assert.equal(getDynamicHouseNumber(7, 6), 2);
  assert.equal(getDynamicHouseNumber(0, 6), 7);
  assert.equal(getDynamicHouseNumber(5, 6), 12);

  // Pisces Lagna (rasi 11): Pisces=1, Aries=2, Aquarius=12
  assert.equal(getDynamicHouseNumber(11, 11), 1);
  assert.equal(getDynamicHouseNumber(0, 11), 2);
  assert.equal(getDynamicHouseNumber(10, 11), 12);
});

test('Classical 6-tier Naisargika Maitri covers all 6 relationship tiers accurately', () => {
  assert.equal(mutualNaturalRelationship('jupiter', 'jupiter'), 'SAME_LORD');
  assert.equal(mutualNaturalRelationship('sun', 'jupiter'), 'BEST_FRIEND');
  assert.equal(mutualNaturalRelationship('mercury', 'venus'), 'BEST_FRIEND');
  assert.equal(mutualNaturalRelationship('moon', 'jupiter'), 'FRIEND');
  assert.equal(mutualNaturalRelationship('mars', 'venus'), 'NEUTRAL');
  assert.equal(mutualNaturalRelationship('mercury', 'jupiter'), 'ENEMY');
  assert.equal(mutualNaturalRelationship('sun', 'saturn'), 'BITTER_ENEMY');
  assert.equal(mutualNaturalRelationship('sun', 'venus'), 'BITTER_ENEMY');
});

test('Lagna-to-Lagna axis covers all 7 symmetric axes accurately', () => {
  assert.equal(getLagnaAxisInfo(0, 0).code, '1/1');
  assert.equal(getLagnaAxisInfo(0, 6).code, '1/7');
  assert.equal(getLagnaAxisInfo(0, 4).code, '5/9');
  assert.equal(getLagnaAxisInfo(0, 8).code, '5/9');
  assert.equal(getLagnaAxisInfo(0, 2).code, '3/11');
  assert.equal(getLagnaAxisInfo(0, 3).code, '4/10');
  assert.equal(getLagnaAxisInfo(0, 5).code, '6/8');
  assert.equal(getLagnaAxisInfo(0, 7).code, '6/8');
  assert.equal(getLagnaAxisInfo(0, 1).code, '2/12');
  assert.equal(getLagnaAxisInfo(0, 11).code, '2/12');
});

test('evaluateAllSevenClashes returns 0 non-harmonious items for an all-harmonious pair and flags specific clashes', () => {
  // Harmonious pair: Aries Lagna (Mars) & Sagittarius Lagna (Jupiter) -> 5/9 Trikona + BEST_FRIEND, both Jupiter-influenced
  const sigA: LagnaSignature = {
    lagnaRasi: 0,
    lagnaDegree: 10,
    lagnaDegreeCompact: "10° 00'",
    lagnaLord: 'mars',
    lagnaLordRasi: 0,
    lagnaLordHouse: 1,
    lagnaLordDignity: 'own',
    moonRasi: 4,
    moonNakshatraIndex: 10,
    moonPada: 1,
    occupants: ['jupiter'],
    aspectingPlanets: [],
    combinedInfluences: ['jupiter'],
    usedLordFallback: false,
    temperamentEn: 'Wisdom-Led & Principled',
    temperamentTa: 'ஞானம் & நெறி சார்ந்தவர்',
  };
  const sigB: LagnaSignature = {
    ...sigA,
    lagnaRasi: 8,
    lagnaLord: 'jupiter',
    lagnaLordRasi: 8,
    occupants: ['jupiter'],
    combinedInfluences: ['jupiter'],
  };

  const harmonious = evaluateAllSevenClashes(sigA, sigB);
  assert.equal(harmonious.checks.length, 7);
  assert.equal(harmonious.checks.filter((c) => c.status !== 'HARMONIOUS').length, 0);

  // Clash pair: 6/8 Shashtashtakam + Guru vs Sani + Mars vs Sani
  const clashBride: LagnaSignature = {
    ...sigA,
    lagnaRasi: 0, // Aries
    lagnaLord: 'mars',
    occupants: ['jupiter', 'mars'],
    combinedInfluences: ['jupiter', 'mars'],
  };
  const clashGroom: LagnaSignature = {
    ...sigA,
    lagnaRasi: 5, // Virgo -> 6/8 from Aries
    lagnaLord: 'mercury',
    occupants: ['saturn'],
    combinedInfluences: ['saturn'],
  };

  const clashing = evaluateAllSevenClashes(clashBride, clashGroom);
  const byId = Object.fromEntries(clashing.checks.map((c) => [c.id, c.status]));
  assert.equal(byId.guru_vs_sani_rahu, 'CLASH');
  assert.equal(byId.mars_vs_sani, 'CLASH');
  assert.equal(byId.lagna_axis_lord_friendship, 'CLASH');
});

test('rateMahadashaForLagna rates Yogakaraka as FAVORABLE and weak Dusthana lord as UNFAVORABLE', () => {
  // Leo Lagna (rasi 4): Mars owns 4th (Scorpio=7) & 9th (Aries=0) -> Yogakaraka
  const leoChart = makeMockChart(4, {
    mars: { rasi: 0, dignity: 'own' }, // 9th house own sign
    saturn: { rasi: 11, dignity: 'enemy' }, // owns 6th & 7th, placed in 8th enemy -> unfavorable
    moon: { rasi: 7, dignity: 'debilitated' }, // owns 12th, placed in 4th debilitated -> unfavorable
  });
  const marsRating = rateMahadashaForLagna('mars', leoChart);
  assert.equal(marsRating.isYogakaraka, true);
  assert.equal(marsRating.rating, 'FAVORABLE');

  const moonRating = rateMahadashaForLagna('moon', leoChart);
  assert.equal(moonRating.rating, 'UNFAVORABLE');

  // Libra Lagna (rasi 6): Saturn owns 4th (Capricorn=9) & 5th (Aquarius=10) -> Yogakaraka
  const libraChart = makeMockChart(6, {
    saturn: { rasi: 6, dignity: 'exalted' },
  });
  const saturnRating = rateMahadashaForLagna('saturn', libraChart);
  assert.equal(saturnRating.isYogakaraka, true);
  assert.equal(saturnRating.rating, 'FAVORABLE');
});

test('computePoruthamAnalysis & 30-year parallel Dasha timeline produce bounded metrics, valid segments, and Sandhi rules', () => {
  const brideUtc = localDateTimeToUtc('1996-05-14', '08:30:00', '+05:30');
  const groomUtc = localDateTimeToUtc('1993-11-22', '14:15:00', '+05:30');

  const brideChart = computeChart(brideUtc, 13.0827, 80.2707, 'thirukanidha', 'true');
  const groomChart = computeChart(groomUtc, 13.0827, 80.2707, 'thirukanidha', 'true');
  const brideDasha = computeVimshottariDasha(brideChart.positions.moon.siderealLon, brideUtc);
  const groomDasha = computeVimshottariDasha(groomChart.positions.moon.siderealLon, groomUtc);

  const result = computePoruthamAnalysis(
    brideChart,
    groomChart,
    brideDasha,
    groomDasha,
    2026
  );

  assert.equal(result.checks.length, 7);
  assert.equal(result.lagnaHarmonyScore + result.nonHarmoniousChecks.length, 7);
  assert.ok(result.dashaAlignmentPercent >= 0 && result.dashaAlignmentPercent <= 100);
  assert.equal(result.parallelDasha.matchStartYear, 2026);
  assert.equal(result.parallelDasha.matchEndYear, 2056);
  assert.ok(result.parallelDasha.segments.length >= 2);

  // Every segment must be >= 15 days (no micro-slivers)
  for (const seg of result.parallelDasha.segments) {
    assert.ok(seg.durationDays >= 15, `Found sliver segment of ${seg.durationDays} days`);
  }

  // Asymmetric & Double Challenging windows must be >= 0.25 yr
  for (const seg of result.parallelDasha.asymmetricClashes) {
    assert.ok(seg.durationYears >= 0.25);
  }
  for (const seg of result.parallelDasha.doubleChallengingWindows) {
    assert.ok(seg.durationYears >= 0.25);
  }

  // Dasha Sandhi severity check: < 6 mos => SEVERE, 6..12 mos => MODERATE
  for (const s of result.parallelDasha.sandhiOverlaps) {
    assert.ok(s.monthsApart <= 12);
    assert.equal(s.severity, s.monthsApart < 6 ? 'SEVERE' : 'MODERATE');
  }

  // Identical charts must yield a SEVERE Dasha Sandhi overlap (0 months apart)
  const sameTimeline = computeParallelDashaTimeline(
    brideChart,
    brideChart,
    brideDasha,
    brideDasha,
    2026
  );
  assert.ok(sameTimeline.sandhiOverlaps.length > 0);
  assert.equal(sameTimeline.sandhiOverlaps[0].severity, 'SEVERE');
  assert.equal(sameTimeline.sandhiOverlaps[0].monthsApart, 0);

  // Signature extraction sanity
  const sig = buildLagnaSignature(brideChart);
  assert.ok(sig.combinedInfluences.length >= 1);
  assert.ok(sig.lagnaLordHouse >= 1 && sig.lagnaLordHouse <= 12);
});
