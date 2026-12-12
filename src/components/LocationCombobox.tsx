import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Globe2, Loader2, MapPin, Search, X } from 'lucide-react';
import { CITY_PRESETS, GLOBAL_HUB_PRESETS, MODE1_CITY_PRESETS } from '../data/astrologyData';
import { buildOpenMeteoSearchUrl, lookupIanaFromCoords } from '../lib/timezone';
import type { CityPreset, GeocodingCityResult, Language } from '../types/astrology';

export interface SelectedLocationPayload {
  cityId: string;
  cityName: string;
  lat: number;
  lon: number;
  ianaTimezone: string;
}

interface LocationComboboxProps {
  cityLabel: string;
  lang: Language;
  onSelectLocation: (loc: SelectedLocationPayload) => void;
}

interface ComboboxOptionItem {
  key: string;
  label: string;
  regionText: string;
  ianaTimezone: string;
  group: 'india' | 'global' | 'remote';
  payload: SelectedLocationPayload;
}

export const LocationCombobox: React.FC<LocationComboboxProps> = ({
  cityLabel,
  lang,
  onSelectLocation,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(cityLabel);
  const [isEditing, setIsEditing] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [remoteResults, setRemoteResults] = useState<GeocodingCityResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  // Keep input synced with external cityLabel when not actively typing
  useEffect(() => {
    if (!isEditing) {
      setQuery(cityLabel);
    }
  }, [cityLabel, isEditing]);

  // Outside click closes dropdown
  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsEditing(false);
        setQuery(cityLabel);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [cityLabel]);

  // Debounced live Open-Meteo Geocoding Search (2+ characters, 300ms)
  useEffect(() => {
    const trimmed = isEditing ? query.trim() : '';
    if (!isOpen || trimmed.length < 2) {
      setRemoteResults([]);
      setIsLoading(false);
      setFetchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setFetchError(null);
      try {
        const url = buildOpenMeteoSearchUrl(trimmed);
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = (await response.json()) as {
          results?: Array<{
            id?: number;
            name: string;
            admin1?: string;
            country?: string;
            latitude: number;
            longitude: number;
            timezone?: string;
          }>;
        };
        const list: GeocodingCityResult[] = (data.results ?? []).map((item, idx) => ({
          id: String(item.id ?? `${item.name}-${idx}`),
          name: item.name,
          admin1: item.admin1,
          country: item.country,
          latitude: item.latitude,
          longitude: item.longitude,
          timezone: item.timezone,
        }));
        setRemoteResults(list);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setFetchError(
            lang === 'ta'
              ? 'ஆன்லைன் தேடல் கிடைக்கவில்லை. கீழே உள்ள நகரங்களைத் தேர்ந்தெடுக்கவும்.'
              : 'Live search unavailable. Choose a preset or enter coordinates.'
          );
          setRemoteResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, isEditing, isOpen, lang]);

  const toPresetOption = (preset: CityPreset): ComboboxOptionItem => ({
    key: `preset-${preset.id}`,
    label: lang === 'ta' ? preset.nameTa : preset.nameEn,
    regionText: lang === 'ta' ? preset.regionLabelTa ?? '' : preset.regionLabelEn ?? '',
    ianaTimezone: preset.ianaTimezone,
    group: preset.group === 'global' ? 'global' : 'india',
    payload: {
      cityId: preset.id,
      cityName: lang === 'ta' ? preset.nameTa : preset.nameEn,
      lat: preset.lat,
      lon: preset.lon,
      ianaTimezone: preset.ianaTimezone,
    },
  });

  // Build visible flat options list for keyboard navigation
  const { indiaOptions, globalOptions, remoteOptions, flatOptions } = useMemo(() => {
    const trimmed = isEditing ? query.trim().toLowerCase() : '';

    if (!trimmed) {
      const ind = CITY_PRESETS.map(toPresetOption);
      const glb = GLOBAL_HUB_PRESETS.map(toPresetOption);
      return {
        indiaOptions: ind,
        globalOptions: glb,
        remoteOptions: [] as ComboboxOptionItem[],
        flatOptions: [...ind, ...glb],
      };
    }

    const matchingPresets = MODE1_CITY_PRESETS.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(trimmed) ||
        p.nameTa.toLowerCase().includes(trimmed) ||
        (p.regionLabelEn?.toLowerCase().includes(trimmed) ?? false)
    );
    const ind = matchingPresets.filter((p) => p.group !== 'global').map(toPresetOption);
    const glb = matchingPresets.filter((p) => p.group === 'global').map(toPresetOption);

    const rem: ComboboxOptionItem[] = remoteResults.map((res) => {
      const displayParts = [res.name, res.admin1, res.country].filter(Boolean);
      const iana =
        res.timezone && res.timezone.trim()
          ? res.timezone.trim()
          : lookupIanaFromCoords(res.latitude, res.longitude) ?? 'UTC';
      const subParts = [res.admin1, res.country].filter(Boolean).join(', ');
      return {
        key: `remote-${res.id}`,
        label: res.name,
        regionText: subParts,
        ianaTimezone: iana,
        group: 'remote',
        payload: {
          cityId: `geo-${res.id}`,
          cityName: displayParts.slice(0, 2).join(', '),
          lat: Number(res.latitude.toFixed(4)),
          lon: Number(res.longitude.toFixed(4)),
          ianaTimezone: iana,
        },
      };
    });

    return {
      indiaOptions: ind,
      globalOptions: glb,
      remoteOptions: rem,
      flatOptions: [...rem, ...ind, ...glb],
    };
  }, [isEditing, query, remoteResults, lang]);

  useEffect(() => {
    setHighlightedIndex(flatOptions.length > 0 ? 0 : -1);
  }, [flatOptions.length, query]);

  const handleSelectOption = (item: ComboboxOptionItem) => {
    onSelectLocation(item.payload);
    setQuery(item.payload.cityName);
    setIsEditing(false);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % Math.max(1, flatOptions.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev <= 0 ? Math.max(0, flatOptions.length - 1) : prev - 1
      );
    } else if (e.key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && flatOptions[highlightedIndex]) {
        e.preventDefault();
        handleSelectOption(flatOptions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setIsEditing(false);
      setQuery(cityLabel);
    }
  };

  const activeDescendantId =
    isOpen && highlightedIndex >= 0 && flatOptions[highlightedIndex]
      ? `${listboxId}-opt-${highlightedIndex}`
      : undefined;

  // Map key -> index in flatOptions
  const indexByKey = useMemo(() => {
    const map = new Map<string, number>();
    flatOptions.forEach((opt, i) => map.set(opt.key, i));
    return map;
  }, [flatOptions]);

  const renderOption = (opt: ComboboxOptionItem) => {
    const idx = indexByKey.get(opt.key) ?? -1;
    const isHighlighted = idx === highlightedIndex;
    return (
      <button
        key={opt.key}
        id={`${listboxId}-opt-${idx}`}
        type="button"
        role="option"
        aria-selected={isHighlighted}
        onMouseEnter={() => setHighlightedIndex(idx)}
        onMouseDown={(e) => {
          // Prevent input blur before click registers
          e.preventDefault();
          handleSelectOption(opt);
        }}
        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
          isHighlighted
            ? 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-950 dark:text-indigo-100'
            : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2937]'
        }`}
      >
        <div className="min-w-0">
          <div className="font-bold truncate">{opt.label}</div>
          <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
            {opt.regionText ? <span>{opt.regionText} · </span> : null}
            <span className="preserve-case">{opt.ianaTimezone}</span>
          </div>
        </div>
        <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
          {opt.payload.lat.toFixed(2)}, {opt.payload.lon.toFixed(2)}
        </span>
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor="city-combobox-input"
        className="block text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-1.5"
      >
        <span className="inline-flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 theme-text-accent" aria-hidden="true" />
          {lang === 'ta' ? 'ஊர் / உலக நகரம்' : 'Location (Worldwide)'}
        </span>
      </label>

      <div className="relative">
        <Search
          className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id="city-combobox-input"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeDescendantId}
          autoComplete="off"
          value={query}
          placeholder={
            lang === 'ta' ? 'நகரத்தைத் தேடுங்கள் (எ.கா. London, Chennai)...' : 'Search any city worldwide...'
          }
          onFocus={() => {
            setIsOpen(true);
            setIsEditing(true);
            setQuery('');
          }}
          onChange={(e) => {
            setIsEditing(true);
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] pl-8 pr-8 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 theme-ring-focus transition-colors duration-300 ease-in-out"
        />

        {isOpen && query ? (
          <button
            type="button"
            aria-label={lang === 'ta' ? 'தேடலை அழி' : 'Clear city search'}
            onMouseDown={(e) => {
              e.preventDefault();
              setQuery('');
              setIsEditing(true);
              inputRef.current?.focus();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            tabIndex={-1}
            aria-label={lang === 'ta' ? 'நகரப் பட்டியலைத் திற' : 'Toggle location list'}
            onMouseDown={(e) => {
              e.preventDefault();
              if (isOpen) {
                setIsOpen(false);
                setIsEditing(false);
                setQuery(cityLabel);
              } else {
                setIsOpen(true);
                setIsEditing(true);
                setQuery('');
                inputRef.current?.focus();
              }
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {/* Dropdown Listbox */}
      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={lang === 'ta' ? 'நகரப் பரிந்துரைகள்' : 'Location suggestions'}
          className="absolute left-0 right-0 sm:w-[320px] mt-1.5 z-40 max-h-80 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#111827] shadow-lg divide-y divide-slate-100 dark:divide-[#1F2937] transition-colors duration-300 ease-in-out"
        >
          {/* Live Global Search Results */}
          {isEditing && query.trim().length >= 2 && (
            <div>
              <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#161F33] flex items-center justify-between text-[10px] font-bold tracking-wide text-slate-500 dark:text-[#94A3B8]">
                <span className="inline-flex items-center gap-1">
                  <Globe2 className="w-3 h-3" aria-hidden="true" />
                  {lang === 'ta' ? 'உலகளாவிய தேடல் முடிவுகள்' : 'Global Search Results'}
                </span>
                {isLoading && <Loader2 className="w-3 h-3 animate-spin text-indigo-500" />}
              </div>
              {fetchError ? (
                <div className="px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                  {fetchError}
                </div>
              ) : !isLoading && remoteOptions.length === 0 ? (
                <div className="px-3 py-2 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  {lang === 'ta'
                    ? 'பொருந்தும் உலக நகரங்கள் இல்லை'
                    : 'No matching cities found'}
                </div>
              ) : (
                remoteOptions.map(renderOption)
              )}
            </div>
          )}

          {/* Indian Presets */}
          {indiaOptions.length > 0 && (
            <div>
              <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#161F33] text-[10px] font-bold tracking-wide text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta' ? 'இந்திய நகரங்கள்' : 'Indian Presets'}
              </div>
              {indiaOptions.map(renderOption)}
            </div>
          )}

          {/* Global Hubs */}
          {globalOptions.length > 0 && (
            <div>
              <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#161F33] text-[10px] font-bold tracking-wide text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta' ? 'உலக முக்கிய நகரங்கள்' : 'Global Hubs'}
              </div>
              {globalOptions.map(renderOption)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
