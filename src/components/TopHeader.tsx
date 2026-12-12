import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Menu, Moon, Palette, Sun } from 'lucide-react';
import {
  AYANAMSA_OPTIONS,
  getNavModeMeta,
  NODE_OPTIONS,
  THEME_PALETTES,
} from '../data/astrologyData';
import type {
  AppMode,
  AyanamsaType,
  Language,
  NodeType,
  ThemeMode,
  ThemePaletteId,
} from '../types/astrology';

interface TopHeaderProps {
  activeMode: AppMode;
  ayanamsa: AyanamsaType;
  onAyanamsaChange: (val: AyanamsaType) => void;
  nodeType: NodeType;
  onNodeTypeChange: (val: NodeType) => void;
  lang: Language;
  onLangChange: (val: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  palette: ThemePaletteId;
  onPaletteChange: (val: ThemePaletteId) => void;
  onOpenMenu: () => void;
}

const TopHeaderInner: React.FC<TopHeaderProps> = ({
  activeMode,
  ayanamsa,
  onAyanamsaChange,
  nodeType,
  onNodeTypeChange,
  lang,
  onLangChange,
  theme,
  onToggleTheme,
  palette,
  onPaletteChange,
  onOpenMenu,
}) => {
  const isDark = theme === 'dark';
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const paletteRef = useRef<HTMLDivElement | null>(null);

  const activeModeMeta = getNavModeMeta(activeMode);
  const activePaletteMeta =
    THEME_PALETTES.find((p) => p.id === palette) ?? THEME_PALETTES[0];

  useEffect(() => {
    if (!isPaletteOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setIsPaletteOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPaletteOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isPaletteOpen]);

  return (
    <header className="md:sticky md:top-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border-b border-slate-200 dark:border-[#1F2937] transition-colors duration-200">
      <div className="max-w-[1400px] mx-auto px-3.5 sm:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-4">
        {/* Row 1 on mobile / Left+Right on desktop: Hamburger + Brand + Mode Strip + Theme/Palette/Lang */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 lg:contents">
          {/* Left Zone: Hamburger Menu + THIRUKANIDHAM Wordmark + Active Mode Strip */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 lg:order-1">
            <button
              type="button"
              data-testid="drawer-menu-button"
              onClick={onOpenMenu}
              aria-label={lang === 'ta' ? 'பட்டியலைத் திற' : 'Open navigation menu'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1F2937] text-slate-800 dark:text-[#F8FAFC] theme-ring-focus transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="theme-text-accent shrink-0 hidden sm:block"
              >
                <rect
                  x="2"
                  y="2"
                  width="20"
                  height="20"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <line x1="7" y1="2" x2="7" y2="22" stroke="currentColor" strokeWidth="1.3" />
                <line x1="17" y1="2" x2="17" y2="22" stroke="currentColor" strokeWidth="1.3" />
                <line x1="2" y1="7" x2="22" y2="7" stroke="currentColor" strokeWidth="1.3" />
                <line x1="2" y1="17" x2="22" y2="17" stroke="currentColor" strokeWidth="1.3" />
                <rect
                  x="7"
                  y="7"
                  width="10"
                  height="10"
                  className="fill-slate-100 dark:fill-[#1E293B]"
                />
                <path d="M2 5.5L5.5 2M2 7L7 2" stroke="#D97706" strokeWidth="1.3" />
              </svg>

              <span
                data-testid="brand-wordmark"
                className="font-heading text-sm sm:text-base lg:text-[17px] font-extrabold text-slate-900 dark:text-[#F8FAFC] whitespace-nowrap shrink-0"
              >
                {lang === 'ta' ? 'திருக்கணிதம்' : 'THIRUKANIDHAM'}
              </span>

              <span
                aria-hidden="true"
                className="hidden sm:inline-block h-4 w-px bg-slate-200 dark:bg-[#2D3748] shrink-0"
              />

              {/* Active Mode Badge Strip */}
              <span
                data-testid="active-mode-badge"
                className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border theme-btn-soft text-[10.5px] font-extrabold whitespace-nowrap shrink-0"
              >
                {lang === 'ta' ? activeModeMeta.titleTa : activeModeMeta.titleEn}
              </span>
            </div>
          </div>

          {/* Right Zone: 5-Color Palette Picker + Light/Dark Toggle + Compact EN / தமிழ் Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 lg:order-3">
            {/* 5-Color Theme Palette Dropdown Picker */}
            <div ref={paletteRef} className="relative">
              <button
                type="button"
                data-testid="palette-picker-button"
                aria-haspopup="menu"
                aria-expanded={isPaletteOpen}
                aria-label={lang === 'ta' ? 'வண்ணத் தீம் தேர்வு' : 'Select color theme palette'}
                title={lang === 'ta' ? activePaletteMeta.nameTa : activePaletteMeta.nameEn}
                onClick={() => setIsPaletteOpen((prev) => !prev)}
                className="h-8 sm:h-9 px-2 sm:px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1F2937] text-slate-700 dark:text-slate-200 text-xs font-bold theme-ring-focus transition-colors cursor-pointer shrink-0"
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0 border border-black/15 dark:border-white/25"
                  style={{ backgroundColor: activePaletteMeta.swatchHex }}
                  aria-hidden="true"
                />
                <Palette className="w-3.5 h-3.5 hidden sm:block opacity-75 shrink-0" aria-hidden="true" />
                <ChevronDown
                  className={`w-3 h-3 opacity-70 transition-transform ${
                    isPaletteOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isPaletteOpen && (
                <div
                  role="menu"
                  data-testid="palette-picker-menu"
                  aria-label={lang === 'ta' ? 'வண்ணத் தீம்கள்' : 'Color Theme Palettes'}
                  className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#111827] shadow-xl p-1.5 z-50 space-y-0.5"
                >
                  <div className="px-2.5 py-1 text-[10px] font-extrabold text-slate-400 dark:text-slate-500">
                    {lang === 'ta' ? 'வண்ணத் தீம்' : 'COLOR PALETTE'}
                  </div>
                  {THEME_PALETTES.map((item) => {
                    const selected = item.id === palette;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        data-testid={`palette-option-${item.id}`}
                        onClick={() => {
                          onPaletteChange(item.id);
                          setIsPaletteOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          selected
                            ? 'theme-btn-soft border'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#161F33] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 dark:border-white/25"
                            style={{ backgroundColor: item.swatchHex }}
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {lang === 'ta' ? item.nameTa : item.nameEn}
                          </span>
                        </span>
                        {selected && (
                          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              data-testid="theme-mode-toggle"
              onClick={onToggleTheme}
              aria-label={
                isDark
                  ? lang === 'ta'
                    ? 'ஒளி பயன்முறைக்கு மாற்று'
                    : 'Switch to Light Mode'
                  : lang === 'ta'
                  ? 'இருண்ட பயன்முறைக்கு மாற்று'
                  : 'Switch to Dark Mode'
              }
              title={
                isDark
                  ? lang === 'ta'
                    ? 'ஒளி பயன்முறை'
                    : 'Light Mode'
                  : lang === 'ta'
                  ? 'இருண்ட பயன்முறை'
                  : 'Dark Mode'
              }
              className="h-8 w-8 sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] text-slate-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-[#1F2937] theme-ring-focus transition-colors cursor-pointer shrink-0"
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {/* Compact EN / தமிழ் Toggle */}
            <div
              role="group"
              aria-label={lang === 'ta' ? 'மொழி' : 'Language'}
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#161F33] border border-slate-200 dark:border-[#2D3748] shrink-0"
            >
              <button
                type="button"
                data-testid="lang-en-button"
                onClick={() => onLangChange('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'en'
                    ? 'theme-btn-primary shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="lang-ta-button"
                onClick={() => onLangChange('ta')}
                aria-pressed={lang === 'ta'}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'ta'
                    ? 'theme-btn-primary shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                தமிழ்
              </button>
            </div>
          </div>
        </div>

        {/* Center Zone: Ephemeris Selectors (Ayanamsa + Node Type) */}
        <div className="grid grid-cols-2 lg:flex lg:items-center gap-2 lg:order-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <label
              htmlFor="ayanamsa-select"
              className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8] whitespace-nowrap hidden xl:inline"
            >
              {lang === 'ta' ? 'அயனாம்சம்' : 'AYANAMSA'}
            </label>
            <select
              id="ayanamsa-select"
              aria-label={lang === 'ta' ? 'அயனாம்சம்' : 'Ayanamsa'}
              value={ayanamsa}
              onChange={(e) => onAyanamsaChange(e.target.value as AyanamsaType)}
              className="w-full lg:w-auto h-8 sm:h-9 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-white dark:hover:bg-[#1F2937] px-2.5 text-xs font-bold text-slate-800 dark:text-[#F8FAFC] theme-ring-focus transition-colors cursor-pointer truncate"
            >
              {AYANAMSA_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-white dark:bg-[#111827]">
                  {lang === 'ta' ? opt.labelTa : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <label
              htmlFor="node-type-select"
              className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8] whitespace-nowrap hidden xl:inline"
            >
              {lang === 'ta' ? 'ராகு/கேது' : 'NODES'}
            </label>
            <select
              id="node-type-select"
              aria-label={lang === 'ta' ? 'ராகு/கேது வகை' : 'Node Type'}
              value={nodeType}
              onChange={(e) => onNodeTypeChange(e.target.value as NodeType)}
              className="w-full lg:w-auto h-8 sm:h-9 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-white dark:hover:bg-[#1F2937] px-2.5 text-xs font-bold text-slate-800 dark:text-[#F8FAFC] theme-ring-focus transition-colors cursor-pointer truncate"
            >
              {NODE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-white dark:bg-[#111827]">
                  {lang === 'ta' ? opt.labelTa : opt.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </header>
  );
};

export const TopHeader = React.memo(TopHeaderInner);
