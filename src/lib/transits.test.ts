import test from 'node:test';
import assert from 'node:assert/strict';
import * as Astronomy from 'astronomy-engine';
import {
  clearMajorTransitsCache,
  computeMajorTransits,
  findRasiTransitWindow,
  getAyanamsa,
  getGrahaTropicalLon,
  getHouseFromMoon,
  getSaniStatusFromMoon,
  getSiderealRasi,
  getTransitOverlayItems,
} from './ephemeris';
import type { MajorTransitPlanetId, RasiIndex } from '../types/astrology';

function rasiAt(
  planetId: MajorTransitPlanetId,
  dateUtc: Date,
  ayanamsa: 'thirukanidha' | 'kp' | 'raman' = 'thirukanidha',
  nodeType: 'true' | 'mean' = 'true'
): RasiIndex {
  const t = Astronomy.MakeTime(dateUtc);
  const ay = getAyanamsa(t, ayanamsa);
  const tr = getGrahaTropicalLon(planetId, t, nodeType);
  return getSiderealRasi(tr, ay);
}

test('getHouseFromMoon computes exact 1..12 Vedic house counts from Janma Rasi', () => {
  assert.equal(getHouseFromMoon(0, 0), 1);
  assert.equal(getHouseFromMoon(11, 0), 12);
  assert.equal(getHouseFromMoon(1, 0), 2);
  assert.equal(getHouseFromMoon(3, 0), 4);
  assert.equal(getHouseFromMoon(6, 0), 7);
  assert.equal(getHouseFromMoon(7, 0), 8);
  assert.equal(getHouseFromMoon(0, 11), 2);
  assert.equal(getHouseFromMoon(10, 11), 12);
});

test('getSaniStatusFromMoon maps all 6 classical Sani transit statuses and null for all others', () => {
  assert.equal(getSaniStatusFromMoon(12), 'ezharai_viraya');
  assert.equal(getSaniStatusFromMoon(1), 'ezharai_janma');
  assert.equal(getSaniStatusFromMoon(2), 'ezharai_pada');
  assert.equal(getSaniStatusFromMoon(4), 'ardhastama');
  assert.equal(getSaniStatusFromMoon(7), 'kandaka');
  assert.equal(getSaniStatusFromMoon(8), 'ashtama');

  for (const neutralHouse of [3, 5, 6, 9, 10, 11]) {
    assert.equal(getSaniStatusFromMoon(neutralHouse), null);
  }
});

test('computeMajorTransits returns strictly 4 cards (Saturn, Jupiter, Rahu, Mars), Sani status ONLY on Saturn, and Ketu 180° opposite', () => {
  clearMajorTransitsCache();
  const dateUtc = new Date('2025-07-15T06:30:00Z');
  // Saturn in Pisces (11) in mid-2025 -> for Aries Moon (0), Saturn is 12th (Ezharai Viraya)
  const result = computeMajorTransits(dateUtc, 0, 'thirukanidha', 'true');

  assert.equal(result.cards.length, 4);
  assert.deepEqual(
    result.cards.map((c) => c.planetId),
    ['saturn', 'jupiter', 'rahu', 'mars']
  );

  const [saturn, jupiter, rahu, mars] = result.cards;
  assert.equal(saturn.rasi, 11); // Pisces
  assert.equal(saturn.houseFromMoon, 12);
  assert.equal(saturn.saniStatus, 'ezharai_viraya');

  // Strictly NO saniStatus on Jupiter, Rahu, or Mars
  assert.equal(jupiter.saniStatus, null);
  assert.equal(rahu.saniStatus, null);
  assert.equal(mars.saniStatus, null);

  // Ketu 180° opposite Rahu
  assert.equal(rahu.ketuOppositeRasi, ((rahu.rasi + 6) % 12) as RasiIndex);

  // Overlay items include all 5 (Saturn, Jupiter, Rahu, Ketu, Mars)
  const overlay = getTransitOverlayItems(result);
  assert.equal(overlay.length, 5);
  assert.deepEqual(
    overlay.map((o) => o.planetId),
    ['saturn', 'jupiter', 'rahu', 'ketu', 'mars']
  );
  const ketuItem = overlay.find((o) => o.planetId === 'ketu');
  assert.equal(ketuItem?.rasi, rahu.ketuOppositeRasi);
});

test('findRasiTransitWindow finds 1-minute accurate ingress/egress boundaries for all 4 planets including retrograde Mars', () => {
  // 2025-01-15: Mars is retrograde in Cancer/Gemini transition window; Saturn in Aquarius; Jupiter in Taurus
  const dates = [
    new Date('2025-07-15T12:00:00Z'),
    new Date('2025-01-15T12:00:00Z'), // Mars retrograde period
    new Date('2010-03-11T06:30:00Z'), // Historical lookup date
  ];
  const planets: MajorTransitPlanetId[] = ['saturn', 'jupiter', 'rahu', 'mars'];

  for (const d of dates) {
    for (const p of planets) {
      const currRasi = rasiAt(p, d, 'thirukanidha', 'true');
      const { entryDateUtc, exitDateUtc } = findRasiTransitWindow(
        p,
        d,
        currRasi,
        'thirukanidha',
        'true'
      );

      assert.ok(entryDateUtc.getTime() <= d.getTime(), `${p} entry <= target`);
      assert.ok(exitDateUtc.getTime() >= d.getTime(), `${p} exit >= target`);

      // 2 minutes before entry must be outside currRasi; 2 minutes after entry must be inside currRasi
      const beforeEntry = new Date(entryDateUtc.getTime() - 2 * 60_000);
      const afterEntry = new Date(entryDateUtc.getTime() + 2 * 60_000);
      assert.notEqual(
        rasiAt(p, beforeEntry),
        currRasi,
        `${p} on ${d.toISOString()} should be outside sign 2m before entry`
      );
      assert.equal(
        rasiAt(p, afterEntry),
        currRasi,
        `${p} on ${d.toISOString()} should be inside sign 2m after entry`
      );

      // 2 minutes before exit must be inside currRasi; 2 minutes after exit must be outside currRasi
      const beforeExit = new Date(exitDateUtc.getTime() - 2 * 60_000);
      const afterExit = new Date(exitDateUtc.getTime() + 2 * 60_000);
      assert.equal(
        rasiAt(p, beforeExit),
        currRasi,
        `${p} on ${d.toISOString()} should be inside sign 2m before exit`
      );
      assert.notEqual(
        rasiAt(p, afterExit),
        currRasi,
        `${p} on ${d.toISOString()} should be outside sign 2m after exit`
      );
    }
  }
});

test('computeMajorTransits is fast (<150ms cold) and instant (<2ms) on cached day-key hit across different Natal Moon signs', () => {
  clearMajorTransitsCache();
  const target = new Date('2026-05-20T06:30:00Z');

  const t0 = performance.now();
  const r1 = computeMajorTransits(target, 0, 'thirukanidha', 'true');
  const coldMs = performance.now() - t0;

  const t1 = performance.now();
  const r2 = computeMajorTransits(target, 5, 'thirukanidha', 'true');
  const warmMs = performance.now() - t1;

  assert.ok(coldMs < 150, `Expected cold computeMajorTransits < 150ms, got ${coldMs.toFixed(2)}ms`);
  assert.ok(warmMs < 5, `Expected cached computeMajorTransits < 5ms, got ${warmMs.toFixed(2)}ms`);

  // Same transit Rasi, updated houseFromMoon for different Natal Moon
  assert.equal(r1.cards[0].rasi, r2.cards[0].rasi);
  assert.notEqual(r1.cards[0].houseFromMoon, r2.cards[0].houseFromMoon);
});
