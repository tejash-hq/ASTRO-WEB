import type { DrishtiPlanetId, PlanetId, RasiIndex } from '../types/astrology';

const DRISHTI_OFFSETS: Record<DrishtiPlanetId, readonly number[]> = {
  sun: [6],
  moon: [6],
  mercury: [6],
  venus: [6],
  mars: [3, 6, 7],
  jupiter: [4, 6, 8],
  saturn: [2, 6, 9],
};

/**
 * Returns true if the given body casts classical Graha Drishti (excludes Lagna, Rahu, Ketu).
 */
export function hasDrishti(planetId: PlanetId): planetId is DrishtiPlanetId {
  return planetId in DRISHTI_OFFSETS;
}

/**
 * Returns the sign-index offsets (0-indexed from source sign) aspected by the planet.
 * - Sun, Moon, Mercury, Venus: +6 (7th house)
 * - Mars: +3, +6, +7 (4th, 7th, 8th houses)
 * - Jupiter: +4, +6, +8 (5th, 7th, 9th houses)
 * - Saturn: +2, +6, +9 (3rd, 7th, 10th houses)
 * - Rahu, Ketu, Lagna: []
 */
export function getDrishtiOffsets(planetId: PlanetId): readonly number[] {
  if (!hasDrishti(planetId)) {
    return [];
  }
  return DRISHTI_OFFSETS[planetId];
}

/**
 * Returns the 1-based Vedic house numbers aspected by the planet (e.g. [4, 7, 8] for Mars).
 */
export function getDrishtiHouseNumbers(planetId: PlanetId): number[] {
  return getDrishtiOffsets(planetId).map((offset) => offset + 1);
}

/**
 * Computes exact aspected Rasi indices using `(sourceRasi + offset) % 12`.
 */
export function getAspectedRasis(planetId: PlanetId, sourceRasi: RasiIndex): RasiIndex[] {
  return getDrishtiOffsets(planetId).map((offset) => ((sourceRasi + offset) % 12) as RasiIndex);
}
