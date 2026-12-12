import assert from 'node:assert/strict';
import test from 'node:test';
import { VARGA_OPTIONS } from '../data/astrologyData';
import { computeStudyChartPreviews, STUDY_CHARTS } from '../data/studyCharts';
import {
  addDaysToDateStr,
  CHALDEAN_HORA_ORDER,
  computePanchangamSnapshot,
  findAffectedSavedProfiles,
  getSolarAltitudeDeg,
  refreshActiveHora,
  solveSunriseSunset,
  WEEKDAY_LIST,
} from './panchangam';
import type { SavedProfile } from '../types/astrology';

test('All 14 Varga courtyard titles (D1-D60) omit South Indian / தென்னிந்திய prefixes', () => {
  assert.equal(VARGA_OPTIONS.length, 14);
  for (const v of VARGA_OPTIONS) {
    assert.equal(
      v.centerTitleEn.toLowerCase().includes('south indian'),
      false,
      `Unexpected South Indian prefix in ${v.id}: ${v.centerTitleEn}`
    );
    assert.equal(
      v.centerTitleTa.includes('தென்னிந்திய'),
      false,
      `Unexpected Tamil prefix in ${v.id}: ${v.centerTitleTa}`
    );
  }
  assert.equal(VARGA_OPTIONS[0].centerTitleEn, 'D1 Rasi Chart');
  assert.equal(VARGA_OPTIONS[0].centerTitleTa, 'D1 ராசி கட்டம்');
  assert.equal(VARGA_OPTIONS.find((v) => v.id === 'D9')?.centerTitleEn, 'D9 Navamsa');
  assert.equal(VARGA_OPTIONS.find((v) => v.id === 'D9')?.centerTitleTa, 'D9 நவாம்சம்');
  assert.equal(VARGA_OPTIONS.find((v) => v.id === 'D60')?.centerTitleEn, 'D60 Shashtiamsa');
  assert.equal(VARGA_OPTIONS.find((v) => v.id === 'D60')?.centerTitleTa, 'D60 ஷஷ்டியாம்சம்');
});

test('solveSunriseSunset achieves sub-0.02 deg solar altitude precision worldwide + polar fallback', () => {
  // Chennai on Apr 14, 2026 (+05:30)
  const chennai = solveSunriseSunset('2026-04-14', '+05:30', 13.0827, 80.2707);
  assert.equal(chennai.isPolarFallback, false);
  const altRise = getSolarAltitudeDeg(chennai.sunriseUtc, 13.0827, 80.2707);
  const altSet = getSolarAltitudeDeg(chennai.sunsetUtc, 13.0827, 80.2707);
  assert.ok(Math.abs(altRise - -0.8333) < 0.02, `Sunrise altitude mismatch: ${altRise}`);
  assert.ok(Math.abs(altSet - -0.8333) < 0.02, `Sunset altitude mismatch: ${altSet}`);
  assert.ok(chennai.dayLengthMinutes > 720 && chennai.dayLengthMinutes < 765);
  assert.ok(chennai.sunriseLabel.includes('AM'));
  assert.ok(chennai.sunsetLabel.includes('PM'));

  // London summer solstice (2026-06-21, +01:00 BST)
  const london = solveSunriseSunset('2026-06-21', '+01:00', 51.5074, -0.1278);
  assert.equal(london.isPolarFallback, false);
  assert.ok(london.dayLengthMinutes > 980, `Expected >16h summer daylight in London, got ${london.dayLengthMinutes}m`);

  // Svalbard midnight sun (78.22N, 2026-06-21) triggers graceful polar fallback
  const polar = solveSunriseSunset('2026-06-21', '+02:00', 78.2232, 15.6267);
  assert.equal(polar.isPolarFallback, true);
  assert.ok(polar.sunsetUtc.getTime() > polar.sunriseUtc.getTime());
  assert.ok(polar.nextSunriseUtc.getTime() > polar.sunsetUtc.getTime());
});

test('computePanchangamSnapshot computes Tamil Solar Date, 5 limbs, 3-state timings, 24H Hora, and Chandrashtama', () => {
  const snap = computePanchangamSnapshot('2026-04-14', '+05:30', 13.0827, 80.2707, 'thirukanidha');

  // Tamil Solar Month around Apr 14, 2026 (Chithirai 1)
  assert.equal(snap.tamilDate.monthIndex, 0);
  assert.equal(snap.tamilDate.monthNameEn, 'Chithirai');
  assert.equal(snap.tamilDate.monthNameTa, 'சித்திரை');
  assert.equal(snap.tamilDate.dayNumber, 1);

  // Consecutive day advances cleanly to Chithirai 2
  const nextSnap = computePanchangamSnapshot('2026-04-15', '+05:30', 13.0827, 80.2707, 'thirukanidha');
  assert.equal(nextSnap.tamilDate.monthIndex, 0);
  assert.equal(nextSnap.tamilDate.dayNumber, 2);

  // All 5 limbs anchored at Sunrise with end time > sunrise
  const sunriseMs = snap.sunTimes.sunriseUtc.getTime();
  for (const limb of [snap.tithi, snap.vara, snap.nakshatra, snap.yoga, snap.karana]) {
    assert.ok(limb.nameEn.length > 0);
    assert.ok(limb.nameTa.length > 0);
    assert.ok(limb.nextNameEn.length > 0);
    assert.ok(limb.endUtcMs > sunriseMs);
    assert.match(limb.endTimeLabel, /^\d{2}:\d{2} (AM|PM)( \(\+\d+d\))?$/);
  }
  assert.ok(snap.nakshatra.pada && snap.nakshatra.pada >= 1 && snap.nakshatra.pada <= 4);

  // Daily Timings 3-state categories & exact proportional octant durations
  assert.equal(snap.timings.length, 5);
  const byId = Object.fromEntries(snap.timings.map((t) => [t.id, t]));
  assert.equal(byId.nalla_neram.category, 'auspicious');
  assert.equal(byId.gowri_nalla_neram.category, 'auspicious');
  assert.equal(byId.kuligai.category, 'neutral_repeat');
  assert.equal(byId.rahu_kalam.category, 'inauspicious');
  assert.equal(byId.yamagandam.category, 'inauspicious');

  const expectedDayOctantMs = (snap.sunTimes.sunsetUtc.getTime() - sunriseMs) / 8;
  assert.ok(Math.abs(byId.rahu_kalam.endMs - byId.rahu_kalam.startMs - expectedDayOctantMs) < 100);
  assert.ok(Math.abs(byId.kuligai.endMs - byId.kuligai.startMs - expectedDayOctantMs) < 100);
  assert.ok(Math.abs(byId.gowri_nalla_neram.endMs - byId.gowri_nalla_neram.startMs - expectedDayOctantMs) < 100);

  // 24-Hour Planetary Hora schedule in Chaldean order starting from weekday lord
  assert.equal(snap.horas.length, 24);
  const weekdayLord = WEEKDAY_LIST[snap.weekdayIndex].lord;
  assert.equal(snap.horas[0].lord, weekdayLord);
  const startChaldean = CHALDEAN_HORA_ORDER.indexOf(weekdayLord);
  for (let i = 0; i < 24; i++) {
    assert.equal(snap.horas[i].lord, CHALDEAN_HORA_ORDER[(startChaldean + i) % 7]);
    assert.equal(snap.horas[i].isDay, i < 12);
    if (i > 0) {
      assert.ok(Math.abs(snap.horas[i].startMs - snap.horas[i - 1].endMs) < 5);
    }
  }

  // refreshActiveHora during midday returns live window with valid progress
  const middayMs = (sunriseMs + snap.sunTimes.sunsetUtc.getTime()) * 0.5;
  const active = refreshActiveHora(snap, middayMs);
  assert.equal(active.isLiveWindow, true);
  assert.ok(active.elapsedPercent >= 0 && active.elapsedPercent <= 100);
  assert.equal(active.slot.isDay, true);

  // Chandrashtama 8th-house formula: affectedRasi === (transitMoonRasi + 5) % 12
  assert.equal(
    snap.chandrashtama.affectedRasi,
    (snap.chandrashtama.transitMoonRasi + 5) % 12
  );
  assert.ok(snap.chandrashtama.affectedNakshatraIndices.length >= 2);
});

test('Vratam Tag detection identifies all 5 key lunar vratams across a synodic month', () => {
  const found = new Set<string>();
  let d = '2026-04-01';
  for (let i = 0; i < 32; i++) {
    const snap = computePanchangamSnapshot(d, '+05:30', 13.0827, 80.2707, 'thirukanidha');
    for (const tag of snap.vratamTags) {
      found.add(tag.id);
    }
    d = addDaysToDateStr(d, 1);
  }

  for (const expected of [
    'AMAVASAI',
    'POURNAMI',
    'EKADASHI',
    'PRADOSHAM',
    'SANKATAHARA_CHATURTHI',
  ]) {
    assert.ok(found.has(expected), `Expected to detect Vratam tag ${expected} in April 2026`);
  }
});

test('Chandrashtama Saved Profile scanner flags saved charts whose Natal Moon matches affected Rasi', () => {
  // Mahatma Gandhi has Cancer Natal Moon (Rasi 3). Find a day where Transit Moon is in Aquarius (Rasi 10) -> (10+5)%12 = 3.
  const gandhiProfile: SavedProfile = {
    id: 'test-gandhi',
    name: 'Mahatma Gandhi',
    dob: '1869-10-02',
    tob: '07:11:00',
    tz: 279,
    ianaTimezone: 'Asia/Kolkata',
    city: 'Porbandar',
    lat: 21.6417,
    lon: 69.6293,
    ayanamsa: 'thirukanidha',
    node: 'true',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  let matchedCount = 0;
  let d = '2026-04-01';
  for (let i = 0; i < 29; i++) {
    const snap = computePanchangamSnapshot(d, '+05:30', 13.0827, 80.2707, 'thirukanidha');
    const hits = findAffectedSavedProfiles([gandhiProfile], snap.chandrashtama, 'thirukanidha', 'true');
    if (hits.length > 0) {
      matchedCount += 1;
      assert.equal(hits[0].natalMoonRasi, 3); // Cancer
    }
    d = addDaysToDateStr(d, 1);
  }
  assert.ok(matchedCount >= 2 && matchedCount <= 4, `Expected 2-4 Chandrashtama days in a lunar month, got ${matchedCount}`);
});

test('36 Verified Rodden AA Study Charts have exact category counts and accurate LMT/War-Time Lagnas', () => {
  assert.equal(STUDY_CHARTS.length, 36);

  const ids = new Set(STUDY_CHARTS.map((c) => c.id));
  assert.equal(ids.size, 36, 'All 36 study chart IDs must be unique');

  const counts = { spiritual: 0, leaders: 0, science_tech: 0, icons_arts: 0 };
  for (const c of STUDY_CHARTS) {
    assert.equal(c.roddenRating, 'AA');
    counts[c.category] += 1;
  }
  assert.deepEqual(counts, {
    spiritual: 8,
    leaders: 13,
    science_tech: 7,
    icons_arts: 8,
  });

  const previews = computeStudyChartPreviews('thirukanidha', 'true');
  assert.equal(previews.length, 36);

  const byId = Object.fromEntries(previews.map((p) => [p.record.id, p]));

  // Swami Vivekananda (+05:53 LMT): Sagittarius Lagna (8) with Sun in 1st
  assert.equal(byId['swami-vivekananda'].lagnaRasi, 8);
  assert.ok(byId['swami-vivekananda'].lagnaOccupants.includes('sun'));

  // Mahatma Gandhi (+04:39 LMT): Libra Lagna (6) with Venus, Mars, Mercury in 1st; Cancer Moon (3)
  assert.equal(byId['mahatma-gandhi'].lagnaRasi, 6);
  assert.equal(byId['mahatma-gandhi'].moonRasi, 3);
  assert.ok(byId['mahatma-gandhi'].lagnaOccupants.includes('venus'));
  assert.ok(byId['mahatma-gandhi'].lagnaOccupants.includes('mars'));
  assert.ok(byId['mahatma-gandhi'].lagnaOccupants.includes('mercury'));

  // Rajiv Gandhi (+06:30 War Time): Leo Lagna (4) with 5 planets in 1st
  assert.equal(byId['rajiv-gandhi'].lagnaRasi, 4);
  assert.equal(byId['rajiv-gandhi'].lagnaOccupants.length, 5);

  // Albert Einstein (+00:40 LMT): Gemini Lagna (2)
  assert.equal(byId['albert-einstein'].lagnaRasi, 2);

  // Srinivasa Ramanujan (+05:11 LMT): Gemini Lagna (2)
  assert.equal(byId['srinivasa-ramanujan'].lagnaRasi, 2);

  // Steve Jobs (-08:00 PST): Leo Lagna (4)
  assert.equal(byId['steve-jobs'].lagnaRasi, 4);
});
