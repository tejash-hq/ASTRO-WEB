import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDynamicAge } from './ageFormatter';
import { buildD1SpotlightState, getMdBdAxisRelation, getOwnedRasisForLord } from './d1Spotlight';
import {
  computeChart,
  detectParivartanaYogas,
  isPlanetCombust,
  isPlanetVargottama,
} from './ephemeris';
import {
  exportProfilesBackupJson,
  parseAndMergeProfilesBackup,
  sortSavedProfiles,
} from './profiles';
import type { PlanetId, PlanetPosition, RasiIndex, SavedProfile } from '../types/astrology';

test('formatDynamicAge handles adult years/months, infant months/days, month borrowing, and future dates in EN & TA', () => {
  const ref = new Date(2026, 11, 12); // Dec 12, 2026

  const adult = formatDynamicAge('1995-05-15', 'en', ref);
  assert.equal(adult.isFuture, false);
  assert.equal(adult.years, 31);
  assert.equal(adult.months, 6);
  assert.equal(adult.label, 'AGE: 31 YRS, 6 MOS');

  const adultTa = formatDynamicAge('1995-05-15', 'ta', ref);
  assert.equal(adultTa.label, 'வயது: 31 வருடம், 6 மாதம்');

  const infantMos = formatDynamicAge('2026-07-02', 'en', ref);
  assert.equal(infantMos.years, 0);
  assert.equal(infantMos.months, 5);
  assert.equal(infantMos.days, 10);
  assert.equal(infantMos.label, 'AGE: 5 MOS, 10 DAYS');

  const infantDays = formatDynamicAge('2026-12-01', 'en', ref);
  assert.equal(infantDays.label, 'AGE: 11 DAYS');

  const infantDaysTa = formatDynamicAge('2026-12-01', 'ta', ref);
  assert.equal(infantDaysTa.label, 'வயது: 11 நாள்');

  const futureEn = formatDynamicAge('2027-01-01', 'en', ref);
  assert.equal(futureEn.isFuture, true);
  assert.equal(futureEn.label, 'FUTURE DATE');

  const futureTa = formatDynamicAge('2027-01-01', 'ta', ref);
  assert.equal(futureTa.isFuture, true);
  assert.equal(futureTa.label, 'எதிர்காலத் தேதி');
});

test('Parashari combustion orbs apply strictly to the 5 Tara Grahas with exact Direct/Retrograde bounds', () => {
  // Never applies to Sun, Moon, Rahu, Ketu, Lagna even at 0 deg separation
  assert.equal(isPlanetCombust('sun', 100, 100, false), false);
  assert.equal(isPlanetCombust('moon', 100, 100, false), false);
  assert.equal(isPlanetCombust('rahu', 100, 100, true), false);
  assert.equal(isPlanetCombust('ketu', 100, 100, true), false);
  assert.equal(isPlanetCombust('lagna', 100, 100, false), false);

  // Mars <= 17°
  assert.equal(isPlanetCombust('mars', 117, 100, false), true);
  assert.equal(isPlanetCombust('mars', 117.1, 100, false), false);
  // Wrap-around across 360°/0°
  assert.equal(isPlanetCombust('mars', 355, 10, false), true); // 15 deg diff

  // Mercury <= 14° Direct, <= 12° Retrograde
  assert.equal(isPlanetCombust('mercury', 113.5, 100, false), true);
  assert.equal(isPlanetCombust('mercury', 113.5, 100, true), false);
  assert.equal(isPlanetCombust('mercury', 112, 100, true), true);
  assert.equal(isPlanetCombust('mercury', 114.1, 100, false), false);

  // Jupiter <= 11°
  assert.equal(isPlanetCombust('jupiter', 89, 100, false), true);
  assert.equal(isPlanetCombust('jupiter', 88.9, 100, false), false);

  // Venus <= 10° Direct, <= 8° Retrograde
  assert.equal(isPlanetCombust('venus', 109.5, 100, false), true);
  assert.equal(isPlanetCombust('venus', 109.5, 100, true), false);
  assert.equal(isPlanetCombust('venus', 108, 100, true), true);

  // Saturn <= 15°
  assert.equal(isPlanetCombust('saturn', 115, 100, false), true);
  assert.equal(isPlanetCombust('saturn', 115.1, 100, false), false);
});

test('Vargottama and Parivartana Yoga detection work accurately across all 12 signs', () => {
  // Aries 0..3°20' -> D1 Aries (0), D9 Aries (0) => Vargottama
  assert.equal(isPlanetVargottama(2.0), true);
  // Aries 5° -> D1 Aries (0), D9 Taurus (1) => NOT Vargottama
  assert.equal(isPlanetVargottama(5.0), false);
  // Taurus 13°20'..16°40' -> D1 Taurus (1), D9 Taurus (1) => Vargottama
  assert.equal(isPlanetVargottama(30 + 15), true);
  // Cancer 28° -> D1 Cancer (3), D9 Pisces (11) => NOT Vargottama; Pisces 28° -> D1 Pisces (11), D9 Pisces (11) => Vargottama
  assert.equal(isPlanetVargottama(330 + 28), true);

  // Parivartana: Sun in Aries (Mars's sign) + Mars in Leo (Sun's sign) -> mutual exchange!
  const mockPos = (id: PlanetId, rasi: RasiIndex) => ({ id, rasi });
  const positions: Record<PlanetId, { id: PlanetId; rasi: RasiIndex }> = {
    lagna: mockPos('lagna', 0),
    sun: mockPos('sun', 0), // Aries (lord Mars)
    moon: mockPos('moon', 3), // Cancer (own sign — NOT Parivartana)
    mars: mockPos('mars', 4), // Leo (lord Sun)
    mercury: mockPos('mercury', 1), // Taurus (lord Venus)
    jupiter: mockPos('jupiter', 9), // Capricorn (lord Saturn)
    venus: mockPos('venus', 2), // Gemini (lord Mercury)
    saturn: mockPos('saturn', 11), // Pisces (lord Jupiter)
    rahu: mockPos('rahu', 5),
    ketu: mockPos('ketu', 11),
  };

  const { partners, pairs } = detectParivartanaYogas(positions);
  assert.equal(pairs.length, 3);
  assert.equal(partners.sun, 'mars');
  assert.equal(partners.mars, 'sun');
  assert.equal(partners.mercury, 'venus');
  assert.equal(partners.venus, 'mercury');
  assert.equal(partners.jupiter, 'saturn');
  assert.equal(partners.saturn, 'jupiter');
  assert.equal(partners.moon, undefined);
  assert.equal(partners.rahu, undefined);

  // Also ensure computeChart populates all new fields cleanly
  const chart = computeChart(new Date('1995-05-15T03:15:00Z'), 13.0827, 80.2707, 'thirukanidha', 'true');
  assert.ok(Array.isArray(chart.parivartanaPairs));
  assert.equal(typeof chart.positions.mercury.isCombust, 'boolean');
  assert.equal(typeof chart.positions.lagna.isVargottama, 'boolean');
});

test('D1 Spotlight computes MD-BD axis classifications and owned Rasis accurately', () => {
  assert.equal(getMdBdAxisRelation(0, 0).labelEn, 'MD–BD: 1/1 CONJUNCT');
  assert.equal(getMdBdAxisRelation(0, 4).labelEn, 'MD–BD: 5/9 TRINE');
  assert.equal(getMdBdAxisRelation(0, 8).labelEn, 'MD–BD: 5/9 TRINE');
  assert.equal(getMdBdAxisRelation(0, 5).labelEn, 'MD–BD: 6/8 CLASH');
  assert.equal(getMdBdAxisRelation(0, 7).labelEn, 'MD–BD: 6/8 CLASH');
  assert.equal(getMdBdAxisRelation(0, 6).labelEn, 'MD–BD: 1/7 AXIS');
  assert.equal(getMdBdAxisRelation(0, 3).labelEn, 'MD–BD: 4/10 KENDRA');
  assert.equal(getMdBdAxisRelation(0, 11).labelEn, 'MD–BD: 2/12 AXIS');

  assert.deepEqual([...getOwnedRasisForLord('saturn')], [9, 10]);
  assert.deepEqual([...getOwnedRasisForLord('sun')], [4]);
  assert.deepEqual([...getOwnedRasisForLord('rahu')], []);

  const mockPositions: Record<string, PlanetPosition> = {
    jupiter: { rasi: 8 } as PlanetPosition,
    saturn: { rasi: 0 } as PlanetPosition,
  };
  const spot = buildD1SpotlightState(mockPositions, 'jupiter', 'saturn', 'mercury');
  assert.ok(spot);
  assert.equal(spot.axis?.labelEn, 'MD–BD: 5/9 TRINE');
  assert.equal(spot.mdOwnedRasis.has(8), true);
  assert.equal(spot.mdOwnedRasis.has(11), true);
  assert.equal(spot.bdOwnedRasis.has(9), true);
  assert.equal(spot.bdOwnedRasis.has(10), true);
});

test('Cross-platform Saved Profiles sort pinned first, export dual Web+Android JSON, and import Android backups with deduplication', () => {
  const existing: SavedProfile[] = [
    {
      id: 'p1',
      name: 'Older Regular',
      dob: '1990-01-01',
      tob: '06:00:00',
      tz: 330,
      ianaTimezone: 'Asia/Kolkata',
      city: 'Chennai',
      lat: 13.0827,
      lon: 80.2707,
      ayanamsa: 'thirukanidha',
      node: 'true',
      isPinned: false,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    },
    {
      id: 'p2',
      name: 'Pinned Classic',
      dob: '1985-08-20',
      tob: '14:30:00',
      tz: 330,
      ianaTimezone: 'Asia/Kolkata',
      city: 'Madurai',
      lat: 9.9252,
      lon: 78.1198,
      ayanamsa: 'kp',
      node: 'mean',
      isPinned: true,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    },
  ];

  const sorted = sortSavedProfiles(existing);
  assert.equal(sorted[0].id, 'p2');
  assert.equal(sorted[1].id, 'p1');

  // Export envelope contains both Web and Android fields
  const exportedStr = exportProfilesBackupJson(existing);
  const exportedObj = JSON.parse(exportedStr);
  assert.equal(exportedObj.app, 'Thirukanidham');
  assert.equal(exportedObj.version, 1);
  assert.equal(typeof exportedObj.exportedAtMillis, 'number');
  assert.equal(exportedObj.profiles[0].year, 1985);
  assert.equal(exportedObj.profiles[0].month, 8);
  assert.equal(exportedObj.profiles[0].day, 20);
  assert.equal(exportedObj.profiles[0].hour, 14);
  assert.equal(exportedObj.profiles[0].minute, 30);
  assert.equal(exportedObj.profiles[0].utcOffsetMinutes, 330);
  assert.equal(exportedObj.profiles[0].cityName, 'Madurai');
  assert.equal(exportedObj.profiles[0].isPinned, true);

  // Simulate Android Thirukanidham_Profiles_Backup_*.json with 1 duplicate + 1 new profile
  const androidBackup = JSON.stringify({
    app: 'Thirukanidham',
    version: 1,
    exportedAtMillis: 1730000000000,
    profiles: [
      {
        name: 'older regular', // case-insensitive duplicate of p1
        year: 1990,
        month: 1,
        day: 1,
        hour: 6,
        minute: 0,
        second: 0,
        utcOffsetMinutes: 330,
        cityName: 'Chennai',
        latitude: 13.0827,
        longitude: 80.2707,
        ayanamsa: 'LAHIRI',
        nodeType: 'TRUE_NODE',
        isPinned: false,
      },
      {
        name: 'London Android Chart',
        year: 1998,
        month: 7,
        day: 12,
        hour: 9,
        minute: 15,
        second: 30,
        utcOffsetMinutes: 60,
        cityName: 'London',
        latitude: 51.5074,
        longitude: -0.1278,
        ayanamsa: 'RAMAN',
        nodeType: 'MEAN_NODE',
        isPinned: true,
      },
    ],
  });

  const restored = parseAndMergeProfilesBackup(androidBackup, existing);
  assert.equal(restored.error, undefined);
  assert.equal(restored.importedCount, 1);
  assert.equal(restored.skippedDuplicates, 1);
  assert.equal(restored.merged.length, 3);
  const imported = restored.merged.find((p) => p.name === 'London Android Chart');
  assert.ok(imported);
  assert.equal(imported.dob, '1998-07-12');
  assert.equal(imported.tob, '09:15:30');
  assert.equal(imported.tz, 60);
  assert.equal(imported.ianaTimezone, 'Europe/London');
  assert.equal(imported.ayanamsa, 'raman');
  assert.equal(imported.node, 'mean');
  assert.equal(imported.isPinned, true);
});
