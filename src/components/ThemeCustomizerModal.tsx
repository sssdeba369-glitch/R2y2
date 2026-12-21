import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Monitor,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Language } from '../types/workspace';
import {
  APP_THEMES,
  AppCustomization,
  CornerRadiusMode,
  DEFAULT_CUSTOMIZATION,
  FontScaleMode,
  FontStyleMode,
  getThemePresetById,
  WallpaperStyle,
} from '../lib/themes';

interface ThemeCustomizerModalProps {
  open: boolean;
  language: Language;
  settings: AppCustomization;
  navPosition: 'top' | 'bottom';
  desktopSite: boolean;
  onChange: (next: AppCustomization) => void;
  onToggleNavPosition: () => void;
  onToggleDesktopSite: () => void;
  onClose: () => void;
}

export const ThemeCustomizerModal: React.FC<ThemeCustomizerModalProps> = ({
  open,
  language,
  settings,
  navPosition,
  desktopSite,
  onChange,
  onToggleNavPosition,
  onToggleDesktopSite,
  onClose,
}) => {
  const [tab, setTab] = useState<'themes' | 'customize'>('themes');
  const [modeFilter, setModeFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activePreset = useMemo(
    () => getThemePresetById(settings.themeId),
    [settings.themeId],
  );

  const filteredThemes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return APP_THEMES.filter((t) => {
      if (modeFilter !== 'all' && t.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.nameBn.toLowerCase().includes(q) ||
        t.id.includes(q)
      );
    });
  }, [modeFilter, search]);

  if (!open) return null;

  const patch = (partial: Partial<AppCustomization>) => {
    onChange({ ...settings, ...partial });
  };

  const applyPreset = (themeId: string) => {
    onChange({
      ...settings,
      themeId,
      customBg: null,
      customChrome: null,
      customSurface: null,
      customAccent: null,
      customAccent2: null,
    });
  };

  const darkCount = APP_THEMES.filter((t) => t.mode === 'dark').length;
  const lightCount = APP_THEMES.filter((t) => t.mode === 'light').length;

  const colorFields: {
    key: 'customBg' | 'customChrome' | 'customSurface' | 'customAccent' | 'customAccent2';
    label: string;
    labelBn: string;
    fallback: string;
  }[] = [
    { key: 'customBg', label: 'Background', labelBn: 'ব্যাকগ্রাউন্ড', fallback: activePreset.bg },
    { key: 'customChrome', label: 'Tab Bar', labelBn: 'ট্যাব বার', fallback: activePreset.chrome },
    { key: 'customSurface', label: 'Cards / Boxes', labelBn: 'কার্ড / বক্স', fallback: activePreset.surface },
    { key: 'customAccent', label: 'Primary Color', labelBn: 'মূল রং', fallback: activePreset.accent },
    { key: 'customAccent2', label: 'Secondary Color', labelBn: 'দ্বিতীয় রং', fallback: activePreset.accent2 },
  ];

  const wallpapers: { id: WallpaperStyle; label: string; labelBn: string }[] = [
    { id: 'none', label: 'Clean', labelBn: 'সাদামাটা' },
    { id: 'mesh', label: 'Glow Mesh', labelBn: 'গ্লো মেশ' },
    { id: 'dots', label: 'Dots', labelBn: 'ডটস' },
    { id: 'grid', label: 'Grid', labelBn: 'গ্রিড' },
    { id: 'aurora', label: 'Aurora', labelBn: 'অরোরা' },
  ];

  const fonts: { id: FontStyleMode; label: string }[] = [
    { id: 'sans', label: 'Modern Sans' },
    { id: 'serif', label: 'Classic Serif' },
    { id: 'mono', label: 'Mono Code' },
  ];

  const scales: { id: FontScaleMode; label: string; labelBn: string }[] = [
    { id: 'sm', label: 'Compact', labelBn: 'ছোট' },
    { id: 'md', label: 'Normal', labelBn: 'মাঝারি' },
    { id: 'lg', label: 'Large', labelBn: 'বড়' },
  ];

  const radii: { id: CornerRadiusMode; label: string; labelBn: string }[] = [
    { id: 'sharp', label: 'Sharp', labelBn: 'সোজা' },
    { id: 'rounded', label: 'Rounded', labelBn: 'গোলাকার' },
    { id: 'soft', label: 'Soft', labelBn: 'বেশি গোল' },
  ];

  return (
    <div
      data-r2y2-ignore-find="true"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141222] text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-tight truncate">
                {language === 'bn' ? '৩০টি থিম ও কাস্টমাইজেশন' : '30 Themes & Customize'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {language === 'bn' ? activePreset.nameBn : activePreset.name} ·{' '}
                {activePreset.mode === 'dark' ? 'Dark' : 'Light'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close themes studio"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-200 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200/70 dark:border-white/10 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('themes')}
            className={`h-9 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'themes'
                ? 'bg-violet-600 text-white'
                : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? '৩০টি থিম' : '30 Themes'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('customize')}
            className={`h-9 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'customize'
                ? 'bg-violet-600 text-white'
                : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'নিজে কাস্টমাইজ করুন' : 'Customize App'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {tab === 'themes' ? (
            <>
              {/* Filter + Search */}
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: language === 'bn' ? `সব (${APP_THEMES.length})` : `All (${APP_THEMES.length})` },
                      { id: 'dark', label: language === 'bn' ? `ডার্ক (${darkCount})` : `Dark (${darkCount})` },
                      { id: 'light', label: language === 'bn' ? `লাইট (${lightCount})` : `Light (${lightCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setModeFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        modeFilter === f.id
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                          : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={language === 'bn' ? 'থিম খুঁজুন...' : 'Search themes...'}
                    className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0A14] text-xs focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                  />
                </div>
              </div>

              {/* 30 Theme Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredThemes.map((preset, index) => {
                  const isActive = preset.id === settings.themeId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`group text-left rounded-2xl border p-2.5 transition-all ${
                        isActive
                          ? 'border-violet-500 ring-2 ring-violet-500/40'
                          : 'border-slate-200 dark:border-white/10 hover:border-violet-500/50'
                      }`}
                    >
                      {/* Mini live app preview */}
                      <div
                        className="h-16 rounded-xl overflow-hidden border border-black/10 dark:border-white/10 flex flex-col mb-2"
                        style={{ backgroundColor: preset.bg }}
                      >
                        <div
                          className="h-4 px-2 flex items-center gap-1"
                          style={{ backgroundColor: preset.chrome }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: preset.accent }}
                          />
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: preset.accent2 }}
                          />
                          <span
                            className="ml-auto w-7 h-1.5 rounded-full opacity-50"
                            style={{ backgroundColor: preset.accent }}
                          />
                        </div>
                        <div className="flex-1 p-1.5 flex items-center gap-1.5">
                          <div
                            className="flex-1 h-full rounded-md border"
                            style={{
                              backgroundColor: preset.surface,
                              borderColor: preset.border,
                            }}
                          />
                          <div
                            className="w-5 h-full rounded-md"
                            style={{
                              backgroundImage: `linear-gradient(180deg, ${preset.accent}, ${preset.accent2})`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {language === 'bn' ? preset.nameBn : preset.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            #{APP_THEMES.findIndex((t) => t.id === preset.id) + 1 || index + 1} ·{' '}
                            {preset.mode === 'dark' ? 'Dark' : 'Light'}
                          </div>
                        </div>
                        {isActive && (
                          <span className="w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-5">
              {/* Custom App Brand Name */}
              <div className="space-y-2">
                <label className="text-xs font-bold block">
                  {language === 'bn' ? 'অ্যাপের নাম (নিজের মতো লিখুন)' : 'Custom App Name'}
                </label>
                <input
                  type="text"
                  maxLength={28}
                  value={settings.customAppName}
                  onChange={(e) => patch({ customAppName: e.target.value })}
                  placeholder="R2Y2"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0A14] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                />
              </div>

              {/* Custom Color Pickers */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">
                    {language === 'bn' ? 'নিজের রং পছন্দ করুন' : 'Custom Colors'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        customBg: null,
                        customChrome: null,
                        customSurface: null,
                        customAccent: null,
                        customAccent2: null,
                      })
                    }
                    className="text-[11px] font-medium text-violet-600 dark:text-violet-300 hover:underline inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{language === 'bn' ? 'রং রিসেট' : 'Reset colors'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {colorFields.map((cf) => {
                    const currentVal = settings[cf.key] || cf.fallback;
                    return (
                      <label
                        key={cf.key}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0A14] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {language === 'bn' ? cf.labelBn : cf.label}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                            {currentVal}
                          </div>
                        </div>
                        <input
                          type="color"
                          value={currentVal}
                          onChange={(e) => patch({ [cf.key]: e.target.value })}
                          className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Wallpaper Pattern */}
              <div className="space-y-2">
                <span className="text-xs font-bold block">
                  {language === 'bn' ? 'New Tab ওয়ালপেপার ডিজাইন' : 'New Tab Wallpaper'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {wallpapers.map((wp) => (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => patch({ wallpaper: wp.id })}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        settings.wallpaper === wp.id
                          ? 'bg-violet-600 text-white'
                          : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      {language === 'bn' ? wp.labelBn : wp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Style, Text Size, Corner Style */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-bold block">
                    {language === 'bn' ? 'ফন্ট স্টাইল' : 'Font Style'}
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {fonts.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => patch({ fontStyle: f.id })}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold text-left ${
                          settings.fontStyle === f.id
                            ? 'bg-violet-600 text-white'
                            : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold block">
                    {language === 'bn' ? 'লেখার সাইজ' : 'Text Size'}
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {scales.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => patch({ fontScale: s.id })}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold text-left ${
                          settings.fontScale === s.id
                            ? 'bg-violet-600 text-white'
                            : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {language === 'bn' ? s.labelBn : s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold block">
                    {language === 'bn' ? 'কর্নার স্টাইল' : 'Corner Style'}
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {radii.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => patch({ cornerRadius: r.id })}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold text-left ${
                          settings.cornerRadius === r.id
                            ? 'bg-violet-600 text-white'
                            : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {language === 'bn' ? r.labelBn : r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Layout Toggles */}
              <div className="space-y-2">
                <span className="text-xs font-bold block">
                  {language === 'bn' ? 'লেআউট ও টুলবার কন্ট্রোল' : 'Layout & Toolbar Controls'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      label: language === 'bn' ? 'কমপ্যাক্ট ট্যাব বার' : 'Compact Tabs',
                      checked: settings.compactTabs,
                      onToggle: () => patch({ compactTabs: !settings.compactTabs }),
                    },
                    {
                      label: language === 'bn' ? 'বুকমার্ক বার দেখান' : 'Show Bookmarks Bar',
                      checked: settings.showBookmarks,
                      onToggle: () => patch({ showBookmarks: !settings.showBookmarks }),
                    },
                    {
                      label: language === 'bn' ? 'Auto Hint বাটন দেখান' : 'Show Find / Hint Button',
                      checked: settings.showFindButton,
                      onToggle: () => patch({ showFindButton: !settings.showFindButton }),
                    },
                    {
                      label: language === 'bn' ? 'Navigation বার নিচে রাখুন' : 'Bottom Navigation Bar',
                      checked: navPosition === 'bottom',
                      onToggle: onToggleNavPosition,
                    },
                    {
                      label: 'Desktop site',
                      checked: desktopSite,
                      onToggle: onToggleDesktopSite,
                      icon: <Monitor className="w-3.5 h-3.5 text-sky-500" />,
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onToggle}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0A14] text-xs font-semibold"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span
                        className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${
                          item.checked ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      >
                        <span
                          className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                            item.checked ? 'translate-x-5' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0 bg-slate-50 dark:bg-[#0E0C1A]">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_CUSTOMIZATION)}
            className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'সব রিসেট করুন' : 'Reset All'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
          >
            {language === 'bn' ? 'সেভ ও বন্ধ করুন' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
