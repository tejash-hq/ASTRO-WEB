import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  Edit3,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  getAyanamsaLabel,
  getNakshatraName,
  getRasiName,
  NAKSHATRA_LIST,
  RASI_LIST,
} from '../data/astrologyData';
import { computeChart, localDateTimeToUtc } from '../lib/ephemeris';
import {
  exportProfilesBackupJson,
  parseAndMergeProfilesBackup,
  sortSavedProfiles,
} from '../lib/profiles';
import { formatOffsetMinutes } from '../lib/timezone';
import type { Language, RasiIndex, SavedProfile } from '../types/astrology';

interface SavedProfilesDrawerProps {
  isOpen: boolean;
  profiles: SavedProfile[];
  activeProfileId: string | null;
  currentSummary?: {
    dob: string;
    tob: string;
    tzOffset: string;
    ianaTimezone: string;
    city: string;
  };
  lang: Language;
  isPickerOnly?: boolean;
  pickerTitle?: string;
  onClose: () => void;
  onSaveNew?: (name: string, notes: string) => void;
  onUpdateActive?: (id: string) => void;
  onLoadProfile: (profile: SavedProfile) => void;
  onRenameProfile?: (id: string, nextName: string, nextNotes: string) => void;
  onDeleteProfile?: (id: string) => void;
  onTogglePinProfile?: (id: string) => void;
  onRestoreProfiles?: (mergedProfiles: SavedProfile[]) => void;
}

interface ProfileAstroSummary {
  lagnaRasi: RasiIndex;
  moonRasi: RasiIndex;
  nakshatraIndex: number;
  searchHaystack: string;
}

const SavedProfilesDrawerInner: React.FC<SavedProfilesDrawerProps> = ({
  isOpen,
  profiles,
  activeProfileId,
  currentSummary,
  lang,
  isPickerOnly = false,
  pickerTitle,
  onClose,
  onSaveNew,
  onUpdateActive,
  onLoadProfile,
  onRenameProfile,
  onDeleteProfile,
  onTogglePinProfile,
  onRestoreProfiles,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [backupFeedback, setBackupFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const sortedProfiles = useMemo(() => sortSavedProfiles(profiles), [profiles]);

  // Memoize Lagna Rasi, Moon Rasi, and Birth Nakshatra per profile for instant search across EN + TA
  const astroIndex = useMemo(() => {
    const map = new Map<string, ProfileAstroSummary>();
    for (const p of sortedProfiles) {
      const tzOffset = formatOffsetMinutes(p.tz);
      const utcDate = localDateTimeToUtc(p.dob, p.tob, tzOffset);
      const c = computeChart(utcDate, p.lat, p.lon, p.ayanamsa, p.node);
      const lagnaRasi = c.positions.lagna.rasi;
      const moonRasi = c.positions.moon.rasi;
      const nakshatraIndex = c.positions.moon.nakshatraIndex;

      const lagnaMeta = RASI_LIST[lagnaRasi];
      const moonMeta = RASI_LIST[moonRasi];
      const nakMeta = NAKSHATRA_LIST[nakshatraIndex];

      const haystack = [
        p.name,
        p.notes ?? '',
        p.city,
        p.dob,
        lagnaMeta.nameEn,
        lagnaMeta.nameTa,
        moonMeta.nameEn,
        moonMeta.nameTa,
        nakMeta.nameEn,
        nakMeta.nameTa,
      ]
        .join(' ')
        .toLowerCase();

      map.set(p.id, {
        lagnaRasi,
        moonRasi,
        nakshatraIndex,
        searchHaystack: haystack,
      });
    }
    return map;
  }, [sortedProfiles]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedProfiles;
    return sortedProfiles.filter((p) => {
      const entry = astroIndex.get(p.id);
      if (entry) return entry.searchHaystack.includes(q);
      return (
        p.name.toLowerCase().includes(q) ||
        (p.notes?.toLowerCase().includes(q) ?? false) ||
        p.city.toLowerCase().includes(q) ||
        p.dob.includes(q)
      );
    });
  }, [sortedProfiles, astroIndex, searchQuery]);

  if (!isOpen) return null;

  const activeProfile = sortedProfiles.find((p) => p.id === activeProfileId) ?? null;

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveNew) return;
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFormError(
        lang === 'ta' ? 'ஜாதகப் பெயரை உள்ளிடவும்.' : 'Please enter a profile name.'
      );
      return;
    }
    setFormError(null);
    onSaveNew(trimmed, notesInput.trim());
    setNameInput('');
    setNotesInput('');
  };

  const startEditing = (profile: SavedProfile) => {
    setEditingId(profile.id);
    setEditName(profile.name);
    setEditNotes(profile.notes ?? '');
  };

  const saveEdit = (id: string) => {
    if (!onRenameProfile) return;
    const trimmed = editName.trim();
    if (!trimmed) return;
    onRenameProfile(id, trimmed, editNotes.trim());
    setEditingId(null);
  };

  const handleBackupDownload = () => {
    const json = exportProfilesBackupJson(sortedProfiles);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Thirukanidham_Profiles_Backup_${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    setBackupFeedback({
      kind: 'success',
      message:
        lang === 'ta'
          ? `${sortedProfiles.length} ஜாதகங்கள் JSON காப்புப் பிரதியாகப் பதிவிறக்கப்பட்டன.`
          : `Exported ${sortedProfiles.length} profiles to JSON backup.`,
    });
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onRestoreProfiles) return;
    try {
      const text = await file.text();
      const result = parseAndMergeProfilesBackup(text, sortedProfiles);
      if (result.error) {
        setBackupFeedback({
          kind: 'error',
          message:
            lang === 'ta'
              ? 'செல்லுபடியாகாத JSON காப்புப் பிரதி கோப்பு.'
              : 'Invalid or unsupported JSON backup file.',
        });
        return;
      }
      onRestoreProfiles(result.merged);
      setBackupFeedback({
        kind: 'success',
        message:
          lang === 'ta'
            ? `${result.importedCount} புதிய ஜாதகங்கள் சேர்க்கப்பட்டன (${result.skippedDuplicates} நகல்கள் தவிர்க்கப்பட்டன).`
            : `Imported ${result.importedCount} profiles (${result.skippedDuplicates} duplicates skipped).`,
      });
    } catch {
      setBackupFeedback({
        kind: 'error',
        message:
          lang === 'ta' ? 'கோப்பைப் படிக்க முடியவில்லை.' : 'Could not read selected backup file.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/45 dark:bg-black/65 backdrop-blur-[1px] transition-opacity"
      />

      {/* Slide-Over Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          pickerTitle ?? (lang === 'ta' ? 'சேமித்த ஜாதகங்கள்' : 'Saved Charts & Profiles')
        }
        data-testid="saved-profiles-drawer"
        className="relative z-10 w-full max-w-md bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-[#1F2937] shadow-2xl h-full flex flex-col transition-colors duration-200"
      >
        {/* Header + Optional Backup / Restore (.JSON) Controls */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1F2937] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Bookmark className="w-4 h-4 theme-text-accent shrink-0" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 dark:text-[#F8FAFC] truncate">
                {pickerTitle ?? (lang === 'ta' ? 'சேமித்த ஜாதகங்கள்' : 'SAVED PROFILES')}
              </h2>
              <span className="text-xs font-bold text-slate-500 dark:text-[#94A3B8] tabular-nums shrink-0">
                ({sortedProfiles.length})
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ta' ? 'மூடு' : 'Close saved profiles drawer'}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1F2937] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {!isPickerOnly && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="profiles-backup-button"
                onClick={handleBackupDownload}
                disabled={sortedProfiles.length === 0}
                className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1F2937] disabled:opacity-45 text-slate-700 dark:text-slate-200 text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap px-2.5"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'ta' ? 'காப்பு (.JSON)' : 'BACKUP (.JSON)'}</span>
              </button>

              <button
                type="button"
                data-testid="profiles-restore-button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-lg border theme-btn-soft text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap px-2.5"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'ta' ? 'மீட்டெடு (.JSON)' : 'RESTORE (.JSON)'}</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                data-testid="profiles-restore-file-input"
                onChange={handleRestoreFileChange}
                className="hidden"
              />
            </div>
          )}

          {backupFeedback && !isPickerOnly && (
            <div
              role="status"
              data-testid="profiles-backup-feedback"
              className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                backupFeedback.kind === 'error'
                  ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300'
                  : 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              <span>{backupFeedback.message}</span>
              <button
                type="button"
                onClick={() => setBackupFeedback(null)}
                aria-label={lang === 'ta' ? 'அறிவிப்பை மூடு' : 'Dismiss message'}
                className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Save Current Chart Form (hidden when isPickerOnly) */}
        {!isPickerOnly && currentSummary && onSaveNew && (
          <div className="p-4 border-b border-slate-200 dark:border-[#1F2937] bg-slate-50/70 dark:bg-[#161F33]/60 space-y-2.5">
            <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              {lang === 'ta' ? 'தற்போதைய ஜாதகத்தைச் சேமி' : 'SAVE CURRENT BIRTH CHART'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {currentSummary.dob} · {currentSummary.tob} · UTC{currentSummary.tzOffset} (
              <span className="preserve-case">{currentSummary.ianaTimezone}</span>) ·{' '}
              {currentSummary.city}
            </div>

            <form onSubmit={handleSaveSubmit} className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="profile-name-input"
                    className="block text-[11px] font-bold text-slate-600 dark:text-[#94A3B8] mb-1"
                  >
                    {lang === 'ta' ? 'பெயர்' : 'PROFILE NAME'}
                  </label>
                  <input
                    id="profile-name-input"
                    type="text"
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={
                      lang === 'ta' ? 'எ.கா. கார்த்திக்' : 'E.G. ARJUN SHARMA'
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#0B0F19] px-3 text-xs font-medium text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 theme-ring-focus"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-notes-input"
                    className="block text-[11px] font-bold text-slate-600 dark:text-[#94A3B8] mb-1"
                  >
                    {lang === 'ta' ? 'குறிப்புகள் (விருப்பம்)' : 'NOTES (OPTIONAL)'}
                  </label>
                  <input
                    id="profile-notes-input"
                    type="text"
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder={
                      lang === 'ta' ? 'மருத்துவமனை நேரம்...' : 'HOSPITAL TIME, NOTES...'
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#0B0F19] px-3 text-xs font-medium text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 theme-ring-focus"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="submit"
                  className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg theme-btn-primary text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap px-3"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {lang === 'ta' ? 'புதியதாக சேமி' : 'SAVE PROFILE'}
                </button>

                {activeProfile && onUpdateActive && (
                  <button
                    type="button"
                    onClick={() => onUpdateActive(activeProfile.id)}
                    className="h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border theme-btn-soft text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap px-3"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    {lang === 'ta' ? 'புதுப்பி' : 'UPDATE ACTIVE'}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Instant Search Bar (Name, Notes, City, DOB, Lagna Rasi, Moon Rasi, Birth Nakshatra EN+TA) */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#111827]">
          <div className="relative flex items-center">
            <Search
              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="saved-profiles-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={
                lang === 'ta'
                  ? 'ஜாதகங்களைத் தேடு (பெயர், ராசி, நட்சத்திரம், ஊர்)'
                  : 'Search saved profiles by name, Rasi, Nakshatra, city, or DOB'
              }
              placeholder={
                lang === 'ta'
                  ? 'பெயர், ராசி, நட்சத்திரம், ஊர் தேடு...'
                  : 'SEARCH NAME, RASI, NAKSHATRA, CITY, DOB...'
              }
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] pl-8 pr-8 text-xs font-medium text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 theme-ring-focus transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={lang === 'ta' ? 'தேடலை அழி' : 'Clear search'}
                className="absolute right-2.5 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Saved Profiles List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {sortedProfiles.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <FolderOpen
                className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {lang === 'ta' ? 'சேமித்த ஜாதகங்கள் இல்லை' : 'NO SAVED PROFILES YET'}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta'
                  ? 'மேலே பெயர் கொடுத்து தற்போதைய ஜாதகத்தைச் சேமிக்கவும்.'
                  : 'Save your current birth chart above for one-click reload anytime.'}
              </p>
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-1.5">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {lang === 'ta' ? 'பொருந்தும் ஜாதகங்கள் இல்லை' : 'NO MATCHING PROFILES'}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta'
                  ? 'வேறு பெயர், ராசி அல்லது நட்சத்திரத்தை முயற்சிக்கவும்.'
                  : 'Try another name, Rasi, Nakshatra, city, or birth date.'}
              </p>
            </div>
          ) : (
            filteredProfiles.map((profile) => {
              const isActive = profile.id === activeProfileId;
              const isEditingRow = editingId === profile.id;
              const tzStr = formatOffsetMinutes(profile.tz);
              const summary = astroIndex.get(profile.id);

              return (
                <div
                  key={profile.id}
                  data-testid="saved-profile-card"
                  data-pinned={profile.isPinned ? 'true' : 'false'}
                  className={`rounded-xl border p-3.5 space-y-2 transition-colors duration-200 ${
                    isActive
                      ? 'theme-btn-soft'
                      : 'border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#161F33]/50'
                  }`}
                >
                  {isEditingRow ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        aria-label={lang === 'ta' ? 'பெயரைத் திருத்து' : 'Edit profile name'}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full h-8 rounded-lg border border-slate-300 dark:border-[#2D3748] bg-white dark:bg-[#0B0F19] px-2.5 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] theme-ring-focus"
                      />
                      <input
                        type="text"
                        aria-label={lang === 'ta' ? 'குறிப்பைத் திருத்து' : 'Edit profile notes'}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder={lang === 'ta' ? 'குறிப்புகள்' : 'NOTES'}
                        className="w-full h-8 rounded-lg border border-slate-300 dark:border-[#2D3748] bg-white dark:bg-[#0B0F19] px-2.5 text-xs text-slate-700 dark:text-slate-300 theme-ring-focus"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 rounded-md text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1F2937] cursor-pointer"
                        >
                          {lang === 'ta' ? 'ரத்து' : 'CANCEL'}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(profile.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md theme-btn-primary text-xs font-extrabold cursor-pointer"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          {lang === 'ta' ? 'சேமி' : 'SAVE'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC] truncate">
                              {profile.name}
                            </h3>
                            {isActive && !isPickerOnly && (
                              <span className="text-[10px] font-extrabold theme-btn-primary px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                                {lang === 'ta' ? 'தற்போதையது' : 'LOADED'}
                              </span>
                            )}
                          </div>
                          {profile.notes && (
                            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 line-clamp-2">
                              {profile.notes}
                            </p>
                          )}
                        </div>

                        {!isPickerOnly && onTogglePinProfile ? (
                          <button
                            type="button"
                            data-testid={`pin-profile-${profile.id}`}
                            onClick={() => onTogglePinProfile(profile.id)}
                            aria-pressed={Boolean(profile.isPinned)}
                            aria-label={
                              profile.isPinned
                                ? `Unpin "${profile.name}"`
                                : `Pin "${profile.name}"`
                            }
                            title={
                              profile.isPinned
                                ? lang === 'ta'
                                  ? 'பின் நீக்கு'
                                  : 'UNPIN'
                                : lang === 'ta'
                                ? 'மேலே பின் செய்'
                                : 'PIN TO TOP'
                            }
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                              profile.isPinned
                                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                                : 'text-slate-400 dark:text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-[#1F2937]'
                            }`}
                          >
                            <Star
                              className={`w-4 h-4 ${profile.isPinned ? 'fill-amber-400' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        ) : isPickerOnly && profile.isPinned ? (
                          <span
                            data-testid={`picker-pinned-star-${profile.id}`}
                            title={lang === 'ta' ? 'பின் செய்யப்பட்டது' : 'PINNED'}
                            className="p-1.5 text-amber-500 shrink-0"
                          >
                            <Star className="w-4 h-4 fill-amber-400" aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] space-y-0.5 tabular-nums">
                        <div>
                          {profile.dob} · {profile.tob} · UTC{tzStr}
                        </div>
                        <div className="truncate">
                          {profile.city} (
                          <span className="preserve-case">{profile.ianaTimezone}</span>) ·{' '}
                          {getAyanamsaLabel(profile.ayanamsa, lang)}
                        </div>
                        {summary && (
                          <div className="text-[10.5px] font-semibold text-slate-700 dark:text-slate-300 truncate pt-0.5">
                            {lang === 'ta' ? 'லக்' : 'ASC'}: {getRasiName(summary.lagnaRasi, lang)}{' '}
                            · {lang === 'ta' ? 'ராசி' : 'MOON'}:{' '}
                            {getRasiName(summary.moonRasi, lang)} ·{' '}
                            {getNakshatraName(summary.nakshatraIndex, lang)}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-[#1F2937]">
                        <button
                          type="button"
                          data-testid={`load-profile-${profile.id}`}
                          onClick={() => onLoadProfile(profile)}
                          aria-label={
                            isPickerOnly
                              ? `Select "${profile.name}"`
                              : `Load "${profile.name}"`
                          }
                          className="px-3 py-1 rounded-lg theme-btn-primary text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          {isPickerOnly
                            ? lang === 'ta'
                              ? 'தேர்ந்தெடு'
                              : 'SELECT'
                            : lang === 'ta'
                            ? 'திற'
                            : 'LOAD'}
                        </button>

                        {!isPickerOnly && (
                          <div className="flex items-center gap-1">
                            {onRenameProfile && (
                              <button
                                type="button"
                                onClick={() => startEditing(profile)}
                                aria-label={`Rename "${profile.name}"`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1F2937] transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{lang === 'ta' ? 'திருத்து' : 'RENAME'}</span>
                              </button>
                            )}

                            {onDeleteProfile && (
                              <button
                                type="button"
                                onClick={() => onDeleteProfile(profile.id)}
                                aria-label={`Delete "${profile.name}"`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{lang === 'ta' ? 'நீக்கு' : 'DELETE'}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export const SavedProfilesDrawer = React.memo(SavedProfilesDrawerInner);
