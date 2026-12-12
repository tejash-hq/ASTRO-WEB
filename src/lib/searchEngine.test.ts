import test from 'node:test';
import assert from 'node:assert/strict';
import { computeChart, localDateTimeToUtc } from './ephemeris';
import { checkAstronomicalImpossibility, runReverseTimeMachine } from './searchEngine';

test('checkAstronomicalImpossibility flags Sun-Mercury > 1 sign and Sun-Venus > 2 signs', () => {
  // Valid: Sun in Aries (0), Mercury in Pisces (11) [dist 1], Venus in Aquarius (10) [dist 2]
  assert.equal(
    checkAstronomicalImpossibility({ sun: 0, mercury: 11, venus: 10 }).length,
    0
  );

  // Invalid Mercury: Sun in Aries (0), Mercury in Gemini (2) [dist 2]
  const mercIssues = checkAstronomicalImpossibility({ sun: 0, mercury: 2 });
  assert.equal(mercIssues.length, 1);
  assert.deepEqual(mercIssues[0].pair, ['sun', 'mercury']);
  assert.equal(mercIssues[0].signDistance, 2);

  // Invalid Venus: Sun in Aries (0), Venus in Cancer (3) [dist 3]
  const venusIssues = checkAstronomicalImpossibility({ sun: 0, venus: 3 });
  assert.equal(venusIssues.length, 1);
  assert.deepEqual(venusIssues[0].pair, ['sun', 'venus']);
  assert.equal(venusIssues[0].signDistance, 3);

  // Both invalid
  const bothIssues = checkAstronomicalImpossibility({ sun: 0, mercury: 6, venus: 6 });
  assert.equal(bothIssues.length, 2);
});

test('runReverseTimeMachine finds exact historical chart with Lagna rising window', async () => {
  // Pick a concrete real date/time in Chennai: 2024-08-15 09:30:00 +05:30
  const targetUtc = localDateTimeToUtc('2024-08-15', '09:30:00', '+05:30');
  const chart = computeChart(targetUtc, 13.0827, 80.2707, 'thirukanidha', 'true');

  const placements = {
    saturn: chart.positions.saturn.rasi,
    jupiter: chart.positions.jupiter.rasi,
    rahu: chart.positions.rahu.rasi,
    ketu: chart.positions.ketu.rasi,
    sun: chart.positions.sun.rasi,
    moon: chart.positions.moon.rasi,
    lagna: chart.positions.lagna.rasi,
  };

  const result = await runReverseTimeMachine({
    placements,
    startYear: 2024,
    endYear: 2024,
    lat: 13.0827,
    lon: 80.2707,
    ayanamsaType: 'thirukanidha',
    nodeType: 'true',
    allowPartialOverride: false,
  });

  assert.equal(result.usedPartialFallback, false);
  assert.ok(result.windows.length >= 1, 'Expected at least 1 exact matching Lagna window');

  // Verify one of the windows spans targetUtc
  const containsTarget = result.windows.some(
    (w) =>
      targetUtc.getTime() >= w.startUtc.getTime() - 10 * 60_000 &&
      targetUtc.getTime() <= w.endUtc.getTime() + 10 * 60_000
  );
  assert.ok(containsTarget, 'Expected a result window containing 2024-08-15 09:30 IST');

  // Verify midpoint of first window actually matches all placed bodies
  const firstMidChart = computeChart(
    result.windows[0].midpointUtc,
    13.0827,
    80.2707,
    'thirukanidha',
    'true'
  );
  assert.equal(firstMidChart.positions.saturn.rasi, placements.saturn);
  assert.equal(firstMidChart.positions.jupiter.rasi, placements.jupiter);
  assert.equal(firstMidChart.positions.sun.rasi, placements.sun);
  assert.equal(firstMidChart.positions.moon.rasi, placements.moon);
  assert.equal(firstMidChart.positions.lagna.rasi, placements.lagna);
});

test('runReverseTimeMachine partial-match override ranks closest windows for impossible Sun+Mercury placement', async () => {
  // Sun in Cancer (3), Mercury in Capricorn (9) [impossible: 6 signs apart], plus Saturn in Aquarius (10)
  const placements = {
    sun: 3 as const,
    mercury: 9 as const,
    saturn: 10 as const,
  };

  // Without override, returns 0 windows cleanly
  const blocked = await runReverseTimeMachine({
    placements,
    startYear: 2024,
    endYear: 2024,
    lat: 13.0827,
    lon: 80.2707,
    ayanamsaType: 'thirukanidha',
    nodeType: 'true',
    allowPartialOverride: false,
  });
  assert.equal(blocked.windows.length, 0);

  // With override, finds 2/3 matches (e.g. Sun in Cancer + Saturn in Aquarius, noting Mercury mismatch)
  const partial = await runReverseTimeMachine({
    placements,
    startYear: 2024,
    endYear: 2024,
    lat: 13.0827,
    lon: 80.2707,
    ayanamsaType: 'thirukanidha',
    nodeType: 'true',
    allowPartialOverride: true,
  });

  assert.equal(partial.usedPartialFallback, true);
  assert.ok(partial.windows.length >= 1, 'Expected partial match windows');
  assert.equal(partial.bestMatchedCount, 2);
  assert.equal(partial.windows[0].matchedCount, 2);
  assert.equal(partial.windows[0].totalPlaced, 3);
  assert.equal(partial.windows[0].mismatches.length, 1);
});
