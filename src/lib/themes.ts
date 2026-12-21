export interface AppThemePreset {
  id: string;
  name: string;
  nameBn: string;
  mode: 'dark' | 'light';
  bg: string;
  chrome: string;
  surface: string;
  surfaceAlt: string;
  accent: string;
  accent2: string;
  border: string;
}

export type WallpaperStyle = 'none' | 'mesh' | 'dots' | 'grid' | 'aurora';
export type FontStyleMode = 'sans' | 'serif' | 'mono';
export type FontScaleMode = 'sm' | 'md' | 'lg';
export type CornerRadiusMode = 'sharp' | 'rounded' | 'soft';

export interface AppCustomization {
  themeId: string;
  customBg: string | null;
  customChrome: string | null;
  customSurface: string | null;
  customAccent: string | null;
  customAccent2: string | null;
  customAppName: string;
  fontStyle: FontStyleMode;
  fontScale: FontScaleMode;
  cornerRadius: CornerRadiusMode;
  compactTabs: boolean;
  showBookmarks: boolean;
  showFindButton: boolean;
  wallpaper: WallpaperStyle;
}

export const CUSTOMIZATION_STORAGE_KEY = 'r2y2_custom_settings_v1';

export const APP_THEMES: AppThemePreset[] = [
  // 20 Rich Dark Themes
  {
    id: 'midnight-violet',
    name: 'Midnight Violet',
    nameBn: 'মিডনাইট ভায়োলেট',
    mode: 'dark',
    bg: '#080710',
    chrome: '#0D0B16',
    surface: '#141222',
    surfaceAlt: '#1B1830',
    accent: '#7C3AED',
    accent2: '#22D3EE',
    border: 'rgba(255,255,255,0.10)',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    nameBn: 'অবসিডিয়ান গোল্ড',
    mode: 'dark',
    bg: '#0A0908',
    chrome: '#12100E',
    surface: '#1A1714',
    surfaceAlt: '#24201B',
    accent: '#D97706',
    accent2: '#FACC15',
    border: 'rgba(250,204,21,0.16)',
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    nameBn: 'সাইবার সায়ান',
    mode: 'dark',
    bg: '#050C12',
    chrome: '#08141E',
    surface: '#0D1E2C',
    surfaceAlt: '#132A3C',
    accent: '#06B6D4',
    accent2: '#3B82F6',
    border: 'rgba(34,211,238,0.18)',
  },
  {
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    nameBn: 'এমেরাল্ড ম্যাট্রিক্স',
    mode: 'dark',
    bg: '#05100B',
    chrome: '#081710',
    surface: '#0E2419',
    surfaceAlt: '#143324',
    accent: '#10B981',
    accent2: '#34D399',
    border: 'rgba(16,185,129,0.18)',
  },
  {
    id: 'crimson-pulse',
    name: 'Crimson Pulse',
    nameBn: 'ক্রিমসন পালস',
    mode: 'dark',
    bg: '#100608',
    chrome: '#18090C',
    surface: '#230E13',
    surfaceAlt: '#30141B',
    accent: '#E11D48',
    accent2: '#FB7185',
    border: 'rgba(244,63,94,0.18)',
  },
  {
    id: 'ocean-deep',
    name: 'Ocean Deep',
    nameBn: 'ওশান ডিপ',
    mode: 'dark',
    bg: '#060D1A',
    chrome: '#091326',
    surface: '#0F1E3A',
    surfaceAlt: '#162A4F',
    accent: '#2563EB',
    accent2: '#38BDF8',
    border: 'rgba(56,189,248,0.16)',
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    nameBn: 'রয়্যাল ইন্ডিগো',
    mode: 'dark',
    bg: '#09091A',
    chrome: '#0E0E26',
    surface: '#161636',
    surfaceAlt: '#1F1F4A',
    accent: '#4F46E5',
    accent2: '#A78BFA',
    border: 'rgba(129,140,248,0.18)',
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    nameBn: 'সানসেট কোরাল',
    mode: 'dark',
    bg: '#12090B',
    chrome: '#1A0D10',
    surface: '#261419',
    surfaceAlt: '#341B22',
    accent: '#F97316',
    accent2: '#F43F5E',
    border: 'rgba(249,115,22,0.18)',
  },
  {
    id: 'neon-magenta',
    name: 'Neon Magenta',
    nameBn: 'নিয়ন ম্যাজেন্টা',
    mode: 'dark',
    bg: '#100614',
    chrome: '#180A1F',
    surface: '#24102E',
    surfaceAlt: '#321640',
    accent: '#D946EF',
    accent2: '#EC4899',
    border: 'rgba(217,70,239,0.2)',
  },
  {
    id: 'aurora-mint',
    name: 'Aurora Mint',
    nameBn: 'অরোরা মিন্ট',
    mode: 'dark',
    bg: '#061113',
    chrome: '#0A191C',
    surface: '#10262A',
    surfaceAlt: '#16353B',
    accent: '#14B8A6',
    accent2: '#2DD4BF',
    border: 'rgba(45,212,191,0.18)',
  },
  {
    id: 'arctic-slate',
    name: 'Arctic Slate',
    nameBn: 'আর্কটিক স্লেট',
    mode: 'dark',
    bg: '#0B1117',
    chrome: '#111922',
    surface: '#182330',
    surfaceAlt: '#213042',
    accent: '#0EA5E9',
    accent2: '#7DD3FC',
    border: 'rgba(148,163,184,0.18)',
  },
  {
    id: 'mocha-bronze',
    name: 'Mocha Bronze',
    nameBn: 'মোকা ব্রোঞ্জ',
    mode: 'dark',
    bg: '#110D0A',
    chrome: '#19130F',
    surface: '#241B15',
    surfaceAlt: '#31251D',
    accent: '#B45309',
    accent2: '#F59E0B',
    border: 'rgba(217,119,6,0.18)',
  },
  {
    id: 'forest-pine',
    name: 'Forest Pine',
    nameBn: 'ফরেস্ট পাইন',
    mode: 'dark',
    bg: '#08100A',
    chrome: '#0D1810',
    surface: '#142419',
    surfaceAlt: '#1D3324',
    accent: '#22C55E',
    accent2: '#84CC16',
    border: 'rgba(34,197,94,0.18)',
  },
  {
    id: 'solar-amber',
    name: 'Solar Amber',
    nameBn: 'সোলার অ্যাম্বার',
    mode: 'dark',
    bg: '#120E04',
    chrome: '#1B1506',
    surface: '#261F0B',
    surfaceAlt: '#352B0F',
    accent: '#F59E0B',
    accent2: '#FB923C',
    border: 'rgba(245,158,11,0.2)',
  },
  {
    id: 'electric-blue',
    name: 'Electric Blue',
    nameBn: 'ইলেকট্রিক ব্লু',
    mode: 'dark',
    bg: '#050817',
    chrome: '#090F26',
    surface: '#101A3B',
    surfaceAlt: '#162552',
    accent: '#3B82F6',
    accent2: '#6366F1',
    border: 'rgba(96,165,250,0.2)',
  },
  {
    id: 'lavender-night',
    name: 'Lavender Night',
    nameBn: 'ল্যাভেন্ডার নাইট',
    mode: 'dark',
    bg: '#0F0B1A',
    chrome: '#161126',
    surface: '#211938',
    surfaceAlt: '#2C224B',
    accent: '#9333EA',
    accent2: '#C084FC',
    border: 'rgba(192,132,252,0.18)',
  },
  {
    id: 'velvet-rose',
    name: 'Velvet Rose',
    nameBn: 'ভেলভেট রোজ',
    mode: 'dark',
    bg: '#140810',
    chrome: '#1E0D18',
    surface: '#2C1423',
    surfaceAlt: '#3B1B2F',
    accent: '#F43F5E',
    accent2: '#E879F9',
    border: 'rgba(251,113,133,0.18)',
  },
  {
    id: 'graphite-mono',
    name: 'Graphite Mono',
    nameBn: 'গ্রাফাইট মনো',
    mode: 'dark',
    bg: '#0D0D0F',
    chrome: '#141417',
    surface: '#1E1E22',
    surfaceAlt: '#2A2A30',
    accent: '#64748B',
    accent2: '#CBD5E1',
    border: 'rgba(255,255,255,0.12)',
  },
  {
    id: 'volcano-red',
    name: 'Volcano Red',
    nameBn: 'ভলকানো রেড',
    mode: 'dark',
    bg: '#120705',
    chrome: '#1B0B08',
    surface: '#29110D',
    surfaceAlt: '#391812',
    accent: '#EF4444',
    accent2: '#F97316',
    border: 'rgba(239,68,68,0.2)',
  },
  {
    id: 'cosmic-teal',
    name: 'Cosmic Teal',
    nameBn: 'কসমিক টিল',
    mode: 'dark',
    bg: '#060F12',
    chrome: '#0A171C',
    surface: '#11252C',
    surfaceAlt: '#17343D',
    accent: '#0891B2',
    accent2: '#8B5CF6',
    border: 'rgba(6,182,212,0.18)',
  },

  // 10 Crisp Light Themes
  {
    id: 'cloud-light',
    name: 'Cloud Light',
    nameBn: 'ক্লাউড লাইট',
    mode: 'light',
    bg: '#F8FAFC',
    chrome: '#EEF2F6',
    surface: '#FFFFFF',
    surfaceAlt: '#F1F5F9',
    accent: '#7C3AED',
    accent2: '#0EA5E9',
    border: 'rgba(15,23,42,0.10)',
  },
  {
    id: 'paper-ivory',
    name: 'Paper Ivory',
    nameBn: 'পেপার আইভরি',
    mode: 'light',
    bg: '#FAF7F0',
    chrome: '#EFE9DC',
    surface: '#FFFDF9',
    surfaceAlt: '#F4EFE4',
    accent: '#B45309',
    accent2: '#D97706',
    border: 'rgba(120,53,15,0.12)',
  },
  {
    id: 'mint-breeze',
    name: 'Mint Breeze',
    nameBn: 'মিন্ট ব্রিজ',
    mode: 'light',
    bg: '#F0FDF8',
    chrome: '#DFF7EE',
    surface: '#FFFFFF',
    surfaceAlt: '#E6FAF2',
    accent: '#059669',
    accent2: '#14B8A6',
    border: 'rgba(5,150,105,0.14)',
  },
  {
    id: 'sky-glass',
    name: 'Sky Glass',
    nameBn: 'স্কাই গ্লাস',
    mode: 'light',
    bg: '#F0F9FF',
    chrome: '#E0F2FE',
    surface: '#FFFFFF',
    surfaceAlt: '#E8F5FD',
    accent: '#0284C7',
    accent2: '#2563EB',
    border: 'rgba(2,132,199,0.14)',
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz',
    nameBn: 'রোজ কোয়ার্টজ',
    mode: 'light',
    bg: '#FFF1F4',
    chrome: '#FDE4EA',
    surface: '#FFFFFF',
    surfaceAlt: '#FCEBF0',
    accent: '#E11D48',
    accent2: '#EC4899',
    border: 'rgba(225,29,72,0.14)',
  },
  {
    id: 'peach-cream',
    name: 'Peach Cream',
    nameBn: 'পিচ ক্রিম',
    mode: 'light',
    bg: '#FFF7ED',
    chrome: '#FFEDD5',
    surface: '#FFFFFF',
    surfaceAlt: '#FFF2E2',
    accent: '#EA580C',
    accent2: '#F59E0B',
    border: 'rgba(234,88,12,0.14)',
  },
  {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    nameBn: 'ল্যাভেন্ডার মিস্ট',
    mode: 'light',
    bg: '#F5F3FF',
    chrome: '#EAE5FF',
    surface: '#FFFFFF',
    surfaceAlt: '#EFEAFF',
    accent: '#6D28D9',
    accent2: '#A855F7',
    border: 'rgba(109,40,217,0.14)',
  },
  {
    id: 'sage-studio',
    name: 'Sage Studio',
    nameBn: 'সেজ স্টুডিও',
    mode: 'light',
    bg: '#F4F7F2',
    chrome: '#E5ECE0',
    surface: '#FFFFFF',
    surfaceAlt: '#ECF1E8',
    accent: '#4D7C0F',
    accent2: '#16A34A',
    border: 'rgba(77,124,15,0.14)',
  },
  {
    id: 'sand-dune',
    name: 'Sand Dune',
    nameBn: 'স্যান্ড ডিউন',
    mode: 'light',
    bg: '#FBF6EE',
    chrome: '#F1E7D7',
    surface: '#FFFCF7',
    surfaceAlt: '#F5ECE0',
    accent: '#9A3412',
    accent2: '#CA8A04',
    border: 'rgba(154,52,18,0.13)',
  },
  {
    id: 'ice-silver',
    name: 'Ice Silver',
    nameBn: 'আইস সিলভার',
    mode: 'light',
    bg: '#F3F4F6',
    chrome: '#E5E7EB',
    surface: '#FFFFFF',
    surfaceAlt: '#ECEEF2',
    accent: '#334155',
    accent2: '#0EA5E9',
    border: 'rgba(15,23,42,0.12)',
  },
];

export const DEFAULT_CUSTOMIZATION: AppCustomization = {
  themeId: 'midnight-violet',
  customBg: null,
  customChrome: null,
  customSurface: null,
  customAccent: null,
  customAccent2: null,
  customAppName: 'R2Y2',
  fontStyle: 'sans',
  fontScale: 'md',
  cornerRadius: 'rounded',
  compactTabs: false,
  showBookmarks: true,
  showFindButton: true,
  wallpaper: 'mesh',
};

export function getThemePresetById(id: string): AppThemePreset {
  return APP_THEMES.find((t) => t.id === id) ?? APP_THEMES[0];
}

export function loadCustomization(): AppCustomization {
  try {
    const raw = localStorage.getItem(CUSTOMIZATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppCustomization>;
      const validTheme = getThemePresetById(parsed.themeId || DEFAULT_CUSTOMIZATION.themeId);
      return {
        themeId: validTheme.id,
        customBg: typeof parsed.customBg === 'string' ? parsed.customBg : null,
        customChrome: typeof parsed.customChrome === 'string' ? parsed.customChrome : null,
        customSurface: typeof parsed.customSurface === 'string' ? parsed.customSurface : null,
        customAccent: typeof parsed.customAccent === 'string' ? parsed.customAccent : null,
        customAccent2: typeof parsed.customAccent2 === 'string' ? parsed.customAccent2 : null,
        customAppName:
          typeof parsed.customAppName === 'string' && parsed.customAppName.trim()
            ? parsed.customAppName.slice(0, 28)
            : 'R2Y2',
        fontStyle:
          parsed.fontStyle === 'serif' || parsed.fontStyle === 'mono' ? parsed.fontStyle : 'sans',
        fontScale:
          parsed.fontScale === 'sm' || parsed.fontScale === 'lg' ? parsed.fontScale : 'md',
        cornerRadius:
          parsed.cornerRadius === 'sharp' || parsed.cornerRadius === 'soft'
            ? parsed.cornerRadius
            : 'rounded',
        compactTabs: Boolean(parsed.compactTabs),
        showBookmarks: parsed.showBookmarks !== false,
        showFindButton: parsed.showFindButton !== false,
        wallpaper:
          parsed.wallpaper === 'none' ||
          parsed.wallpaper === 'dots' ||
          parsed.wallpaper === 'grid' ||
          parsed.wallpaper === 'aurora'
            ? parsed.wallpaper
            : 'mesh',
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CUSTOMIZATION;
}

export function applyCustomizationToDocument(settings: AppCustomization): AppThemePreset {
  const preset = getThemePresetById(settings.themeId);
  const root = document.documentElement;

  const bg = settings.customBg || preset.bg;
  const chrome = settings.customChrome || preset.chrome;
  const surface = settings.customSurface || preset.surface;
  const accent = settings.customAccent || preset.accent;
  const accent2 = settings.customAccent2 || preset.accent2;

  root.style.setProperty('--r2y2-bg', bg);
  root.style.setProperty('--r2y2-chrome', chrome);
  root.style.setProperty('--r2y2-surface', surface);
  root.style.setProperty('--r2y2-surface-alt', preset.surfaceAlt);
  root.style.setProperty('--r2y2-accent', accent);
  root.style.setProperty('--r2y2-accent-2', accent2);
  root.style.setProperty('--r2y2-border', preset.border);

  root.setAttribute('data-r2y2-theme', preset.id);
  root.setAttribute('data-r2y2-mode', preset.mode);
  root.setAttribute('data-r2y2-font', settings.fontStyle);
  root.setAttribute('data-r2y2-scale', settings.fontScale);
  root.setAttribute('data-r2y2-radius', settings.cornerRadius);

  if (preset.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  return preset;
}
