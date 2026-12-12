import { RASI_LIST } from '../data/astrologyData';
import type { DashaLordId, Language, PlanetPosition, RasiIndex } from '../types/astrology';

export type SpotlightAxisTone = 'harmonious' | 'challenging' | 'neutral';

export interface D1SpotlightAxisInfo {
  distance: number; // 1..12 from MD Rasi to BD Rasi
  labelEn: string;
  labelTa: string;
  tone: SpotlightAxisTone;
}

export interface D1SpotlightState {
  mdLord: DashaLordId;
  bdLord: DashaLordId | null;
  adLord: DashaLordId | null;
  mdOwnedRasis: Set<RasiIndex>;
  bdOwnedRasis: Set<RasiIndex>;
  axis: D1SpotlightAxisInfo | null;
}

export function getOwnedRasisForLord(lord: DashaLordId | null): Set<RasiIndex> {
  const owned = new Set<RasiIndex>();
  if (!lord || lord === 'rahu' || lord === 'ketu') {
    return owned;
  }
  for (const rasi of RASI_LIST) {
    if (rasi.lord === lord) {
      owned.add(rasi.index);
    }
  }
  return owned;
}

/**
 * Classifies the Vedic house-axis relationship between Mahadasha (MD) lord Rasi and Bhukti (BD) lord Rasi.
 */
export function getMdBdAxisRelation(
  mdRasi: RasiIndex,
  bdRasi: RasiIndex
): D1SpotlightAxisInfo {
  const distance = ((bdRasi - mdRasi + 12) % 12) + 1;

  switch (distance) {
    case 1:
      return {
        distance,
        labelEn: 'MD–BD: 1/1 CONJUNCT',
        labelTa: 'தசா–புக்தி: 1/1 சேர்க்கை',
        tone: 'harmonious',
      };
    case 2:
    case 12:
      return {
        distance,
        labelEn: 'MD–BD: 2/12 AXIS',
        labelTa: 'தசா–புக்தி: 2/12 நிலை',
        tone: 'challenging',
      };
    case 3:
    case 11:
      return {
        distance,
        labelEn: 'MD–BD: 3/11 UPACHAYA',
        labelTa: 'தசா–புக்தி: 3/11 உபஜெயம்',
        tone: 'harmonious',
      };
    case 4:
    case 10:
      return {
        distance,
        labelEn: 'MD–BD: 4/10 KENDRA',
        labelTa: 'தசா–புக்தி: 4/10 கேந்திரம்',
        tone: 'harmonious',
      };
    case 5:
    case 9:
      return {
        distance,
        labelEn: 'MD–BD: 5/9 TRINE',
        labelTa: 'தசா–புக்தி: 5/9 திரிகோணம்',
        tone: 'harmonious',
      };
    case 6:
    case 8:
      return {
        distance,
        labelEn: 'MD–BD: 6/8 CLASH',
        labelTa: 'தசா–புக்தி: 6/8 சஷ்டாஷ்டகம்',
        tone: 'challenging',
      };
    case 7:
      return {
        distance,
        labelEn: 'MD–BD: 1/7 AXIS',
        labelTa: 'தசா–புக்தி: 1/7 சப்தமம்',
        tone: 'neutral',
      };
    default:
      return {
        distance,
        labelEn: 'MD–BD: AXIS',
        labelTa: 'தசா–புக்தி: நிலை',
        tone: 'neutral',
      };
  }
}

export function buildD1SpotlightState(
  positions: Record<string, PlanetPosition>,
  mdLord: DashaLordId | null,
  bdLord: DashaLordId | null,
  adLord: DashaLordId | null
): D1SpotlightState | null {
  if (!mdLord) return null;
  const mdPos = positions[mdLord];
  const bdPos = bdLord ? positions[bdLord] : undefined;
  const axis = mdPos && bdPos ? getMdBdAxisRelation(mdPos.rasi, bdPos.rasi) : null;

  return {
    mdLord,
    bdLord,
    adLord,
    mdOwnedRasis: getOwnedRasisForLord(mdLord),
    bdOwnedRasis: getOwnedRasisForLord(bdLord),
    axis,
  };
}

export function getSpotlightRoleTags(
  planetId: string,
  spotlight: D1SpotlightState,
  lang: Language
): string[] {
  const tags: string[] = [];
  if (planetId === spotlight.mdLord) tags.push(lang === 'ta' ? 'த' : 'MD');
  if (planetId === spotlight.bdLord) tags.push(lang === 'ta' ? 'பு' : 'BD');
  if (planetId === spotlight.adLord) tags.push(lang === 'ta' ? 'அ' : 'AD');
  return tags;
}
