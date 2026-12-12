import test from 'node:test';
import assert from 'node:assert/strict';
import { computeChart, getPlanetaryDignity } from './ephemeris';
import {
  buildOpenMeteoSearchUrl,
  formatOffsetMinutes,
  getHistoricalUtcOffset,
  getNowInIanaTimezone,
  lookupIanaFromCoords,
  parseGmtOffsetLabel,
} from './timezone';
import { getAspectedRasis, getDrishtiHouseNumbers, hasDrishti } from './drishti';
import {
  computeElapsedPercent,
  computePdfImagePlacement,
  formatMahadashaDuration,
  getMahadashaStatus,
} from './dashaProgress';
import { buildShareableUrl, parseChartFromUrlSearch, parseTzQueryToMinutes } from './profiles';

test('Historical UTC offset & DST engine switches London GMT/BST, New York EST/EDT, Dubai GST accurately', () => {
  // Europe/London: Jan -> UTC+00:00 (GMT), Jul -> UTC+01:00 (BST)
  const londonWinter = getHistoricalUtcOffset('2024-01-15', '12:00:00', 'Europe/London');
  assert.equal(londonWinter.offsetMinutes, 0);
  assert.equal(londonWinter.offsetString, '+00:00');

  const londonSummer = getHistoricalUtcOffset('2024-07-15', '12:00:00', 'Europe/London');
  assert.equal(londonSummer.offsetMinutes, 60);
  assert.equal(londonSummer.offsetString, '+01:00');

  // America/New_York: Jan -> UTC-05:00 (EST), Jul -> UTC-04:00 (EDT)
  const nyWinter = getHistoricalUtcOffset('2024-01-15', '09:30:00', 'America/New_York');
  assert.equal(nyWinter.offsetMinutes, -300);
  assert.equal(nyWinter.offsetString, '-05:00');

  const nySummer = getHistoricalUtcOffset('2024-07-15', '09:30:00', 'America/New_York');
  assert.equal(nySummer.offsetMinutes, -240);
  assert.equal(nySummer.offsetString, '-04:00');

  // Asia/Dubai: always UTC+04:00
  const dubaiWinter = getHistoricalUtcOffset('2024-01-15', '12:00:00', 'Asia/Dubai');
  const dubaiSummer = getHistoricalUtcOffset('2024-07-15', '12:00:00', 'Asia/Dubai');
  assert.equal(dubaiWinter.offsetString, '+04:00');
  assert.equal(dubaiSummer.offsetString, '+04:00');

  // Asia/Kolkata: always UTC+05:30
  const chennai = getHistoricalUtcOffset('1995-05-15', '08:45:00', 'Asia/Kolkata');
  assert.equal(chennai.offsetMinutes, 330);
  assert.equal(chennai.offsetString, '+05:30');

  // Offset label parsing & formatting
  assert.equal(parseGmtOffsetLabel('GMT+05:30'), 330);
  assert.equal(parseGmtOffsetLabel('GMT\u221204:00'), -240);
  assert.equal(parseGmtOffsetLabel('GMT'), 0);
  assert.equal(formatOffsetMinutes(-300), '-05:00');
});

test('tz-lookup auto-detects IANA timezones for worldwide & negative South/West coordinates', () => {
  assert.equal(lookupIanaFromCoords(13.0827, 80.2707), 'Asia/Kolkata');
  assert.equal(lookupIanaFromCoords(51.5074, -0.1278), 'Europe/London');
  assert.equal(lookupIanaFromCoords(40.7128, -74.006), 'America/New_York');
  assert.equal(lookupIanaFromCoords(-33.8688, 151.2093), 'Australia/Sydney');
  assert.equal(lookupIanaFromCoords(99, 0), null);
  assert.equal(lookupIanaFromCoords(0, 200), null);

  // Open-Meteo URL construction
  const url = buildOpenMeteoSearchUrl('Coimbatore');
  assert.ok(url.startsWith('https://geocoding-api.open-meteo.com/v1/search?'));
  assert.ok(url.includes('name=Coimbatore'));
  assert.ok(url.includes('count=8'));
  assert.ok(url.includes('language=en'));
  assert.ok(url.includes('format=json'));

  // getNowInIanaTimezone formats valid YYYY-MM-DD and HH:MM:SS
  const nowNy = getNowInIanaTimezone('America/New_York', new Date('2026-07-01T16:00:00Z'));
  assert.equal(nowNy.dateStr, '2026-07-01');
  assert.equal(nowNy.timeStr, '12:00:00');
  assert.equal(nowNy.offsetString, '-04:00');
});

test('7-Tier Parashari Planetary Dignity respects exact Moolatrikona degree bounds and never returns none for Grahas', () => {
  // Ascendant stays none
  assert.equal(getPlanetaryDignity('lagna', 0, 10), 'none');

  // Sun: 0-20 Leo Moolatrikona, 20-30 Own, Aries Exalted, Libra Debilitated
  assert.equal(getPlanetaryDignity('sun', 0, 10), 'exalted');
  assert.equal(getPlanetaryDignity('sun', 4, 5), 'moolatrikona');
  assert.equal(getPlanetaryDignity('sun', 4, 22), 'own');
  assert.equal(getPlanetaryDignity('sun', 6, 10), 'debilitated');
  assert.equal(getPlanetaryDignity('sun', 8, 10), 'friendly'); // Sagittarius (Jupiter)
  assert.equal(getPlanetaryDignity('sun', 2, 10), 'neutral'); // Gemini (Mercury)
  assert.equal(getPlanetaryDignity('sun', 10, 10), 'enemy'); // Aquarius (Saturn)

  // Moon: 0-3 Taurus Exalted, 3-30 Taurus Moolatrikona, Cancer Own, Scorpio Debilitated
  assert.equal(getPlanetaryDignity('moon', 1, 2.5), 'exalted');
  assert.equal(getPlanetaryDignity('moon', 1, 15), 'moolatrikona');
  assert.equal(getPlanetaryDignity('moon', 3, 10), 'own');
  assert.equal(getPlanetaryDignity('moon', 7, 10), 'debilitated');

  // Mars: 0-12 Aries Moolatrikona, 12-30 Aries Own
  assert.equal(getPlanetaryDignity('mars', 0, 8), 'moolatrikona');
  assert.equal(getPlanetaryDignity('mars', 0, 18), 'own');
  assert.equal(getPlanetaryDignity('mars', 9, 10), 'exalted');
  assert.equal(getPlanetaryDignity('mars', 3, 10), 'debilitated');

  // Mercury: Virgo 0-15 Exalted, 15-20 Moolatrikona, 20-30 Own
  assert.equal(getPlanetaryDignity('mercury', 5, 10), 'exalted');
  assert.equal(getPlanetaryDignity('mercury', 5, 17), 'moolatrikona');
  assert.equal(getPlanetaryDignity('mercury', 5, 25), 'own');
  assert.equal(getPlanetaryDignity('mercury', 11, 10), 'debilitated');

  // Jupiter: 0-10 Sagittarius Moolatrikona, 10-30 Own
  assert.equal(getPlanetaryDignity('jupiter', 8, 5), 'moolatrikona');
  assert.equal(getPlanetaryDignity('jupiter', 8, 15), 'own');

  // Venus: 0-15 Libra Moolatrikona, 15-30 Own
  assert.equal(getPlanetaryDignity('venus', 6, 12), 'moolatrikona');
  assert.equal(getPlanetaryDignity('venus', 6, 20), 'own');

  // Saturn: 0-20 Aquarius Moolatrikona, 20-30 Own
  assert.equal(getPlanetaryDignity('saturn', 10, 18), 'moolatrikona');
  assert.equal(getPlanetaryDignity('saturn', 10, 24), 'own');

  // Every Graha in computeChart gets a real 7-tier dignity (never 'none')
  const chart = computeChart(new Date('2026-06-15T12:00:00Z'), 51.5074, -0.1278, 'thirukanidha', 'true');
  assert.equal(chart.positions.lagna.dignity, 'none');
  for (const pos of chart.orderedPositions) {
    if (pos.id !== 'lagna') {
      assert.notEqual(pos.dignity, 'none', `${pos.id} must have a non-empty Parashari dignity`);
    }
  }
});

test('Vedic Graha Drishti rules compute exact aspected signs and ignore Rahu, Ketu, Ascendant', () => {
  assert.equal(hasDrishti('mars'), true);
  assert.equal(hasDrishti('jupiter'), true);
  assert.equal(hasDrishti('saturn'), true);
  assert.equal(hasDrishti('rahu'), false);
  assert.equal(hasDrishti('ketu'), false);
  assert.equal(hasDrishti('lagna'), false);

  // Sun, Moon, Mercury, Venus: +6 (7th)
  assert.deepEqual(getAspectedRasis('sun', 0), [6]);
  assert.deepEqual(getAspectedRasis('moon', 10), [4]);

  // Mars: +3, +6, +7 (4th, 7th, 8th)
  assert.deepEqual(getAspectedRasis('mars', 10), [1, 4, 5]);
  assert.deepEqual(getDrishtiHouseNumbers('mars'), [4, 7, 8]);

  // Jupiter: +4, +6, +8 (5th, 7th, 9th)
  assert.deepEqual(getAspectedRasis('jupiter', 8), [0, 2, 4]);
  assert.deepEqual(getDrishtiHouseNumbers('jupiter'), [5, 7, 9]);

  // Saturn: +2, +6, +9 (3rd, 7th, 10th)
  assert.deepEqual(getAspectedRasis('saturn', 11), [1, 5, 8]);
  assert.deepEqual(getDrishtiHouseNumbers('saturn'), [3, 7, 10]);

  // Rahu, Ketu, Lagna -> []
  assert.deepEqual(getAspectedRasis('rahu', 3), []);
  assert.deepEqual(getAspectedRasis('ketu', 9), []);
  assert.deepEqual(getAspectedRasis('lagna', 0), []);
});

test('Vimshottari Dasha elapsed progress clamps cleanly to [0, 100]', () => {
  const start = new Date('2020-01-01T00:00:00Z');
  const end = new Date('2030-01-01T00:00:00Z');
  assert.equal(computeElapsedPercent(start, end, new Date('2019-01-01T00:00:00Z')), 0);
  assert.equal(computeElapsedPercent(start, end, new Date('2031-01-01T00:00:00Z')), 100);
  const mid = new Date((start.getTime() + end.getTime()) / 2);
  assert.ok(Math.abs(computeElapsedPercent(start, end, mid) - 50) < 1e-6);
});

test('Shareable URL builds and hydrates all chart parameters cleanly', () => {
  const url = buildShareableUrl('https://example.com/', {
    name: 'London Summer Chart',
    dob: '1992-07-14',
    tob: '14:35:00',
    tzMinutes: 60,
    iana: 'Europe/London',
    lat: 51.5074,
    lon: -0.1278,
    city: 'London',
    ayanamsa: 'kp',
    node: 'mean',
  });

  const search = url.slice(url.indexOf('?'));
  const hydrated = parseChartFromUrlSearch(search);
  assert.equal(hydrated.hasAnyParam, true);
  assert.equal(hydrated.name, 'London Summer Chart');
  assert.equal(hydrated.dob, '1992-07-14');
  assert.equal(hydrated.tob, '14:35:00');
  assert.equal(hydrated.tzMinutes, 60);
  assert.equal(hydrated.tzOffset, '+01:00');
  assert.equal(hydrated.ianaTimezone, 'Europe/London');
  assert.equal(hydrated.lat, 51.5074);
  assert.equal(hydrated.lon, -0.1278);
  assert.equal(hydrated.city, 'London');
  assert.equal(hydrated.ayanamsa, 'kp');
  assert.equal(hydrated.node, 'mean');

  // Verify flexible tz parsing
  assert.equal(parseTzQueryToMinutes('5.5'), 330);
  assert.equal(parseTzQueryToMinutes('-4'), -240);
  assert.equal(parseTzQueryToMinutes('+05:30'), 330);
  assert.equal(parseTzQueryToMinutes('330'), 330);
});

test('PDF Mahadasha status, duration formatting, and proportional A4 portrait scaling work accurately', () => {
  const start = new Date('2020-01-01T00:00:00Z');
  const end = new Date('2030-01-01T00:00:00Z');

  assert.deepEqual(getMahadashaStatus(start, end, new Date('2031-01-01T00:00:00Z')), {
    kind: 'completed',
    percent: 100,
  });
  assert.deepEqual(getMahadashaStatus(start, end, new Date('2019-01-01T00:00:00Z')), {
    kind: 'upcoming',
    percent: 0,
  });
  const activeStatus = getMahadashaStatus(start, end, new Date('2025-01-01T00:00:00Z'));
  assert.equal(activeStatus.kind, 'active');
  assert.ok(activeStatus.percent > 49 && activeStatus.percent < 51);

  // Duration formatting: exact birth balance for 1st row, integer years for full cycles
  const balance = { years: 3, months: 8, days: 7 };
  assert.equal(formatMahadashaDuration(3.68, true, balance, 'en'), '3y 8m 7d');
  assert.equal(formatMahadashaDuration(3.68, true, balance, 'ta'), '3 ஆ 8 மா 7 நா');
  assert.equal(formatMahadashaDuration(16.0, false, balance, 'en'), '16y 0m 0d');
  assert.equal(formatMahadashaDuration(16.0, false, balance, 'ta'), '16 ஆ 0 மா 0 நா');

  // Proportional A4 portrait scaling (210x297mm, 10mm margins -> max 190x277mm)
  const p1 = computePdfImagePlacement(2040, 1240, 210, 297, 10);
  assert.ok(Math.abs(p1.widthMm - 190) < 1e-6);
  assert.ok(p1.heightMm <= 277);
  assert.ok(Math.abs(p1.xMm - 10) < 1e-6);
  assert.ok(p1.yMm >= 10);

  const tall = computePdfImagePlacement(1000, 3000, 210, 297, 10);
  assert.ok(Math.abs(tall.heightMm - 277) < 1e-6);
  assert.ok(tall.widthMm <= 190);
  assert.ok(Math.abs(tall.yMm - 10) < 1e-6);
  assert.ok(tall.xMm >= 10);
});
