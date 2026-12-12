import test from 'node:test';
import assert from 'node:assert/strict';
import * as Astronomy from 'astronomy-engine';
import {
  angularDiffSigned,
  clampEphemerisDate,
  computeChart,
  computeVimshottariDasha,
  DAYS_PER_YEAR,
  getAyanamsa,
  getMeanRahuTropical,
  getTropicalAscendant,
  getTrueRahuTropical,
  localDateTimeToUtc,
  MAX_EPHEMERIS_YEAR,
  MIN_EPHEMERIS_YEAR,
  MS_PER_DAY,
} from './ephemeris';
import { getHistoricalUtcOffset } from './timezone';

test('Ayanamsa offsets match exact J2000.0 calibration values', () => {
  // J2000.0 TT = 0.0 days
  const j2000 = Astronomy.AstroTime.FromTerrestrialTime(0);
  assert.ok(Math.abs(getAyanamsa(j2000, 'thirukanidha') - 23.857092) < 1e-6);
  assert.ok(Math.abs(getAyanamsa(j2000, 'kp') - 23.729167) < 1e-6);
  assert.ok(Math.abs(getAyanamsa(j2000, 'raman') - 22.460148) < 1e-6);

  // At ~2026 (T ~ 0.26), Thirukanidha should be ~24.22 deg
  const t2026 = Astronomy.MakeTime(new Date('2026-01-01T00:00:00Z'));
  const lahiri2026 = getAyanamsa(t2026, 'thirukanidha');
  assert.ok(lahiri2026 > 24.15 && lahiri2026 < 24.3, `Expected ~24.22°, got ${lahiri2026}`);
});

test('Mean and True Rahu formulas match Jean Meeus Ch. 47 and Ketu is 180° opposite', () => {
  const meanJ2000 = getMeanRahuTropical(0);
  assert.ok(Math.abs(meanJ2000 - 125.0445479) < 1e-6);

  const trueJ2000 = getTrueRahuTropical(0);
  // True Rahu deviates within ~2 deg of Mean Rahu
  assert.ok(Math.abs(angularDiffSigned(trueJ2000, meanJ2000)) < 2.5);

  const chart = computeChart(new Date('2024-08-15T06:00:00Z'), 13.0827, 80.2707, 'thirukanidha', 'true');
  const rahuKetuDiff = Math.abs(
    ((chart.positions.ketu.siderealLon - chart.positions.rahu.siderealLon + 360) % 360) - 180
  );
  assert.ok(rahuKetuDiff < 1e-6, `Expected Ketu 180° opposite Rahu, diff=${rahuKetuDiff}`);
});

test('Geocentric planet positions keep Mercury within 28° of Sun and detect retrograde accurately', () => {
  // Aug 15, 2024: Mercury was retrograde (Aug 5 - Aug 28, 2024) and Saturn was retrograde
  const aug2024 = new Date('2024-08-15T12:00:00Z');
  const chart = computeChart(aug2024, 13.0827, 80.2707, 'thirukanidha', 'mean');

  // Verify geocentric Mercury is within 28° of Sun (heliocentric would fail this check!)
  const sunMercSep = Math.abs(
    angularDiffSigned(chart.positions.mercury.tropicalLon, chart.positions.sun.tropicalLon)
  );
  assert.ok(sunMercSep <= 28.5, `Mercury-Sun elongation must be <= 28.5° geocentric, got ${sunMercSep}°`);

  // Verify Sun & Moon are never retrograde
  assert.equal(chart.positions.sun.isRetrograde, false);
  assert.equal(chart.positions.moon.isRetrograde, false);

  // Verify Mercury & Saturn are retrograde on Aug 15, 2024
  assert.equal(chart.positions.mercury.isRetrograde, true, 'Mercury should be retrograde on 2024-08-15');
  assert.equal(chart.positions.saturn.isRetrograde, true, 'Saturn should be retrograde on 2024-08-15');

  // Verify Mean Rahu/Ketu are always retrograde
  assert.equal(chart.positions.rahu.isRetrograde, true);
  assert.equal(chart.positions.ketu.isRetrograde, true);

  // Verify strictly 10 entries (Lagna + 9 Grahas)
  assert.equal(chart.orderedPositions.length, 10);
});

test('Quadrant-safe Ascendant progresses monotonically without 180° flips and matches Sun at Chennai sunrise', () => {
  const lat = 13.0827;
  const lon = 80.2707;
  // Check 24 hours on Vernal Equinox 2025-03-20 at 1-hour steps: each step must move forward ~10°–25°
  const baseMs = Date.UTC(2025, 2, 20, 0, 0, 0);
  let prevAsc = getTropicalAscendant(Astronomy.MakeTime(new Date(baseMs)), lat, lon);
  for (let h = 1; h <= 24; h++) {
    const curAsc = getTropicalAscendant(Astronomy.MakeTime(new Date(baseMs + h * 3600_000)), lat, lon);
    const step = angularDiffSigned(curAsc, prevAsc);
    assert.ok(step > 5 && step < 30, `Hour ${h}: Ascendant jumped by ${step}° (expected 5°..30°)`);
    prevAsc = curAsc;
  }

  // At Chennai sunrise on 2025-03-20 (~06:15 IST = 00:45 UTC), Tropical Ascendant ≈ Tropical Sun Longitude!
  const sunriseUtc = localDateTimeToUtc('2025-03-20', '06:15:00', '+05:30');
  const t = Astronomy.MakeTime(sunriseUtc);
  const sunTrop = Astronomy.SunPosition(t).elon;
  const ascTrop = getTropicalAscendant(t, lat, lon);
  const diff = Math.abs(angularDiffSigned(ascTrop, sunTrop));
  assert.ok(diff < 3.0, `At Chennai sunrise, Ascendant (${ascTrop}°) should match Sun (${sunTrop}°), diff=${diff}°`);
});

test('Vimshottari Dasha spans 120 years with consistent Mahadasha, Bhukti, and Antaram totals', () => {
  const birth = new Date('1995-05-15T04:30:00Z');
  const now = new Date('2026-12-01T12:00:00Z');
  // Moon at 15.0° Aries -> Bharani (index 1, Venus 20y), 1/8 elapsed into Bharani
  const result = computeVimshottariDasha(15.0, birth, now);

  assert.equal(result.birthNakshatraIndex, 1);
  assert.equal(result.startingLord, 'venus');
  assert.equal(result.birthPada, 1);

  const totalYears = result.mahadashas.reduce((acc, m) => acc + m.durationYears, 0);
  assert.ok(Math.abs(totalYears - 120) < 0.01, `Expected 120.0 total years, got ${totalYears}`);

  // Verify Bhuktis sum to each Mahadasha duration
  for (const maha of result.mahadashas) {
    const bhuktiSumDays = maha.bhuktis.reduce((acc, b) => acc + b.durationDays, 0);
    const mahaDays = (maha.endDate.getTime() - maha.startDate.getTime()) / MS_PER_DAY;
    assert.ok(
      Math.abs(bhuktiSumDays - mahaDays) < 0.01,
      `Bhukti sum ${bhuktiSumDays} != Maha days ${mahaDays}`
    );
  }

  // Verify Active Now matches referenceNowUtc (2026-12-01)
  assert.ok(result.activeMahadasha !== null);
  assert.ok(result.activeBhukti !== null);
  assert.ok(result.activeAntaram !== null);
  assert.ok(
    now.getTime() >= result.activeAntaram!.startDate.getTime() &&
      now.getTime() < result.activeAntaram!.endDate.getTime()
  );

  // Verify DAYS_PER_YEAR constant is 365.2425
  assert.equal(DAYS_PER_YEAR, 365.2425);
});

test('Extreme or malformed dates clamp safely without triggering light-travel solver errors', () => {
  // Years like 275760 or -206000 previously threw "Object is too distant for light-travel solver."
  const extremeFuture = new Date(8.64e15); // +275760-09-13
  const extremePast = new Date(-8.64e15); // -271821-04-20
  const invalidDate = new Date(NaN);

  assert.equal(clampEphemerisDate(extremeFuture).getUTCFullYear(), MAX_EPHEMERIS_YEAR);
  assert.equal(clampEphemerisDate(extremePast).getUTCFullYear(), MIN_EPHEMERIS_YEAR);
  assert.ok(!Number.isNaN(clampEphemerisDate(invalidDate).getTime()));

  for (const d of [extremeFuture, extremePast, invalidDate]) {
    const chart = computeChart(d, 13.0827, 80.2707, 'thirukanidha', 'true');
    assert.equal(chart.orderedPositions.length, 10);
    const dasha = computeVimshottariDasha(chart.positions.moon.siderealLon, d);
    assert.ok(dasha.mahadashas.length >= 9);
  }

  // Raw date strings from 6-digit <input type="date"> overflows or partial typing
  for (const rawDate of ['275760-09-13', '207000-07-01', '0001-01-01', '0000-01-01', '']) {
    const utc = localDateTimeToUtc(rawDate, '12:00:00', '+05:30');
    assert.ok(
      utc.getUTCFullYear() >= MIN_EPHEMERIS_YEAR && utc.getUTCFullYear() <= MAX_EPHEMERIS_YEAR
    );
    const chart = computeChart(utc, 13.0827, 80.2707, 'thirukanidha', 'true');
    assert.equal(chart.orderedPositions.length, 10);
    const tz = getHistoricalUtcOffset(rawDate, '12:00:00', 'Europe/London');
    assert.ok(Number.isFinite(tz.offsetMinutes));
  }
});
