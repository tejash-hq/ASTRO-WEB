import { parseTimezoneOffsetMinutes } from './ephemeris';
import { formatOffsetMinutes, lookupIanaFromCoords } from './timezone';
import type { AyanamsaType, NodeType, SavedProfile, ThemePaletteId } from '../types/astrology';

export const SAVED_PROFILES_STORAGE_KEY = 'thirukanidha_saved_profiles';
export const THEME_STORAGE_KEY = 'thirukanidha_theme';
export const PALETTE_STORAGE_KEY = 'thirukanidha_palette';

const VALID_PALETTES = new Set<ThemePaletteId>([
  'celestial_gold',
  'vedic_saffron',
  'emerald_panchangam',
  'navaratna_sapphire',
  'mystic_amethyst',
]);

export function loadSavedPalette(): ThemePaletteId {
  if (typeof window === 'undefined') return 'celestial_gold';
  try {
    const raw = window.localStorage.getItem(PALETTE_STORAGE_KEY) as ThemePaletteId | null;
    if (raw && VALID_PALETTES.has(raw)) {
      return raw;
    }
  } catch {
    // Ignore
  }
  return 'celestial_gold';
}

export function savePaletteToStorage(palette: ThemePaletteId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Ignore
  }
}

/**
 * Sorts saved profiles with pinned profiles first, then by updatedAt descending.
 */
export function sortSavedProfiles(profiles: SavedProfile[]): SavedProfile[] {
  return [...profiles].sort((a, b) => {
    const pinDiff = (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    const tA = Date.parse(a.updatedAt || a.createdAt || '') || 0;
    const tB = Date.parse(b.updatedAt || b.createdAt || '') || 0;
    return tB - tA;
  });
}

export function loadSavedProfiles(): SavedProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is SavedProfile =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.dob === 'string' &&
        typeof item.tob === 'string' &&
        typeof item.lat === 'number' &&
        typeof item.lon === 'number'
    );
    return sortSavedProfiles(valid);
  } catch {
    return [];
  }
}

export function saveProfilesToStorage(profiles: SavedProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SAVED_PROFILES_STORAGE_KEY,
      JSON.stringify(sortSavedProfiles(profiles))
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export interface CrossPlatformBackupProfile extends SavedProfile {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  utcOffsetMinutes: number;
  cityName: string;
  latitude: number;
  longitude: number;
  nodeType: NodeType;
}

export interface CrossPlatformBackupEnvelope {
  app: 'Thirukanidham';
  version: 1;
  exportedAtMillis: number;
  profiles: CrossPlatformBackupProfile[];
}

function splitDobTob(dob: string, tob: string) {
  const [yStr = '2000', mStr = '1', dStr = '1'] = dob.split('-');
  const [hhStr = '12', mmStr = '0', ssStr = '0'] = tob.split(':');
  return {
    year: parseInt(yStr, 10) || 2000,
    month: parseInt(mStr, 10) || 1,
    day: parseInt(dStr, 10) || 1,
    hour: parseInt(hhStr, 10) || 0,
    minute: parseInt(mmStr, 10) || 0,
    second: parseInt(ssStr, 10) || 0,
  };
}

/**
 * Exports profiles in the cross-compatible Web + Android Thirukanidham JSON envelope.
 */
export function exportProfilesBackupJson(profiles: SavedProfile[]): string {
  const sorted = sortSavedProfiles(profiles);
  const envelope: CrossPlatformBackupEnvelope = {
    app: 'Thirukanidham',
    version: 1,
    exportedAtMillis: Date.now(),
    profiles: sorted.map((p) => {
      const parts = splitDobTob(p.dob, p.tob);
      return {
        ...p,
        isPinned: Boolean(p.isPinned),
        year: parts.year,
        month: parts.month,
        day: parts.day,
        hour: parts.hour,
        minute: parts.minute,
        second: parts.second,
        utcOffsetMinutes: p.tz,
        cityName: p.city,
        latitude: p.lat,
        longitude: p.lon,
        nodeType: p.node,
      };
    }),
  };
  return JSON.stringify(envelope, null, 2);
}

function normalizeAyanamsa(raw: unknown): AyanamsaType {
  if (typeof raw !== 'string') return 'thirukanidha';
  const v = raw.trim().toLowerCase();
  if (v === 'kp' || v.includes('krishnamurti')) return 'kp';
  if (v === 'raman' || v.includes('raman')) return 'raman';
  return 'thirukanidha';
}

function normalizeNodeType(raw: unknown): NodeType {
  if (typeof raw !== 'string') return 'true';
  const v = raw.trim().toLowerCase();
  if (v === 'mean' || v === 'mean_node' || v.includes('mean')) return 'mean';
  return 'true';
}

function normalizeProfileDedupKey(name: string, dob: string, tob: string): string {
  return `${name.trim().toLowerCase()}|${dob.trim()}|${tob.trim()}`;
}

function normalizeImportedRecord(raw: Record<string, unknown>, idx: number): SavedProfile | null {
  const nameRaw = raw.name ?? raw.profileName ?? raw.title;
  if (typeof nameRaw !== 'string' || !nameRaw.trim()) return null;
  const name = nameRaw.trim();

  // Resolve DOB (Web dob string OR Android year/month/day ints)
  let dob = '';
  if (typeof raw.dob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dob.trim())) {
    dob = raw.dob.trim();
  } else if (
    typeof raw.year === 'number' &&
    typeof raw.month === 'number' &&
    typeof raw.day === 'number'
  ) {
    const y = Math.max(100, Math.min(9999, Math.trunc(raw.year)));
    const m = Math.max(1, Math.min(12, Math.trunc(raw.month)));
    const d = Math.max(1, Math.min(31, Math.trunc(raw.day)));
    dob = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (!dob) return null;

  // Resolve TOB (Web tob string OR Android hour/minute/second ints)
  let tob = '12:00:00';
  if (typeof raw.tob === 'string' && /^\d{2}:\d{2}(?::\d{2})?$/.test(raw.tob.trim())) {
    const t = raw.tob.trim();
    tob = t.split(':').length === 2 ? `${t}:00` : t;
  } else if (typeof raw.hour === 'number' && typeof raw.minute === 'number') {
    const hh = Math.max(0, Math.min(23, Math.trunc(raw.hour)));
    const mm = Math.max(0, Math.min(59, Math.trunc(raw.minute)));
    const ss = typeof raw.second === 'number' ? Math.max(0, Math.min(59, Math.trunc(raw.second))) : 0;
    tob = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  // Resolve coordinates
  const latRaw = typeof raw.lat === 'number' ? raw.lat : raw.latitude;
  const lonRaw = typeof raw.lon === 'number' ? raw.lon : raw.longitude;
  if (typeof latRaw !== 'number' || !Number.isFinite(latRaw)) return null;
  if (typeof lonRaw !== 'number' || !Number.isFinite(lonRaw)) return null;
  const lat = Math.max(-90, Math.min(90, latRaw));
  const lon = Math.max(-180, Math.min(180, lonRaw));

  // Resolve UTC offset minutes
  let tz = 330;
  if (typeof raw.tz === 'number' && Number.isFinite(raw.tz)) {
    tz = Math.round(raw.tz);
  } else if (typeof raw.utcOffsetMinutes === 'number' && Number.isFinite(raw.utcOffsetMinutes)) {
    tz = Math.round(raw.utcOffsetMinutes);
  } else if (typeof raw.tzOffset === 'string') {
    tz = parseTimezoneOffsetMinutes(raw.tzOffset);
  }

  // Resolve IANA timezone
  const ianaRaw =
    typeof raw.ianaTimezone === 'string' && raw.ianaTimezone.trim()
      ? raw.ianaTimezone.trim()
      : lookupIanaFromCoords(lat, lon) ?? 'Asia/Kolkata';

  // Resolve City
  const cityRaw =
    typeof raw.city === 'string' && raw.city.trim()
      ? raw.city.trim()
      : typeof raw.cityName === 'string' && raw.cityName.trim()
      ? raw.cityName.trim()
      : 'Custom Location';

  const nowIso = new Date().toISOString();
  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt
      ? raw.createdAt
      : typeof raw.createdAtMillis === 'number' && Number.isFinite(raw.createdAtMillis)
      ? new Date(raw.createdAtMillis).toISOString()
      : nowIso;
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt
      ? raw.updatedAt
      : typeof raw.updatedAtMillis === 'number' && Number.isFinite(raw.updatedAtMillis)
      ? new Date(raw.updatedAtMillis).toISOString()
      : createdAt;

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    id,
    name,
    notes: typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : undefined,
    dob,
    tob,
    tz,
    ianaTimezone: ianaRaw,
    city: cityRaw,
    lat,
    lon,
    ayanamsa: normalizeAyanamsa(raw.ayanamsa),
    node: normalizeNodeType(raw.node ?? raw.nodeType),
    isPinned: Boolean(raw.isPinned),
    createdAt,
    updatedAt,
  };
}

export interface ProfileRestoreResult {
  merged: SavedProfile[];
  importedCount: number;
  skippedDuplicates: number;
  error?: string;
}

/**
 * Parses both Android `Thirukanidham_Profiles_Backup_*.json` and Web JSON backup files,
 * merging into existing profiles while deduplicating by normalized `name + dob + tob`.
 */
export function parseAndMergeProfilesBackup(
  rawJson: string,
  existingProfiles: SavedProfile[]
): ProfileRestoreResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      merged: sortSavedProfiles(existingProfiles),
      importedCount: 0,
      skippedDuplicates: 0,
      error: 'INVALID_JSON',
    };
  }

  let rawList: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as { profiles?: unknown }).profiles)
  ) {
    rawList = (parsed as { profiles: unknown[] }).profiles;
  }

  if (!rawList) {
    return {
      merged: sortSavedProfiles(existingProfiles),
      importedCount: 0,
      skippedDuplicates: 0,
      error: 'UNSUPPORTED_FORMAT',
    };
  }

  const seenKeys = new Set<string>(
    existingProfiles.map((p) => normalizeProfileDedupKey(p.name, p.dob, p.tob))
  );
  const existingIds = new Set<string>(existingProfiles.map((p) => p.id));

  const added: SavedProfile[] = [];
  let skippedDuplicates = 0;

  rawList.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const normalized = normalizeImportedRecord(entry as Record<string, unknown>, idx);
    if (!normalized) return;

    const dedupKey = normalizeProfileDedupKey(normalized.name, normalized.dob, normalized.tob);
    if (seenKeys.has(dedupKey)) {
      skippedDuplicates += 1;
      return;
    }

    if (existingIds.has(normalized.id)) {
      normalized.id = `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    }
    seenKeys.add(dedupKey);
    existingIds.add(normalized.id);
    added.push(normalized);
  });

  return {
    merged: sortSavedProfiles([...existingProfiles, ...added]),
    importedCount: added.length,
    skippedDuplicates,
  };
}

/**
 * Parses a tz query parameter into offset minutes.
 * Accepts:
 * - formatted offset string like "+05:30", "-04:00"
 * - numeric minutes like "330", "-240", "0"
 * - numeric hours like "5.5", "-4" (when abs <= 14 and not an integer multiple of 15 like 0)
 */
export function parseTzQueryToMinutes(rawTz: string): number | null {
  const trimmed = rawTz.trim();
  if (!trimmed) return null;

  if (/^[+-]\d{2}:\d{2}$/.test(trimmed)) {
    return parseTimezoneOffsetMinutes(trimmed);
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;

  if (Math.abs(num) <= 14) {
    return Math.round(num * 60);
  }
  if (Math.abs(num) <= 14 * 60) {
    return Math.round(num);
  }
  return null;
}

export interface ShareableChartParams {
  name?: string;
  dob: string;
  tob: string;
  tzMinutes: number;
  iana: string;
  lat: number;
  lon: number;
  city: string;
  ayanamsa: AyanamsaType;
  node: NodeType;
}

export function buildShareableUrl(baseOriginAndPath: string, data: ShareableChartParams): string {
  const params = new URLSearchParams();
  if (data.name && data.name.trim()) {
    params.set('name', data.name.trim());
  }
  params.set('dob', data.dob);
  params.set('tob', data.tob);
  // Encode numeric tz offset in hours (e.g. 5.5, -4, 0) for readability & precision
  const tzHours = Number((data.tzMinutes / 60).toFixed(4));
  params.set('tz', String(tzHours));
  if (data.iana) {
    params.set('iana', data.iana);
  }
  params.set('lat', String(Number(data.lat.toFixed(4))));
  params.set('lon', String(Number(data.lon.toFixed(4))));
  if (data.city) {
    params.set('city', data.city);
  }
  params.set('ayanamsa', data.ayanamsa);
  params.set('node', data.node);

  return `${baseOriginAndPath}?${params.toString()}`;
}

export interface HydratedChartUrlState {
  name?: string;
  dob?: string;
  tob?: string;
  tzOffset?: string;
  tzMinutes?: number;
  ianaTimezone?: string;
  lat?: number;
  lon?: number;
  city?: string;
  ayanamsa?: AyanamsaType;
  node?: NodeType;
  hasAnyParam: boolean;
}

export function parseChartFromUrlSearch(search: string): HydratedChartUrlState {
  const params = new URLSearchParams(search);
  const result: HydratedChartUrlState = { hasAnyParam: false };

  const name = params.get('name');
  if (name && name.trim()) {
    result.name = name.trim();
    result.hasAnyParam = true;
  }

  const dob = params.get('dob');
  if (dob && /^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
    const trimmedDob = dob.trim();
    const [y, m, d] = trimmedDob.split('-').map((n) => parseInt(n, 10));
    if (y >= 100 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      result.dob = trimmedDob;
      result.hasAnyParam = true;
    }
  }

  const tob = params.get('tob');
  if (tob && /^\d{2}:\d{2}(?::\d{2})?$/.test(tob.trim())) {
    const t = tob.trim();
    result.tob = t.split(':').length === 2 ? `${t}:00` : t;
    result.hasAnyParam = true;
  }

  const tz = params.get('tz');
  if (tz !== null) {
    const mins = parseTzQueryToMinutes(tz);
    if (mins !== null) {
      result.tzMinutes = mins;
      result.tzOffset = formatOffsetMinutes(mins);
      result.hasAnyParam = true;
    }
  }

  const iana = params.get('iana');
  if (iana && iana.trim()) {
    result.ianaTimezone = iana.trim();
    result.hasAnyParam = true;
  }

  const latStr = params.get('lat');
  if (latStr !== null) {
    const lat = parseFloat(latStr);
    if (Number.isFinite(lat) && lat >= -90 && lat <= 90) {
      result.lat = lat;
      result.hasAnyParam = true;
    }
  }

  const lonStr = params.get('lon');
  if (lonStr !== null) {
    const lon = parseFloat(lonStr);
    if (Number.isFinite(lon) && lon >= -180 && lon <= 180) {
      result.lon = lon;
      result.hasAnyParam = true;
    }
  }

  const city = params.get('city');
  if (city && city.trim()) {
    result.city = city.trim();
    result.hasAnyParam = true;
  }

  const ayanamsa = params.get('ayanamsa');
  if (ayanamsa === 'thirukanidha' || ayanamsa === 'kp' || ayanamsa === 'raman') {
    result.ayanamsa = ayanamsa;
    result.hasAnyParam = true;
  }

  const node = params.get('node');
  if (node === 'true' || node === 'mean') {
    result.node = node;
    result.hasAnyParam = true;
  }

  return result;
}
