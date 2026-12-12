import React, { useEffect } from 'react';
import {
  Bookmark,
  BookOpen,
  Calendar,
  Compass,
  HeartHandshake,
  SunMedium,
  X,
} from 'lucide-react';
import { NAV_MODE_ITEMS } from '../data/astrologyData';
import type { AppMode, Language } from '../types/astrology';

interface NavigationDrawerProps {
  isOpen: boolean;
  activeMode: AppMode;
  savedCount: number;
  lang: Language;
  onClose: () => void;
  onSelectMode: (mode: AppMode) => void;
  onOpenSavedProfiles: () => void;
}

const MODE_ICONS: Record<AppMode, React.ComponentType<{ className?: string }>> = {
  birth: Calendar,
  panchangam: SunMedium,
  porutham: HeartHandshake,
  sandbox: Compass,
  study: BookOpen,
};

const NavigationDrawerInner: React.FC<NavigationDrawerProps> = ({
  isOpen,
  activeMode,
  savedCount,
  lang,
  onClose,
  onSelectMode,
  onOpenSavedProfiles,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-start no-print">
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-slate-950/45 dark:bg-black/70 backdrop-blur-[1px] transition-opacity"
      />

      {/* Slide-out Left Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'ta' ? 'பட்டியல்' : 'MENU'}
        data-testid="navigation-drawer"
        className="relative z-10 w-[300px] max-w-[85vw] bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-[#1F2937] shadow-2xl h-full flex flex-col transition-colors duration-200"
      >
        {/* Top Header: Strictly MENU / பட்டியல் above divider */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1F2937] flex items-center justify-between gap-3">
          <h2
            data-testid="navigation-drawer-title"
            className="font-heading text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC]"
          >
            {lang === 'ta' ? 'பட்டியல்' : 'MENU'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ta' ? 'பட்டியலை மூடு' : 'Close menu'}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1F2937] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 5 Navigation Mode Items */}
        <nav
          aria-label={lang === 'ta' ? 'முதன்மை வழிசெலுத்தல்' : 'Primary navigation'}
          className="flex-1 overflow-y-auto p-3 space-y-1.5"
        >
          {NAV_MODE_ITEMS.map((item) => {
            const Icon = MODE_ICONS[item.id];
            const isActive = activeMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-item-${item.id}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectMode(item.id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left border transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'theme-btn-soft shadow-2xs'
                    : 'border-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#161F33]'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                    isActive
                      ? 'theme-btn-primary border-transparent'
                      : 'bg-slate-100 dark:bg-[#161F33] border-slate-200/80 dark:border-[#2D3748] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={`font-heading text-xs sm:text-[13px] font-extrabold leading-tight truncate ${
                      isActive ? 'theme-text-accent' : 'text-slate-900 dark:text-[#F8FAFC]'
                    }`}
                  >
                    {lang === 'ta' ? item.titleTa : item.titleEn}
                  </div>
                  <div className="text-[10.5px] font-medium text-slate-500 dark:text-[#94A3B8] mt-0.5 truncate">
                    {lang === 'ta' ? item.subtitleTa : item.subtitleEn}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bottom Pinned Saved Charts Action */}
        <div className="p-3.5 border-t border-slate-200 dark:border-[#1F2937] bg-slate-50/75 dark:bg-[#0B0F19]/60">
          <button
            type="button"
            data-testid="drawer-saved-charts-button"
            onClick={() => {
              onClose();
              onOpenSavedProfiles();
            }}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#161F33] flex items-center justify-between gap-2 text-xs font-extrabold text-slate-900 dark:text-[#F8FAFC] shadow-2xs transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Bookmark className="w-4 h-4 theme-text-accent shrink-0" aria-hidden="true" />
              <span className="truncate">
                {lang === 'ta' ? 'சேமித்த ஜாதகங்கள்' : 'SAVED CHARTS'}
              </span>
            </span>
            <span
              data-testid="drawer-saved-count"
              className="px-2 py-0.5 rounded-full theme-btn-soft border text-[11px] font-extrabold tabular-nums shrink-0"
            >
              {savedCount}
            </span>
          </button>
        </div>
      </aside>
    </div>
  );
};

export const NavigationDrawer = React.memo(NavigationDrawerInner);
