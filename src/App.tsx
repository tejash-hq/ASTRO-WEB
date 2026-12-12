import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  ArrowLeft,
  Award,
  Bookmark,
  Check,
  Link2,
  X,
} from 'lucide-react';
import { BirthChartControls } from './components/BirthChartControls';
import { ExportChartCard } from './components/ExportChartCard';
import { ExportDashaCard } from './components/ExportDashaCard';
import type { SelectedLocationPayload } from './components/LocationCombobox';
import { MajorTransitsStrip } from './components/MajorTransitsStrip';
import { NavigationDrawer } from './components/NavigationDrawer';
import { PanchangamView } from './components/PanchangamView';
import { PlanetaryTable } from './components/PlanetaryTable';
import { PoruthamView } from './components/PoruthamView';
import { SandboxBoard } from './components/SandboxBoard';
import { SavedProfilesDrawer } from './components/SavedProfilesDrawer';
import { SouthIndianChart } from './components/SouthIndianChart';
import {
  StudyChartsView,
  type StudyCategoryFilter,
  type StudyLagnaFilter,
} from './components/StudyChartsView';
import { TopHeader } from './components/TopHeader';
import {
  VimshottariDashaTree,
  type DashaLookupDatePayload,
} from './components/VimshottariDashaTree';
import { CITY_PRESETS, MODE1_CITY_PRESETS } from './data/astrologyData';
import type { StudyChartRecord } from './data/studyCharts';
import { buildD1SpotlightState } from './lib/d1Spotlight';
import { computePdfImagePlacement } from './lib/dashaProgress';
import {
  computeChart,
  computeMajorTransits,
  computeVimshottariDasha,
  localDateTimeToUtc,
  parseTimezoneOffsetMinutes,
  utcToLocalParts,
} from './lib/ephemeris';
import {
  buildShareableUrl,
  loadSavedPalette,
  loadSavedProfiles,
  parseChartFromUrlSearch,
  savePaletteToStorage,
  saveProfilesToStorage,
  sortSavedProfiles,
  THEME_STORAGE_KEY,
} from './lib/profiles';
import {
  formatOffsetMinutes,
  getHistoricalUtcOffset,
  getNowInIanaTimezone,
  lookupIanaFromCoords,
} from './lib/timezone';
import type {
  AppMode,
  AyanamsaType,
  DrishtiPlanetId,
  Language,
  NodeType,
  SavedProfile,
  ThemeMode,
  ThemePaletteId,
  VargaChartId,
} from './types/astrology';

const DEFAULT_CITY = CITY_PRESETS[0]; // Chennai: 13.0827°N, 80.2707°E, Asia/Kolkata (+05:30)

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore
  }
  return 'light';
}

function getInitialAppState() {
  const urlState =
    typeof window !== 'undefined'
      ? parseChartFromUrlSearch(window.location.search)
      : { hasAnyParam: false };

  const lat = urlState.lat ?? DEFAULT_CITY.lat;
  const lon = urlState.lon ?? DEFAULT_CITY.lon;

  let ianaTimezone = urlState.ianaTimezone;
  if (!ianaTimezone) {
    if (urlState.lat !== undefined && urlState.lon !== undefined) {
      ianaTimezone = lookupIanaFromCoords(lat, lon) ?? 'UTC';
    } else {
      ianaTimezone = DEFAULT_CITY.ianaTimezone;
    }
  }

  const nowInTz = getNowInIanaTimezone(ianaTimezone);
  const dateStr = urlState.dob ?? nowInTz.dateStr;
  const timeStr = urlState.tob ?? nowInTz.timeStr;

  const autoHist = getHistoricalUtcOffset(dateStr, timeStr, ianaTimezone);
  const isTzManualOverride =
    urlState.tzOffset !== undefined && urlState.tzOffset !== autoHist.offsetString;
  const manualTzOffset = urlState.tzOffset ?? autoHist.offsetString;

  // Match preset ID if coordinates/city match
  const matchedPreset = MODE1_CITY_PRESETS.find(
    (c) => Math.abs(c.lat - lat) < 0.01 && Math.abs(c.lon - lon) < 0.01
  );

  return {
    ayanamsa: (urlState.ayanamsa ?? 'thirukanidha') as AyanamsaType,
    nodeType: (urlState.node ?? 'true') as NodeType,
    dateStr,
    timeStr,
    cityId: matchedPreset ? matchedPreset.id : urlState.city ? 'custom' : DEFAULT_CITY.id,
    cityName: urlState.city ?? (matchedPreset ? matchedPreset.nameEn : DEFAULT_CITY.nameEn),
    lat,
    lon,
    ianaTimezone,
    isTzManualOverride,
    manualTzOffset,
    activeProfileName: urlState.name ?? null,
  };
}

export default function App() {
  const [initial] = useState(() => getInitialAppState());

  // Theme Mode & 5-Color Theme Palette State (persisted in localStorage)
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [palette, setPalette] = useState<ThemePaletteId>(() => loadSavedPalette());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    savePaletteToStorage(palette);
  }, [palette]);

  // Global Ephemeris, Navigation & UI Settings
  const [ayanamsa, setAyanamsa] = useState<AyanamsaType>(initial.ayanamsa);
  const [nodeType, setNodeType] = useState<NodeType>(initial.nodeType);
  const [lang, setLang] = useState<Language>('en');
  const [mode, setMode] = useState<AppMode>('birth');
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState<boolean>(false);

  // Mode 1 Birth Chart State
  const [dateStr, setDateStr] = useState<string>(initial.dateStr);
  const [timeStr, setTimeStr] = useState<string>(initial.timeStr);
  const [cityId, setCityId] = useState<string>(initial.cityId);
  const [cityName, setCityName] = useState<string>(initial.cityName);
  const [lat, setLat] = useState<number>(initial.lat);
  const [lon, setLon] = useState<number>(initial.lon);
  const [ianaTimezone, setIanaTimezone] = useState<string>(initial.ianaTimezone);
  const [isTzManualOverride, setIsTzManualOverride] = useState<boolean>(
    initial.isTzManualOverride
  );
  const [manualTzOffset, setManualTzOffset] = useState<string>(initial.manualTzOffset);

  // Interactive Graha Drishti & D1 Spotlight State (mutually exclusive)
  const [drishtiPlanet, setDrishtiPlanet] = useState<DrishtiPlanetId | null>(null);
  const [d1SpotlightActive, setD1SpotlightActive] = useState<boolean>(false);

  // Divisional Chart (Varga) Selector State (strictly defaults & resets to D1 on any input change)
  const [selectedVarga, setSelectedVarga] = useState<VargaChartId>('D1');
  // Major Transits (Gochara / Peyarchi) Date Sync & Optional Chart Overlay Toggle
  const [todayRefUtc, setTodayRefUtc] = useState<Date>(() => new Date());
  const [transitLookupTarget, setTransitLookupTarget] = useState<DashaLookupDatePayload | null>(
    null
  );
  const [showTransitsOnChart, setShowTransitsOnChart] = useState<boolean>(false);
  const [resetLookupSignal, setResetLookupSignal] = useState<number>(0);

  // Saved Profiles & Share Link Toast State
  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>(() => loadSavedProfiles());
  const [isProfilesOpen, setIsProfilesOpen] = useState<boolean>(false);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [activeProfileName, setActiveProfileName] = useState<string | null>(
    initial.activeProfileName
  );
  // Active Study Chart Banner & Lifted Mode 5 Filter State (preserved across Mode 5 <-> Mode 1 hops)
  const [activeStudyChart, setActiveStudyChart] = useState<StudyChartRecord | null>(null);
  const [studySearch, setStudySearch] = useState<string>('');
  const [studyCategory, setStudyCategory] = useState<StudyCategoryFilter>('all');
  const [studyLagnaFilter, setStudyLagnaFilter] = useState<StudyLagnaFilter>('all');
  const [copiedToast, setCopiedToast] = useState<boolean>(false);
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const exportCardRef = useRef<HTMLDivElement | null>(null);
  const exportDashaRef = useRef<HTMLDivElement | null>(null);

  // Historical DST UTC Offset calculation (updates automatically unless manually overridden)
  const historicalTz = useMemo(
    () => getHistoricalUtcOffset(dateStr, timeStr, ianaTimezone),
    [dateStr, timeStr, ianaTimezone]
  );

  const tzOffset = isTzManualOverride ? manualTzOffset : historicalTz.offsetString;
  const tzOffsetMinutes = isTzManualOverride
    ? parseTimezoneOffsetMinutes(manualTzOffset)
    : historicalTz.offsetMinutes;

  // Exact UTC timestamp from user local inputs
  const dateUtc = useMemo(
    () => localDateTimeToUtc(dateStr, timeStr, tzOffset),
    [dateStr, timeStr, tzOffset]
  );

  // Full Sidereal D1 Chart (strictly 9 Grahas + Lagna via astronomy-engine)
  const chart = useMemo(
    () => computeChart(dateUtc, lat, lon, ayanamsa, nodeType),
    [dateUtc, lat, lon, ayanamsa, nodeType]
  );

  // Full 120-Year Vimshottari Dasha Tree driven strictly by Moon's exact sidereal longitude
  const dasha = useMemo(
    () => computeVimshottariDasha(chart.positions.moon.siderealLon, dateUtc),
    [chart.positions.moon.siderealLon, dateUtc]
  );

  // D1 Spotlight state driven by looked-up date MD/BD/AD or currently active MD/BD/AD
  const d1Spotlight = useMemo(() => {
    const mdLord =
      transitLookupTarget?.mahaLord ??
      dasha.activeMahadasha?.lord ??
      dasha.mahadashas[0]?.lord ??
      null;
    const bdLord =
      transitLookupTarget?.bhuktiLord ??
      dasha.activeBhukti?.lord ??
      dasha.mahadashas[0]?.bhuktis[0]?.lord ??
      null;
    const adLord = transitLookupTarget?.antaramLord ?? dasha.activeAntaram?.lord ?? null;
    return buildD1SpotlightState(chart.positions, mdLord, bdLord, adLord);
  }, [chart.positions, dasha, transitLookupTarget]);

  // Fast cached Major Transits (Saturn, Jupiter, Rahu, Mars) synced to Today or Dasha DD/MM/YYYY lookup
  const activeTransitDateUtc = transitLookupTarget?.dateUtc ?? todayRefUtc;
  const majorTransits = useMemo(
    () =>
      computeMajorTransits(
        activeTransitDateUtc,
        chart.positions.moon.rasi,
        ayanamsa,
        nodeType
      ),
    [activeTransitDateUtc, chart.positions.moon.rasi, ayanamsa, nodeType]
  );

  const cityLabel = useMemo(() => {
    const preset = MODE1_CITY_PRESETS.find((c) => c.id === cityId);
    if (preset) {
      return lang === 'ta' ? preset.nameTa : preset.nameEn;
    }
    if (cityName && cityName.trim()) {
      return cityName;
    }
    return lang === 'ta' ? 'தனிப்பயன் இடம்' : 'Custom Location';
  }, [cityId, cityName, lang]);

  // Mode 1 Worldwide Location Combobox handler
  const handleSelectLocation = (loc: SelectedLocationPayload) => {
    setCityId(loc.cityId);
    setCityName(loc.cityName);
    setLat(loc.lat);
    setLon(loc.lon);
    setIanaTimezone(loc.ianaTimezone);
    setIsTzManualOverride(false);
    setActiveStudyChart(null);
    setDrishtiPlanet(null);
    setD1SpotlightActive(false);
    setSelectedVarga('D1');
    setTransitLookupTarget(null);
  };

  // Coordinate edits auto-detect IANA timezone via tz-lookup
  const handleCoordinateChange = (nextLat: number, nextLon: number) => {
    setLat(nextLat);
    setLon(nextLon);
    setCityId('custom');
    setCityName(lang === 'ta' ? 'தனிப்பயன் ஆயத்தொலைவு' : 'Custom Location');
    const detected = lookupIanaFromCoords(nextLat, nextLon);
    if (detected) {
      setIanaTimezone(detected);
    }
    setIsTzManualOverride(false);
    setActiveStudyChart(null);
    setDrishtiPlanet(null);
    setD1SpotlightActive(false);
    setSelectedVarga('D1');
    setTransitLookupTarget(null);
  };

  // "Now" / "Clear" performs a unified complete reset to the default live Chennai chart
  const handleSetNow = () => {
    const nowInChennai = getNowInIanaTimezone(DEFAULT_CITY.ianaTimezone);
    setActiveStudyChart(null);
    setActiveProfileId(null);
    setActiveProfileName(null);
    setCityId(DEFAULT_CITY.id);
    setCityName(DEFAULT_CITY.nameEn);
    setLat(DEFAULT_CITY.lat);
    setLon(DEFAULT_CITY.lon);
    setIanaTimezone(DEFAULT_CITY.ianaTimezone);
    setIsTzManualOverride(false);
    setDateStr(nowInChennai.dateStr);
    setTimeStr(nowInChennai.timeStr);
    setSelectedVarga('D1');
    setDrishtiPlanet(null);
    setD1SpotlightActive(false);
    setTransitLookupTarget(null);
    setTodayRefUtc(new Date());
  };

  // Load Study Chart into Mode 1 with LOCKED historical LMT / War-Time UTC offset
  const handleOpenStudyChart = useCallback(
    (record: StudyChartRecord) => {
      const lockedOffset = formatOffsetMinutes(record.exactUtcOffsetMinutes);
      setDateStr(record.dob);
      setTimeStr(record.tob);
      setLat(record.lat);
      setLon(record.lon);
      setIanaTimezone(record.ianaTimezone);
      setManualTzOffset(lockedOffset);
      setIsTzManualOverride(true);
      setCityId('custom');
      setCityName(lang === 'ta' ? record.placeTa : record.placeEn);
      setActiveProfileId(null);
      setActiveProfileName(lang === 'ta' ? record.nameTa : record.nameEn);
      setActiveStudyChart(record);
      setDrishtiPlanet(null);
      setD1SpotlightActive(false);
      setSelectedVarga('D1');
      setTransitLookupTarget(null);
      setMode('birth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [lang]
  );

  const handleResetStudyFilters = useCallback(() => {
    setStudySearch('');
    setStudyCategory('all');
    setStudyLagnaFilter('all');
  }, []);

  // Load match from Mode 4 Sandbox into Mode 1 Birth Chart
  const handleLoadMatchIntoBirthMode = (
    matchDateUtc: Date,
    matchLat: number,
    matchLon: number,
    matchCityId: string,
    matchTzOffset: string
  ) => {
    const matchedPreset = MODE1_CITY_PRESETS.find((c) => c.id === matchCityId);
    const nextIana =
      matchedPreset?.ianaTimezone ?? lookupIanaFromCoords(matchLat, matchLon) ?? 'Asia/Kolkata';

    const localParts = utcToLocalParts(matchDateUtc, matchTzOffset);
    setIanaTimezone(nextIana);
    setDateStr(localParts.dateStr);
    setTimeStr(localParts.timeStr);
    setManualTzOffset(matchTzOffset);
    const autoCheck = getHistoricalUtcOffset(localParts.dateStr, localParts.timeStr, nextIana);
    setIsTzManualOverride(autoCheck.offsetString !== matchTzOffset);
    setCityId(matchCityId);
    setCityName(matchedPreset ? matchedPreset.nameEn : 'Custom Location');
    setLat(matchLat);
    setLon(matchLon);
    setActiveProfileId(null);
    setActiveProfileName(null);
    setActiveStudyChart(null);
    setDrishtiPlanet(null);
    setD1SpotlightActive(false);
    setSelectedVarga('D1');
    setTransitLookupTarget(null);
    setMode('birth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Saved Profiles CRUD + Pin + Restore
  const handleSaveNewProfile = (name: string, notes: string) => {
    const nowIso = new Date().toISOString();
    const newProfile: SavedProfile = {
      id: `prof-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      notes: notes || undefined,
      dob: dateStr,
      tob: timeStr,
      tz: tzOffsetMinutes,
      ianaTimezone,
      city: cityLabel,
      lat,
      lon,
      ayanamsa,
      node: nodeType,
      isPinned: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next = sortSavedProfiles([newProfile, ...savedProfiles]);
    setSavedProfiles(next);
    saveProfilesToStorage(next);
    setActiveProfileId(newProfile.id);
    setActiveProfileName(newProfile.name);
  };

  const handleUpdateActiveProfile = (id: string) => {
    const nowIso = new Date().toISOString();
    const next = sortSavedProfiles(
      savedProfiles.map((p) =>
        p.id === id
          ? {
              ...p,
              dob: dateStr,
              tob: timeStr,
              tz: tzOffsetMinutes,
              ianaTimezone,
              city: cityLabel,
              lat,
              lon,
              ayanamsa,
              node: nodeType,
              updatedAt: nowIso,
            }
          : p
      )
    );
    setSavedProfiles(next);
    saveProfilesToStorage(next);
  };

  const handleLoadProfile = (profile: SavedProfile) => {
    const profileTzOffset = formatOffsetMinutes(profile.tz);
    const nextIana =
      profile.ianaTimezone || lookupIanaFromCoords(profile.lat, profile.lon) || 'Asia/Kolkata';

    setDateStr(profile.dob);
    setTimeStr(profile.tob);
    setLat(profile.lat);
    setLon(profile.lon);
    setIanaTimezone(nextIana);

    const autoHist = getHistoricalUtcOffset(profile.dob, profile.tob, nextIana);
    if (autoHist.offsetString === profileTzOffset) {
      setIsTzManualOverride(false);
    } else {
      setManualTzOffset(profileTzOffset);
      setIsTzManualOverride(true);
    }

    const matchedPreset = MODE1_CITY_PRESETS.find(
      (c) => Math.abs(c.lat - profile.lat) < 0.01 && Math.abs(c.lon - profile.lon) < 0.01
    );
    setCityId(matchedPreset ? matchedPreset.id : 'custom');
    setCityName(profile.city);
    setAyanamsa(profile.ayanamsa);
    setNodeType(profile.node);
    setActiveProfileId(profile.id);
    setActiveProfileName(profile.name);
    setActiveStudyChart(null);
    setDrishtiPlanet(null);
    setD1SpotlightActive(false);
    setSelectedVarga('D1');
    setTransitLookupTarget(null);
    setMode('birth');
    setIsProfilesOpen(false);
  };

  const handleRenameProfile = (id: string, nextName: string, nextNotes: string) => {
    const nowIso = new Date().toISOString();
    const next = sortSavedProfiles(
      savedProfiles.map((p) =>
        p.id === id
          ? {
              ...p,
              name: nextName,
              notes: nextNotes || undefined,
              updatedAt: nowIso,
            }
          : p
      )
    );
    setSavedProfiles(next);
    saveProfilesToStorage(next);
    if (activeProfileId === id) {
      setActiveProfileName(nextName);
    }
  };

  const handleTogglePinProfile = (id: string) => {
    const next = sortSavedProfiles(
      savedProfiles.map((p) =>
        p.id === id ? { ...p, isPinned: !Boolean(p.isPinned) } : p
      )
    );
    setSavedProfiles(next);
    saveProfilesToStorage(next);
  };

  const handleRestoreProfiles = (mergedProfiles: SavedProfile[]) => {
    const sorted = sortSavedProfiles(mergedProfiles);
    setSavedProfiles(sorted);
    saveProfilesToStorage(sorted);
  };

  const handleDeleteProfile = (id: string) => {
    const next = savedProfiles.filter((p) => p.id !== id);
    setSavedProfiles(next);
    saveProfilesToStorage(next);
    if (activeProfileId === id) {
      setActiveProfileId(null);
      setActiveProfileName(null);
    }
  };

  // Copy Shareable Link
  const handleCopyShareLink = async () => {
    const baseOriginAndPath = `${window.location.origin}${window.location.pathname}`;
    const url = buildShareableUrl(baseOriginAndPath, {
      name: activeProfileName ?? undefined,
      dob: dateStr,
      tob: timeStr,
      tzMinutes: tzOffsetMinutes,
      iana: ianaTimezone,
      lat,
      lon,
      city: cityLabel,
      ayanamsa,
      node: nodeType,
    });

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {
      // Fallback: update URL bar so link is immediately copyable
    }

    // Also reflect shareable params in browser history without reload
    try {
      window.history.replaceState(null, '', url);
    } catch {
      // Ignore in sandboxed iframes if restricted
    }

    setCopiedToast(true);
    window.setTimeout(() => setCopiedToast(false), 2400);
  };

  // Shared html2canvas onclone normalizer to guarantee centered pill text in PNG & PDF captures
  const normalizeExportBadgesOnClone = useCallback((clonedDoc: Document) => {
    const cloneStyle = clonedDoc.createElement('style');
    cloneStyle.textContent =
      'body > div[style*="visibility: hidden"] > img[width="1"][height="1"], body > div[style*="visibility: hidden"] > img[src^="data:image/gif;base64,R0lGODlhAQAB"] { display: inline !important; }';
    clonedDoc.head.appendChild(cloneStyle);

    clonedDoc.querySelectorAll<HTMLElement>('[data-export-badge="single"]').forEach((badge) => {
      badge.style.display = 'inline-block';
      badge.style.verticalAlign = 'middle';
      badge.style.lineHeight = '1';
      badge.style.paddingTop = '5px';
      badge.style.paddingBottom = '5px';
      badge.querySelectorAll<HTMLElement>('span').forEach((child) => {
        child.style.verticalAlign = 'middle';
        child.style.lineHeight = '1';
      });
    });
    clonedDoc.querySelectorAll<HTMLElement>('[data-export-badge="stacked"]').forEach((badge) => {
      badge.style.display = 'flex';
      badge.style.flexDirection = 'column';
      badge.style.alignItems = 'center';
      badge.style.justifyContent = 'center';
      const label = badge.querySelector<HTMLElement>('[data-export-badge-label="true"]');
      if (label) {
        label.style.display = 'block';
        label.style.lineHeight = '1';
        label.style.paddingTop = '5px';
        label.style.paddingBottom = '6px';
      }
    });
  }, []);

  // Run html2canvas with a scoped FontMetrics probe fix (Tailwind Preflight sets img { display: block },
  // which pushes html2canvas's hidden 1x1 baseline probe onto a new line and shifts all captured text downward).
  const captureExportCanvas = useCallback(
    async (el: HTMLElement, bgHex: string) => {
      const metricsFixStyle = document.createElement('style');
      metricsFixStyle.setAttribute('data-html2canvas-metrics-fix', 'true');
      metricsFixStyle.textContent =
        'body > div[style*="visibility: hidden"] > img[width="1"][height="1"], body > div[style*="visibility: hidden"] > img[src^="data:image/gif;base64,R0lGODlhAQAB"] { display: inline !important; }';
      document.head.appendChild(metricsFixStyle);
      try {
        return await html2canvas(el, {
          scale: 2,
          useCORS: true,
          allowTaint: false,
          logging: false,
          backgroundColor: bgHex,
          onclone: normalizeExportBadgesOnClone,
        });
      } finally {
        metricsFixStyle.remove();
      }
    },
    [normalizeExportBadgesOnClone]
  );

  // Crash-Free PNG Export using html2canvas on off-screen hex-styled ExportChartCard
  const handleExportPng = useCallback(async () => {
    const el = exportCardRef.current;
    if (!el || isExportingPng) return;
    setIsExportingPng(true);
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const bgHex = theme === 'dark' ? '#0B0F19' : '#FFFFFF';
      const canvas = await captureExportCanvas(el, bgHex);
      const rawName = (activeProfileName || dateStr).trim();
      const safeName = rawName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || dateStr;
      const link = document.createElement('a');
      link.download = `Thirukanidham_Chart_${safeName}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsExportingPng(false);
    }
  }, [activeProfileName, captureExportCanvas, dateStr, isExportingPng, theme]);

  // Production-Safe 2-Page A4 Portrait PDF Export (Page 1: Chart Summary, Page 2: 9-Row Mahadasha)
  const handlePrintPdf = useCallback(async () => {
    const page1El = exportCardRef.current;
    const page2El = exportDashaRef.current;
    if (!page1El || !page2El || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const bgHex = theme === 'dark' ? '#0B0F19' : '#FFFFFF';
      const [bgR, bgG, bgB] = theme === 'dark' ? [11, 15, 25] : [255, 255, 255];

      const canvas1 = await captureExportCanvas(page1El, bgHex);
      const canvas2 = await captureExportCanvas(page2El, bgHex);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Page 1: Horoscope Summary Card
      pdf.setFillColor(bgR, bgG, bgB);
      pdf.rect(0, 0, 210, 297, 'F');
      const p1 = computePdfImagePlacement(canvas1.width, canvas1.height, 210, 297, 10);
      pdf.addImage(
        canvas1.toDataURL('image/png'),
        'PNG',
        p1.xMm,
        p1.yMm,
        p1.widthMm,
        p1.heightMm,
        undefined,
        'FAST'
      );

      // Page 2: Vimshottari Mahadasha Timeline (9-row Mahadasha only)
      pdf.addPage();
      pdf.setFillColor(bgR, bgG, bgB);
      pdf.rect(0, 0, 210, 297, 'F');
      const p2 = computePdfImagePlacement(canvas2.width, canvas2.height, 210, 297, 10);
      pdf.addImage(
        canvas2.toDataURL('image/png'),
        'PNG',
        p2.xMm,
        p2.yMm,
        p2.widthMm,
        p2.heightMm,
        undefined,
        'FAST'
      );

      const rawName = (activeProfileName || dateStr).trim();
      const safeName = rawName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || dateStr;
      const blob = pdf.output('blob');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Thirukanidham_Chart_${safeName}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1500);
    } finally {
      setIsExportingPdf(false);
    }
  }, [activeProfileName, captureExportCanvas, dateStr, isExportingPdf, theme]);

  // Stabilized callbacks for memoized Mode 1 children
  const handleVargaChange = useCallback((nextVarga: VargaChartId) => {
    setSelectedVarga(nextVarga);
    setDrishtiPlanet(null);
    if (nextVarga !== 'D1') {
      setD1SpotlightActive(false);
    }
  }, []);

  const handleToggleDrishti = useCallback((planet: DrishtiPlanetId | null) => {
    setDrishtiPlanet(planet);
    if (planet) {
      setD1SpotlightActive(false);
    }
  }, []);

  const handleToggleD1Spotlight = useCallback(() => {
    setD1SpotlightActive((prev) => {
      const next = !prev;
      if (next) {
        setSelectedVarga('D1');
        setDrishtiPlanet(null);
      }
      return next;
    });
  }, []);

  const handleClearD1Spotlight = useCallback(() => {
    setD1SpotlightActive(false);
  }, []);

  const handleToggleTransitsOnChart = useCallback(() => {
    setShowTransitsOnChart((prev) => !prev);
  }, []);

  const handleResetTransitsToToday = useCallback(() => {
    setTransitLookupTarget(null);
    setTodayRefUtc(new Date());
    setResetLookupSignal((n) => n + 1);
  }, []);

  const handleLookupDateChange = useCallback((payload: DashaLookupDatePayload | null) => {
    setTransitLookupTarget(payload);
  }, []);

  return (
    <>
      <div
        className={`min-h-screen flex flex-col bg-[#F6F7FB] dark:bg-[#0B0F19] text-slate-900 dark:text-[#F8FAFC] transition-colors duration-300 ease-in-out no-print ${
          lang === 'en' ? 'lang-en' : 'lang-ta'
        }`}
      >
        <TopHeader
          activeMode={mode}
          ayanamsa={ayanamsa}
          onAyanamsaChange={setAyanamsa}
          nodeType={nodeType}
          onNodeTypeChange={setNodeType}
          lang={lang}
          onLangChange={setLang}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          palette={palette}
          onPaletteChange={setPalette}
          onOpenMenu={() => setIsNavDrawerOpen(true)}
        />

        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
          {/* MODE 1: Birth Chart & Vimshottari Dasha */}
          {mode === 'birth' ? (
            <div className="space-y-5">
              {/* Active Study Chart Banner (1-click return to Study List with filters preserved) */}
              {activeStudyChart && (
                <div
                  data-testid="study-chart-banner"
                  className="rounded-xl border border-amber-300 dark:border-amber-500/45 bg-amber-50/85 dark:bg-amber-500/12 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-500/25 text-amber-950 dark:text-amber-200 text-[10px] font-extrabold shrink-0">
                      <Award className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>RODDEN {activeStudyChart.roddenRating}</span>
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-100 truncate">
                      {lang === 'ta'
                        ? `ஆராய்ச்சி ஜாதகம்: ${activeStudyChart.nameTa}`
                        : `STUDY CHART: ${activeStudyChart.nameEn}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-[#111827]/70 border border-amber-200 dark:border-amber-500/35 text-[10px] font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                      UTC{activeStudyChart.offsetLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="back-to-study-list-btn"
                      onClick={() => {
                        setMode('study');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white dark:bg-[#111827] border border-amber-300 dark:border-amber-500/45 hover:bg-amber-100/70 dark:hover:bg-amber-500/20 text-amber-950 dark:text-amber-100 text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{lang === 'ta' ? 'பட்டியல்' : 'STUDY LIST'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="clear-study-chart-btn"
                      onClick={handleSetNow}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-white dark:bg-[#111827] border border-amber-300 dark:border-amber-500/45 hover:bg-rose-50 dark:hover:bg-rose-500/20 hover:border-rose-300 dark:hover:border-rose-500/45 text-amber-950 dark:text-amber-100 hover:text-rose-800 dark:hover:text-rose-200 text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{lang === 'ta' ? 'நீக்கு' : 'CLEAR'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Sleek Mode 1 Utility Action Row (Saved Charts & Copy Link) */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  {activeProfileName ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl theme-btn-soft border text-xs font-bold truncate max-w-[260px] sm:max-w-[360px]">
                      <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{activeProfileName}</span>
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'ta'
                        ? 'நிரயண ஜாதகம், வர்க்க கட்டங்கள் & விம்சோத்தரி தசா'
                        : 'Sidereal Chart, Divisional Vargas & Vimshottari Dasha'}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="open-saved-profiles-btn"
                    onClick={() => setIsProfilesOpen(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#161F33] text-slate-800 dark:text-[#F8FAFC] text-xs font-bold transition-colors duration-300 ease-in-out whitespace-nowrap cursor-pointer"
                  >
                    <Bookmark
                      className="w-3.5 h-3.5 theme-text-accent shrink-0"
                      aria-hidden="true"
                    />
                    <span>{lang === 'ta' ? 'சேமித்த ஜாதகங்கள்' : 'Saved Charts'}</span>
                    {savedProfiles.length > 0 && (
                      <span className="ml-0.5 px-1.5 py-0.2 rounded-md theme-btn-soft border text-[10px] font-extrabold tabular-nums">
                        {savedProfiles.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="copy-share-link-btn"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#161F33] text-slate-800 dark:text-[#F8FAFC] text-xs font-bold transition-colors duration-300 ease-in-out whitespace-nowrap cursor-pointer"
                  >
                    {copiedToast ? (
                      <>
                        <Check
                          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-emerald-700 dark:text-emerald-300">
                          {lang === 'ta' ? 'நகலெடுக்கப்பட்டது!' : 'Copied!'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Link2
                          className="w-3.5 h-3.5 theme-text-accent shrink-0"
                          aria-hidden="true"
                        />
                        <span>{lang === 'ta' ? 'இணைப்பை நகலெடு' : 'Copy Link'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <BirthChartControls
                dateStr={dateStr}
                timeStr={timeStr}
                tzOffset={tzOffset}
                ianaTimezone={ianaTimezone}
                tzAbbr={historicalTz.tzAbbr}
                isTzManualOverride={isTzManualOverride}
                manualTzLabel={activeStudyChart ? activeStudyChart.offsetLabel : null}
                cityLabel={cityLabel}
                lat={lat}
                lon={lon}
                lang={lang}
                onDateChange={(nextDob) => {
                  setDateStr(nextDob);
                  setActiveStudyChart(null);
                  setDrishtiPlanet(null);
                  setD1SpotlightActive(false);
                  setSelectedVarga('D1');
                  setTransitLookupTarget(null);
                }}
                onTimeChange={(nextTob) => {
                  setTimeStr(nextTob);
                  setActiveStudyChart(null);
                  setDrishtiPlanet(null);
                  setD1SpotlightActive(false);
                  setSelectedVarga('D1');
                  setTransitLookupTarget(null);
                }}
                onTzManualChange={(nextTz) => {
                  setManualTzOffset(nextTz);
                  setIsTzManualOverride(true);
                  setActiveStudyChart(null);
                  setDrishtiPlanet(null);
                  setD1SpotlightActive(false);
                  setSelectedVarga('D1');
                  setTransitLookupTarget(null);
                }}
                onResetTzAuto={() => {
                  setIsTzManualOverride(false);
                  setActiveStudyChart(null);
                  setDrishtiPlanet(null);
                  setD1SpotlightActive(false);
                  setSelectedVarga('D1');
                  setTransitLookupTarget(null);
                }}
                onSelectLocation={handleSelectLocation}
                onLatChange={(nextLat) => handleCoordinateChange(nextLat, lon)}
                onLonChange={(nextLon) => handleCoordinateChange(lat, nextLon)}
                onSetNow={handleSetNow}
              />

              {/* Primary Stage: 2-Column South Indian Chart + Planetary Details Table */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                <div className="xl:col-span-6">
                  <SouthIndianChart
                    chart={chart}
                    tzOffset={tzOffset}
                    cityLabel={cityLabel}
                    activeProfileName={activeProfileName}
                    lang={lang}
                    selectedVarga={selectedVarga}
                    onVargaChange={handleVargaChange}
                    drishtiPlanet={drishtiPlanet}
                    onToggleDrishti={handleToggleDrishti}
                    d1SpotlightActive={d1SpotlightActive}
                    d1Spotlight={d1Spotlight}
                    onClearD1Spotlight={handleClearD1Spotlight}
                    onExportPng={handleExportPng}
                    onPrintPdf={handlePrintPdf}
                    isExportingPng={isExportingPng}
                    isExportingPdf={isExportingPdf}
                    showTransitsOverlay={showTransitsOnChart}
                    majorTransits={showTransitsOnChart ? majorTransits : null}
                  />
                </div>
                <div className="xl:col-span-6">
                  <PlanetaryTable
                    chart={chart}
                    lang={lang}
                    drishtiPlanet={drishtiPlanet}
                    onToggleDrishti={handleToggleDrishti}
                  />
                </div>
              </div>

              {/* 4-Card Major Transits (Gochara / Peyarchi) Strip */}
              <MajorTransitsStrip
                transits={majorTransits}
                tzOffset={tzOffset}
                lang={lang}
                targetDateLabel={transitLookupTarget?.label ?? null}
                showTransitsOnChart={showTransitsOnChart}
                selectedVarga={selectedVarga}
                onToggleShowOnChart={handleToggleTransitsOnChart}
                onResetToToday={handleResetTransitsToToday}
              />

              {/* Full-Width Vimshottari Dasha Tree */}
              <VimshottariDashaTree
                dasha={dasha}
                tzOffset={tzOffset}
                lang={lang}
                onLookupDateChange={handleLookupDateChange}
                resetLookupSignal={resetLookupSignal}
                d1SpotlightActive={d1SpotlightActive}
                onToggleD1Spotlight={handleToggleD1Spotlight}
              />
            </div>
          ) : mode === 'panchangam' ? (
            /* MODE 2: Offline Astronomical Panchangam & Planetary Hora */
            <PanchangamView
              ayanamsa={ayanamsa}
              nodeType={nodeType}
              lang={lang}
              savedProfiles={savedProfiles}
              onOpenSavedProfile={handleLoadProfile}
            />
          ) : mode === 'study' ? (
            /* MODE 5: 36 Verified Rodden AA Study Charts Repository */
            <StudyChartsView
              ayanamsa={ayanamsa}
              nodeType={nodeType}
              lang={lang}
              searchQuery={studySearch}
              onSearchQueryChange={setStudySearch}
              selectedCategory={studyCategory}
              onSelectedCategoryChange={setStudyCategory}
              selectedLagna={studyLagnaFilter}
              onSelectedLagnaChange={setStudyLagnaFilter}
              onResetFilters={handleResetStudyFilters}
              onOpenStudyChart={handleOpenStudyChart}
            />
          ) : mode === 'sandbox' ? (
            /* MODE 4: Custom Placement Sandbox & Reverse Time-Machine */
            <SandboxBoard
              currentChart={chart}
              ayanamsa={ayanamsa}
              nodeType={nodeType}
              lang={lang}
              defaultCityId={cityId}
              defaultLat={lat}
              defaultLon={lon}
              defaultTzOffset={tzOffset}
              onLoadMatchIntoBirthMode={handleLoadMatchIntoBirthMode}
            />
          ) : (
            /* MODE 3: Structural Lagna & 30-Year Parallel Dasha Compatibility */
            <PoruthamView
              ayanamsa={ayanamsa}
              nodeType={nodeType}
              lang={lang}
              savedProfiles={savedProfiles}
            />
          )}
        </main>

        {/* Left Slide-Out Navigation Drawer (MENU / பட்டியல்) */}
        <NavigationDrawer
          isOpen={isNavDrawerOpen}
          activeMode={mode}
          savedCount={savedProfiles.length}
          lang={lang}
          onClose={() => setIsNavDrawerOpen(false)}
          onSelectMode={(nextMode) => {
            setMode(nextMode);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenSavedProfiles={() => setIsProfilesOpen(true)}
        />

        {/* Saved Profiles Slide-Over Drawer */}
        <SavedProfilesDrawer
          isOpen={isProfilesOpen}
          profiles={savedProfiles}
          activeProfileId={activeProfileId}
          currentSummary={{
            dob: dateStr,
            tob: timeStr,
            tzOffset,
            ianaTimezone,
            city: cityLabel,
          }}
          lang={lang}
          onClose={() => setIsProfilesOpen(false)}
          onSaveNew={handleSaveNewProfile}
          onUpdateActive={handleUpdateActiveProfile}
          onLoadProfile={handleLoadProfile}
          onRenameProfile={handleRenameProfile}
          onDeleteProfile={handleDeleteProfile}
          onTogglePinProfile={handleTogglePinProfile}
          onRestoreProfiles={handleRestoreProfiles}
        />

        {/* Subtle Floating Toast for Copy Link */}
        {copiedToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl theme-btn-primary px-4 py-2.5 text-xs font-bold shadow-lg"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ta'
                ? 'ஜாதக இணைப்பு நகலெடுக்கப்பட்டது!'
                : 'Copied! Shareable chart link copied to clipboard.'}
            </span>
          </div>
        )}
      </div>

      {/* Off-Screen Page 1 Birth Chart Card for html2canvas PNG & 2-Page A4 PDF Export */}
      <ExportChartCard
        cardRef={exportCardRef}
        chart={chart}
        dasha={dasha}
        tzOffset={tzOffset}
        ianaTimezone={ianaTimezone}
        cityLabel={cityLabel}
        activeProfileName={activeProfileName}
        lang={lang}
        theme={theme}
      />

      {/* Off-Screen Page 2 Vimshottari Mahadasha Timeline Card for 2-Page A4 PDF Export */}
      <ExportDashaCard
        cardRef={exportDashaRef}
        chart={chart}
        dasha={dasha}
        tzOffset={tzOffset}
        ianaTimezone={ianaTimezone}
        cityLabel={cityLabel}
        activeProfileName={activeProfileName}
        lang={lang}
        theme={theme}
      />
    </>
  );
}
