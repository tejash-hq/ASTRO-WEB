import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Copy,
  RotateCcw,
  Search,
  Square,
  X,
} from 'lucide-react';
import {
  CITY_PRESETS,
  getPlanetName,
  getPlanetShort,
  getRasiName,
  PLANET_META,
  PLANET_ORDER,
  RASI_LIST,
  TIMEZONE_OPTIONS,
} from '../data/astrologyData';
import { formatWindowDurationDays, utcToLocalParts } from '../lib/ephemeris';
import {
  checkAstronomicalImpossibility,
  runReverseTimeMachine,
} from '../lib/searchEngine';
import type {
  AyanamsaType,
  ChartData,
  Language,
  NodeType,
  PlacementMap,
  PlanetId,
  RasiIndex,
  SearchMatchWindow,
  SearchProgress,
  SearchResultSummary,
} from '../types/astrology';

interface SandboxBoardProps {
  currentChart: ChartData;
  ayanamsa: AyanamsaType;
  nodeType: NodeType;
  lang: Language;
  defaultCityId: string;
  defaultLat: number;
  defaultLon: number;
  defaultTzOffset: string;
  onLoadMatchIntoBirthMode: (
    dateUtc: Date,
    lat: number,
    lon: number,
    cityId: string,
    tzOffset: string
  ) => void;
}

interface SandboxBadgeSizing {
  containerClass: string;
  pillClass: string;
  removeIconClass: string;
}

function getSandboxBadgeSizing(count: number): SandboxBadgeSizing {
  if (count <= 1) {
    return {
      containerClass: 'flex flex-wrap gap-1.5 items-center justify-center content-center flex-1 relative z-10',
      pillClass: 'inline-flex items-center gap-1.5 rounded-full pl-3.5 pr-2 py-1.5 text-sm sm:text-base font-bold shadow-2xs',
      removeIconClass: 'w-3.5 h-3.5',
    };
  }
  if (count === 2) {
    return {
      containerClass: 'flex flex-wrap gap-1.5 content-center flex-1 relative z-10',
      pillClass: 'inline-flex items-center gap-1 rounded-full pl-2.5 pr-1.5 py-1 text-xs sm:text-sm font-bold',
      removeIconClass: 'w-3 h-3',
    };
  }
  if (count <= 4) {
    return {
      containerClass: 'flex flex-wrap gap-1 content-start flex-1 relative z-10',
      pillClass: 'inline-flex items-center gap-1 rounded-full pl-2 pr-1 py-0.5 text-[11px] sm:text-xs font-bold',
      removeIconClass: 'w-2.5 h-2.5',
    };
  }
  return {
    containerClass: 'flex flex-wrap gap-0.5 content-start flex-1 relative z-10',
    pillClass: 'inline-flex items-center gap-0.5 rounded-full pl-1.5 pr-0.5 py-[1px] text-[10px] sm:text-[11px] font-bold',
    removeIconClass: 'w-2.5 h-2.5',
  };
}

export const SandboxBoard: React.FC<SandboxBoardProps> = ({
  currentChart,
  ayanamsa,
  nodeType,
  lang,
  defaultCityId,
  defaultLat,
  defaultLon,
  defaultTzOffset,
  onLoadMatchIntoBirthMode,
}) => {
  const [placements, setPlacements] = useState<PlacementMap>({});
  const [selectedToPlace, setSelectedToPlace] = useState<PlanetId | null>(null);
  const [draggedPlanet, setDraggedPlanet] = useState<PlanetId | null>(null);
  const [dragOverRasi, setDragOverRasi] = useState<RasiIndex | 'pool' | null>(null);

  // Range & Reference Controls (Mode 2 Sandbox left functionally unchanged)
  const [startYear, setStartYear] = useState<number>(1950);
  const [endYear, setEndYear] = useState<number>(2050);
  const [cityId, setCityId] = useState<string>(
    CITY_PRESETS.some((c) => c.id === defaultCityId) ? defaultCityId : 'custom'
  );
  const [lat, setLat] = useState<number>(defaultLat);
  const [lon, setLon] = useState<number>(defaultLon);
  const [tzOffset, setTzOffset] = useState<string>(defaultTzOffset);

  // Override & Search State
  const [allowPartialOverride, setAllowPartialOverride] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [progress, setProgress] = useState<SearchProgress | null>(null);
  const [result, setResult] = useState<SearchResultSummary | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const impossibilityIssues = useMemo(
    () => checkAstronomicalImpossibility(placements),
    [placements]
  );

  const placedCount = useMemo(
    () => PLANET_ORDER.filter((p) => placements[p] !== undefined).length,
    [placements]
  );

  const unassignedPlanets = useMemo(
    () => PLANET_ORDER.filter((p) => placements[p] === undefined),
    [placements]
  );

  const planetsByRasi = useMemo(() => {
    const map: Record<RasiIndex, PlanetId[]> = {
      0: [],
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
      8: [],
      9: [],
      10: [],
      11: [],
    };
    for (const p of PLANET_ORDER) {
      const r = placements[p];
      if (r !== undefined) {
        map[r].push(p);
      }
    }
    return map;
  }, [placements]);

  /**
   * Places planet in target Rasi with automatic 180-deg Rahu-Ketu auto-snap.
   */
  const placePlanet = (planet: PlanetId, rasi: RasiIndex) => {
    setPlacements((prev) => {
      const next: PlacementMap = { ...prev, [planet]: rasi };
      if (planet === 'rahu') {
        next.ketu = ((rasi + 6) % 12) as RasiIndex;
      } else if (planet === 'ketu') {
        next.rahu = ((rasi + 6) % 12) as RasiIndex;
      }
      return next;
    });
    setSelectedToPlace(null);
    setResult(null);
  };

  /**
   * Removes planet back to Unassigned pool. Removing Rahu or Ketu removes both.
   */
  const removePlanet = (planet: PlanetId) => {
    setPlacements((prev) => {
      const next: PlacementMap = { ...prev };
      delete next[planet];
      if (planet === 'rahu') {
        delete next.ketu;
      } else if (planet === 'ketu') {
        delete next.rahu;
      }
      return next;
    });
    if (selectedToPlace === planet) {
      setSelectedToPlace(null);
    }
    setResult(null);
  };

  const handleLoadCurrentSky = () => {
    const next: PlacementMap = {};
    for (const pos of currentChart.orderedPositions) {
      next[pos.id] = pos.rasi;
    }
    setPlacements(next);
    setSelectedToPlace(null);
    setResult(null);
  };

  const handleClearAll = () => {
    setPlacements({});
    setSelectedToPlace(null);
    setResult(null);
    setAllowPartialOverride(false);
  };

  const handleCityChange = (nextCityId: string) => {
    setCityId(nextCityId);
    const preset = CITY_PRESETS.find((c) => c.id === nextCityId);
    if (preset) {
      setLat(preset.lat);
      setLon(preset.lon);
      setTzOffset(preset.tzOffset);
    }
  };

  const handleRunSearch = async (forceOverride?: boolean) => {
    if (placedCount === 0) return;

    const effectiveOverride = forceOverride ?? allowPartialOverride;
    if (forceOverride !== undefined) {
      setAllowPartialOverride(forceOverride);
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    setSearchError(null);
    setResult(null);
    setProgress({
      percent: 2,
      phase: lang === 'ta' ? 'தேடல் தொடங்குகிறது...' : 'Initializing ephemeris scan...',
      matchesFound: 0,
    });

    try {
      const res = await runReverseTimeMachine(
        {
          placements,
          startYear: Math.max(1700, Math.min(2400, startYear)),
          endYear: Math.max(1700, Math.min(2400, endYear)),
          lat,
          lon,
          ayanamsaType: ayanamsa,
          nodeType,
          allowPartialOverride: effectiveOverride,
          maxResults: 120,
        },
        (p) => setProgress(p),
        controller.signal
      );
      setResult(res);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setSearchError(
          lang === 'ta'
            ? 'தேடலில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.'
            : 'An error occurred while scanning planetary windows.'
        );
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleCancelSearch = () => {
    abortRef.current?.abort();
    setIsSearching(false);
    setProgress(null);
  };

  const handleSelectWindow = (win: SearchMatchWindow) => {
    onLoadMatchIntoBirthMode(win.midpointUtc, lat, lon, cityId, tzOffset);
  };

  return (
    <div className="space-y-5">
      {/* Main 2-Column Split: Left Sandbox Board, Right Controls & Results */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols): Unassigned Pool + 4x4 Interactive South Indian Board */}
        <div className="xl:col-span-7 space-y-4">
          {/* Unassigned Graha Pool */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverRasi('pool');
            }}
            onDragLeave={() => setDragOverRasi(null)}
            onDrop={(e) => {
              e.preventDefault();
              const pid = (e.dataTransfer.getData('text/plain') || draggedPlanet) as PlanetId;
              if (pid && PLANET_ORDER.includes(pid)) {
                removePlanet(pid);
              }
              setDraggedPlanet(null);
              setDragOverRasi(null);
            }}
            data-testid="unassigned-pool"
            className={`bg-white dark:bg-[#111827] rounded-2xl border p-4 transition-colors duration-300 ease-in-out ${
              dragOverRasi === 'pool'
                ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-500/15'
                : 'border-slate-200 dark:border-[#1F2937]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {lang === 'ta'
                    ? 'ஒதுக்கப்படாத கிரகங்கள் (எந்த ராசியும்)'
                    : 'Unassigned Pool (Any Rasi)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                  {selectedToPlace
                    ? lang === 'ta'
                      ? `${getPlanetName(selectedToPlace, lang)} தேர்ந்தெடுக்கப்பட்டது — கீழே உள்ள ராசி கட்டத்தை கிளிக் செய்க`
                      : `${getPlanetName(selectedToPlace, lang)} selected — click any Rasi box below to place`
                    : lang === 'ta'
                    ? 'கிரகத்தை இழுத்து ராசியில் விடவும் அல்லது கிளிக் செய்து ராசியைத் தேர்வு செய்யவும்'
                    : 'Drag any planet into a Rasi box, or click a planet then click a Rasi box'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadCurrentSky}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-800 dark:text-indigo-300 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {lang === 'ta' ? 'தற்போதைய ஜாதகம்' : 'Copy Current Chart'}
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={placedCount === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#161F33] hover:bg-slate-50 dark:hover:bg-[#1F2937] disabled:opacity-45 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  {lang === 'ta' ? 'அனைத்தும் நீக்கு' : 'Clear All'}
                </button>
              </div>
            </div>

            {unassignedPlanets.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-[#94A3B8] py-2 text-center bg-slate-50 dark:bg-[#161F33] rounded-lg border border-dashed border-slate-200 dark:border-[#2D3748]">
                {lang === 'ta'
                  ? 'அனைத்து 10 கிரகங்களும் கட்டத்தில் வைக்கப்பட்டுள்ளன. நீக்க இங்கே இழுத்து விடவும்.'
                  : 'All 10 bodies placed on the board. Drop a planet here or click × to unassign.'}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {unassignedPlanets.map((pid) => {
                  const meta = PLANET_META[pid];
                  const isSelected = selectedToPlace === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        setDraggedPlanet(pid);
                        e.dataTransfer.setData('text/plain', pid);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedPlanet(null);
                        setDragOverRasi(null);
                      }}
                      onClick={() => setSelectedToPlace(isSelected ? null : pid)}
                      aria-pressed={isSelected}
                      aria-label={`${getPlanetName(pid, lang)} (${lang === 'ta' ? 'ஒதுக்கப்படாதது' : 'Unassigned'})`}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all cursor-grab active:cursor-grabbing ${
                        meta.badgeClass
                      } ${
                        isSelected
                          ? 'ring-2 ring-indigo-600 dark:ring-indigo-400 ring-offset-2 dark:ring-offset-[#111827] scale-[1.04]'
                          : 'hover:brightness-95 dark:hover:brightness-110'
                      }`}
                    >
                      <span>{getPlanetShort(pid, lang)}</span>
                      <span className="font-semibold opacity-85">{getPlanetName(pid, lang)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Interactive 4x4 South Indian Placement Board */}
          <div
            className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] shadow-sm p-3 sm:p-4 transition-colors duration-300 ease-in-out"
            data-testid="sandbox-south-indian-board"
          >
            <div
              data-testid="sandbox-rasi-grid-4x4"
              style={{
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gridTemplateRows: 'repeat(4, minmax(0, 1fr))',
              }}
              className="grid w-full aspect-square box-border border-2 border-indigo-900/80 dark:border-indigo-400/40 rounded-xl overflow-hidden bg-indigo-900/15 dark:bg-[#2D3748] gap-[1.5px]"
            >
              {RASI_LIST.map((rasiMeta) => {
                const isLagnaCell = placements.lagna === rasiMeta.index;
                const isDragTarget = dragOverRasi === rasiMeta.index;
                const cellPlanets = planetsByRasi[rasiMeta.index];

                return (
                  <div
                    key={rasiMeta.index}
                    style={{
                      gridRow: rasiMeta.gridRow,
                      gridColumn: rasiMeta.gridCol,
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverRasi(rasiMeta.index);
                    }}
                    onDragLeave={() => setDragOverRasi(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      const pid = (e.dataTransfer.getData('text/plain') ||
                        draggedPlanet) as PlanetId;
                      if (pid && PLANET_ORDER.includes(pid)) {
                        placePlanet(pid, rasiMeta.index);
                      }
                      setDraggedPlanet(null);
                      setDragOverRasi(null);
                    }}
                    className={`relative box-border min-w-0 min-h-0 overflow-hidden p-1.5 sm:p-2.5 flex flex-col justify-between transition-colors ${
                      isDragTarget
                        ? 'bg-indigo-100/90 dark:bg-indigo-500/25'
                        : isLagnaCell
                        ? 'bg-gradient-to-br from-amber-50/90 via-white to-cyan-50/70 dark:from-amber-500/12 dark:via-[#161F33] dark:to-cyan-500/12'
                        : selectedToPlace
                        ? 'bg-white dark:bg-[#111827] hover:bg-indigo-50/60 dark:hover:bg-indigo-500/15'
                        : 'bg-white dark:bg-[#111827]'
                    }`}
                  >
                    {/* Lagna double diagonal strokes when Lagna is placed here */}
                    {isLagnaCell && (
                      <svg
                        className="absolute top-0 left-0 w-9 h-9 sm:w-10 sm:h-10 pointer-events-none"
                        viewBox="0 0 44 44"
                        aria-hidden="true"
                      >
                        <line x1="0" y1="22" x2="22" y2="0" stroke="#D97706" strokeWidth="2.2" />
                        <line x1="0" y1="32" x2="32" y2="0" stroke="#0891B2" strokeWidth="2.2" />
                      </svg>
                    )}

                    {/* Accessible Rasi Drop / Click Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedToPlace) {
                          placePlanet(selectedToPlace, rasiMeta.index);
                        }
                      }}
                      aria-label={
                        selectedToPlace
                          ? `Place ${getPlanetName(selectedToPlace, lang)} in ${getRasiName(
                              rasiMeta.index,
                              lang
                            )}`
                          : `${getRasiName(rasiMeta.index, lang)} Rasi box`
                      }
                      className={`w-full flex items-start justify-between gap-1 text-left mb-1.5 relative z-10 ${
                        selectedToPlace ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span
                        className={`font-heading text-[10px] sm:text-xs font-bold leading-tight truncate ${
                          isLagnaCell
                            ? 'text-amber-900 dark:text-amber-300 pl-4'
                            : 'text-slate-600 dark:text-[#94A3B8]'
                        }`}
                      >
                        {lang === 'ta' ? rasiMeta.nameTa : rasiMeta.nameEn}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        {rasiMeta.index + 1}
                      </span>
                    </button>

                    {/* Placed Planet Pills (dynamically sized by cell body count) */}
                    {(() => {
                      const sizing = getSandboxBadgeSizing(cellPlanets.length);
                      return (
                        <div
                          onClick={() => {
                            if (selectedToPlace) {
                              placePlanet(selectedToPlace, rasiMeta.index);
                            }
                          }}
                          data-sandbox-cell-count={cellPlanets.length}
                          className={`${sizing.containerClass} ${
                            selectedToPlace ? 'cursor-pointer' : ''
                          }`}
                        >
                          {cellPlanets.map((pid) => {
                            const meta = PLANET_META[pid];
                            const isSelected = selectedToPlace === pid;
                            return (
                              <div
                                key={pid}
                                data-sandbox-badge={pid}
                                draggable
                                onDragStart={(e) => {
                                  setDraggedPlanet(pid);
                                  e.dataTransfer.setData('text/plain', pid);
                                  e.dataTransfer.effectAllowed = 'move';
                                }}
                                onDragEnd={() => {
                                  setDraggedPlanet(null);
                                  setDragOverRasi(null);
                                }}
                                className={`${sizing.pillClass} cursor-grab active:cursor-grabbing max-w-full ${
                                  meta.badgeClass
                                } ${isSelected ? 'ring-2 ring-indigo-600 dark:ring-indigo-400' : ''}`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedToPlace(isSelected ? null : pid);
                                  }}
                                  className="cursor-pointer whitespace-nowrap"
                                  title={lang === 'ta' ? 'நகர்த்த கிளிக் செய்க' : 'Click to move'}
                                >
                                  {getPlanetShort(pid, lang)}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removePlanet(pid);
                                  }}
                                  aria-label={`Remove ${getPlanetName(pid, lang)}`}
                                  className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/15 transition-colors cursor-pointer shrink-0"
                                >
                                  <X className={sizing.removeIconClass} aria-hidden="true" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}

              {/* Center 2x2 Courtyard */}
              <div
                style={{ gridRow: '2 / span 2', gridColumn: '2 / span 2' }}
                className="box-border min-w-0 min-h-0 overflow-hidden bg-gradient-to-b from-slate-50 via-white to-indigo-50/40 dark:from-[#161F33] dark:via-[#111827] dark:to-[#0B0F19] p-4 flex flex-col items-center justify-center text-center transition-colors duration-300 ease-in-out"
              >
                <div className="text-[11px] sm:text-xs font-bold text-indigo-700 dark:text-indigo-400">
                  {lang === 'ta' ? 'கால எந்திரம் — கிரக அமைப்பு' : 'Reverse Time-Machine Sandbox'}
                </div>
                <div className="mt-1.5 text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {placedCount} / 10
                </div>
                <div className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                  {lang === 'ta' ? 'கிரகங்கள் அமைக்கப்பட்டுள்ளன' : 'Bodies Placed'}
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-[#1F2937] max-w-[230px] text-[11px] text-slate-500 dark:text-[#94A3B8] leading-relaxed">
                  {lang === 'ta'
                    ? 'ராகு–கேது தானாகவே 180° எதிரெதிர் ராசிகளில் அமையும்.'
                    : 'Rahu & Ketu auto-snap 180° opposite (7th house axis).'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Range & Reference Controls + Impossibility Warning + Results */}
        <div className="xl:col-span-5 space-y-4">
          {/* Range & Reference Controls Card */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 space-y-4 transition-colors duration-300 ease-in-out">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                {lang === 'ta' ? 'தேடல் வரம்பு & இடம்' : 'Search Range & Location'}
              </h3>
              <div className="flex items-center gap-1">
                {[
                  { label: '1950–2050', s: 1950, e: 2050 },
                  { label: '2000–2030', s: 2000, e: 2030 },
                  { label: '1800–2200', s: 1800, e: 2200 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setStartYear(preset.s);
                      setEndYear(preset.e);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      startYear === preset.s && endYear === preset.e
                        ? 'bg-indigo-100 dark:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200'
                        : 'bg-slate-100 dark:bg-[#161F33] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-200 dark:hover:bg-[#1F2937]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="start-year-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1"
                >
                  {lang === 'ta' ? 'தொடக்க ஆண்டு' : 'Start Year'}
                </label>
                <input
                  id="start-year-input"
                  type="number"
                  min="1700"
                  max="2400"
                  value={startYear}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!Number.isNaN(v)) setStartYear(v);
                  }}
                  className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-3 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="end-year-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1"
                >
                  {lang === 'ta' ? 'இறுதி ஆண்டு' : 'End Year'}
                </label>
                <input
                  id="end-year-input"
                  type="number"
                  min="1700"
                  max="2400"
                  value={endYear}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!Number.isNaN(v)) setEndYear(v);
                  }}
                  className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-3 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Reference Location for Lagna Window (Mode 2 Unchanged) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sandbox-city-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1"
                >
                  {lang === 'ta' ? 'லக்ன நகரம்' : 'Reference City (Lagna)'}
                </label>
                <select
                  id="sandbox-city-select"
                  value={cityId}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {CITY_PRESETS.map((city) => (
                    <option key={city.id} value={city.id} className="bg-white dark:bg-[#111827]">
                      {lang === 'ta' ? city.nameTa : city.nameEn}
                    </option>
                  ))}
                  <option value="custom" className="bg-white dark:bg-[#111827]">
                    {lang === 'ta' ? 'தனிப்பயன்' : 'Custom Lat / Long'}
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="sandbox-tz-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1"
                >
                  {lang === 'ta' ? 'நேர மண்டலம்' : 'Display Timezone'}
                </label>
                <select
                  id="sandbox-tz-select"
                  value={tzOffset}
                  onChange={(e) => setTzOffset(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz.value} value={tz.value} className="bg-white dark:bg-[#111827]">
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sandbox-lat"
                  className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1"
                >
                  {lang === 'ta' ? 'அட்சரேகை (°N)' : 'Latitude (°N)'}
                </label>
                <input
                  id="sandbox-lat"
                  type="number"
                  step="0.0001"
                  value={lat}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) {
                      setLat(v);
                      setCityId('custom');
                    }
                  }}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="sandbox-lon"
                  className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1"
                >
                  {lang === 'ta' ? 'தீர்க்கரேகை (°E)' : 'Longitude (°E)'}
                </label>
                <input
                  id="sandbox-lon"
                  type="number"
                  step="0.0001"
                  value={lon}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) {
                      setLon(v);
                      setCityId('custom');
                    }
                  }}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Astronomical Impossibility Warning Banner */}
            {impossibilityIssues.length > 0 && (
              <div
                role="alert"
                data-testid="impossibility-warning-banner"
                className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/12 p-3.5 space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <div className="text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-200">
                      {lang === 'ta'
                        ? 'வானியல் சாத்தியமற்ற அமைப்பு கண்டறியப்பட்டது'
                        : 'Astronomical Constraint Warning'}
                    </div>
                    {impossibilityIssues.map((issue) => (
                      <p
                        key={issue.pair.join('-')}
                        className="text-xs text-amber-900 dark:text-amber-200/90 leading-relaxed"
                      >
                        {issue.planet2 === 'mercury'
                          ? lang === 'ta'
                            ? `சூரியன் (${getRasiName(issue.rasi1, lang)}) மற்றும் புதன் (${getRasiName(
                                issue.rasi2,
                                lang
                              )}) ${issue.signDistance} ராசிகள் இடைவெளியில் உள்ளன. புதனின் அதிகபட்ச கோண விலகல் ~28° என்பதால், அவை ஒரே ராசியில் அல்லது அடுத்த ராசியில் (அதிகபட்சம் 1 ராசி) மட்டுமே இருக்க முடியும்.`
                            : `Sun (${getRasiName(issue.rasi1, lang)}) and Mercury (${getRasiName(
                                issue.rasi2,
                                lang
                              )}) are ${issue.signDistance} signs apart. Mercury's maximum elongation from the Sun is ~28°, so an exact 100% simultaneous match cannot occur beyond 1 sign.`
                          : lang === 'ta'
                          ? `சூரியன் (${getRasiName(issue.rasi1, lang)}) மற்றும் சுக்கிரன் (${getRasiName(
                              issue.rasi2,
                              lang
                            )}) ${issue.signDistance} ராசிகள் இடைவெளியில் உள்ளன. சுக்கிரனின் அதிகபட்ச கோண விலகல் ~47.8° என்பதால், 2 ராசிகளுக்கு மேல் இடைவெளியில் முழு பொருத்தம் சாத்தியமில்லை.`
                          : `Sun (${getRasiName(issue.rasi1, lang)}) and Venus (${getRasiName(
                              issue.rasi2,
                              lang
                            )}) are ${issue.signDistance} signs apart. Venus's maximum elongation from the Sun is ~47.8°, so an exact 100% simultaneous match cannot occur beyond 2 signs.`}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/80 dark:border-amber-500/30">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowPartialOverride}
                      onChange={(e) => setAllowPartialOverride(e.target.checked)}
                      className="rounded border-amber-500 text-indigo-700 focus:ring-indigo-500"
                    />
                    {lang === 'ta'
                      ? 'மீறி மிக நெருக்கமான பகுதி பொருத்தங்களைக் காட்டு'
                      : 'Override & Show Closest Partial Matches'}
                  </label>
                </div>
              </div>
            )}

            {/* Primary Search / Cancel Controls */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={
                  placedCount === 0 ||
                  isSearching ||
                  (impossibilityIssues.length > 0 && !allowPartialOverride)
                }
                onClick={() => handleRunSearch()}
                className={`flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  impossibilityIssues.length > 0 && allowPartialOverride
                    ? 'bg-amber-700 hover:bg-amber-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white'
                    : 'bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 disabled:bg-slate-300 dark:disabled:bg-[#1F2937] disabled:text-slate-500 dark:disabled:text-slate-500 text-white'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                {impossibilityIssues.length > 0 && allowPartialOverride
                  ? lang === 'ta'
                    ? 'மிக நெருக்கமான பகுதி பொருத்தங்களைத் தேடு'
                    : 'Find Closest Partial Matches'
                  : lang === 'ta'
                  ? 'பொருந்தும் தேதிகளைக் காண்க'
                  : 'Find Matching Dates'}
              </button>

              {isSearching && (
                <button
                  type="button"
                  onClick={handleCancelSearch}
                  className="h-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/35 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  {lang === 'ta' ? 'நிறுத்து' : 'Cancel'}
                </button>
              )}
            </div>

            {/* Live Progress Bar */}
            {isSearching && progress && (
              <div className="space-y-1.5 pt-1" role="status" aria-live="polite">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                  <span className="truncate pr-2">{progress.phase}</span>
                  <span className="tabular-nums text-indigo-700 dark:text-indigo-400 font-bold shrink-0">
                    {progress.percent}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#1F2937] overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 dark:bg-indigo-400 rounded-full transition-all duration-150"
                    style={{ width: `${Math.max(4, progress.percent)}%` }}
                  />
                </div>
              </div>
            )}

            {searchError && (
              <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 rounded-lg px-3 py-2">
                {searchError}
              </div>
            )}
          </div>

          {/* Search Results Card */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] overflow-hidden transition-colors duration-300 ease-in-out">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                {lang === 'ta' ? 'பொருந்தும் கால இடைவெளிகள்' : 'Matching Date Windows'}
              </h3>
              {result && (
                <span className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  {result.windows.length}{' '}
                  {lang === 'ta' ? 'முடிவுகள்' : result.windows.length === 1 ? 'window' : 'windows'}{' '}
                  · {result.elapsedMs}ms
                </span>
              )}
            </div>

            {!result ? (
              <div className="px-5 py-8 text-center text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8]">
                {placedCount === 0
                  ? lang === 'ta'
                    ? 'தேடலைத் தொடங்க குறைந்தது ஒரு கிரகத்தையாவது ராசி கட்டத்தில் வைக்கவும்.'
                    : 'Place one or more planets on the South Indian board to search historical & future alignments.'
                  : lang === 'ta'
                  ? 'பொருந்தும் தேதிகளைக் காண மேலே உள்ள தேடல் பொத்தானை அழுத்தவும்.'
                  : 'Click "Find Matching Dates" to scan real ephemeris transits across your chosen years.'}
              </div>
            ) : result.windows.length === 0 ? (
              <div className="px-5 py-8 text-center space-y-2">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {lang === 'ta'
                    ? 'இந்த ஆண்டு வரம்பில் பொருந்தும் தேதிகள் இல்லை.'
                    : 'No matching windows found in this year range.'}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {lang === 'ta'
                    ? 'ஆண்டு வரம்பை விரிவாக்கவும் அல்லது சில கிரகங்களை நீக்கி முயற்சிக்கவும்.'
                    : 'Try expanding the year range or enabling Partial-Match Override.'}
                </p>
              </div>
            ) : (
              <div>
                {/* Partial-Match Fallback Notice */}
                {result.usedPartialFallback && (
                  <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-500/15 border-b border-amber-200 dark:border-amber-500/30 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    {lang === 'ta'
                      ? `100% முழு பொருத்தம் இல்லை — அதிகபட்சம் ${result.bestMatchedCount} / ${result.totalPlaced} கிரகங்கள் பொருந்தும் மிக நெருக்கமான தேதிகள் காட்டப்படுகின்றன.`
                      : `Showing closest partial matches: ${result.bestMatchedCount} / ${result.totalPlaced} Placed Bodies Matched.`}
                  </div>
                )}

                {result.truncated && (
                  <div className="px-4 py-2 bg-slate-50 dark:bg-[#161F33] border-b border-slate-200 dark:border-[#1F2937] text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
                    {lang === 'ta'
                      ? 'முதல் 120 கால இடைவெளிகள் காட்டப்படுகின்றன. துல்லியத்திற்கு மேலும் கிரகங்களைச் சேர்க்கவும்.'
                      : 'Showing first 120 windows. Add more planets or narrow the year range for fewer results.'}
                  </div>
                )}

                <div
                  className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#1F2937]"
                  data-testid="search-results-list"
                >
                  {result.windows.map((win) => {
                    const startLocal = utcToLocalParts(win.startUtc, tzOffset);
                    const endLocal = utcToLocalParts(win.endUtc, tzOffset);
                    const sameDay = startLocal.dateStr === endLocal.dateStr;

                    return (
                      <button
                        key={win.id}
                        type="button"
                        onClick={() => handleSelectWindow(win)}
                        className="w-full px-4 py-3 text-left hover:bg-indigo-50/60 dark:hover:bg-indigo-500/15 transition-colors flex flex-col gap-1.5 cursor-pointer group"
                      >
                        <div className="flex items-center gap-2 w-full">
                          <div className="flex-1 min-w-0 text-xs sm:text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                            {sameDay ? (
                              <>
                                {startLocal.displayDate}{' '}
                                <span className="text-indigo-700 dark:text-indigo-400">
                                  {startLocal.timeStr.slice(0, 5)} – {endLocal.timeStr.slice(0, 5)}
                                </span>
                              </>
                            ) : (
                              <>
                                {startLocal.displayDateTime}{' '}
                                <span className="text-slate-400 dark:text-slate-500">→</span>{' '}
                                {endLocal.displayDateTime}
                              </>
                            )}
                          </div>
                          <span
                            data-testid="window-duration-days"
                            className="w-[74px] sm:w-[82px] text-right text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums whitespace-nowrap shrink-0"
                          >
                            {formatWindowDurationDays(win.startUtc, win.endUtc, lang)}
                          </span>
                          <span className="inline-flex items-center justify-end gap-1 w-[46px] sm:w-[50px] text-[11px] font-bold text-indigo-700 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform shrink-0">
                            {lang === 'ta' ? 'திற' : 'Load'}
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`font-bold ${
                              win.isExact
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {win.matchedCount} / {win.totalPlaced}{' '}
                            {lang === 'ta' ? 'பொருத்தம்' : 'Matched'}
                          </span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500 dark:text-[#94A3B8] tabular-nums">
                            UTC{tzOffset}
                          </span>
                          {win.hasLagnaWindow && (
                            <>
                              <span
                                className="text-slate-300 dark:text-slate-600"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <span className="text-cyan-800 dark:text-cyan-300 font-semibold">
                                {lang === 'ta' ? 'லக்ன நேரம்' : 'Lagna Rising Window'}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Mismatched Planets Breakdown for Partial Matches */}
                        {win.mismatches.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {win.mismatches.map((mm) => (
                              <span
                                key={mm.planetId}
                                className="inline-flex items-center gap-1 text-[11px] bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/35 rounded-md px-2 py-0.5 font-medium"
                              >
                                <strong className="font-bold">
                                  {getPlanetName(mm.planetId, lang)}
                                </strong>
                                : {getRasiName(mm.actualRasi, lang)}{' '}
                                <span className="opacity-75">
                                  ({lang === 'ta' ? 'தேவை' : 'wanted'}{' '}
                                  {getRasiName(mm.targetRasi, lang)})
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
