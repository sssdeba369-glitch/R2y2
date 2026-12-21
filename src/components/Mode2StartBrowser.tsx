import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookMarked,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  History,
  Mic,
  Monitor,
  MoreVertical,
  MousePointerClick,
  NotebookPen,
  Palette,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Star,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import {
  BookmarkItem,
  BrowserTab,
  Language,
  SiteItem,
  TabKind,
  TabTimerState,
} from '../types/workspace';
import {
  buildGoogleSearchUrl,
  isAuthOrOAuthUrl,
  isNativeAndroidApp,
  isSafeHttpUrl,
  openNativeBackgroundTab,
  openNativeBrowserUrl,
  openNativeCustomTab,
  openNativeGoogleSignIn,
  openNativeNewTabWithTimer,
} from '../lib/nativeBrowser';
import {
  APP_APK_API_URL,
  APP_APK_FILENAME,
  APP_APK_VERSION,
  APP_KIT_ZIP_URL,
  APP_SOURCE_ZIP_FILENAME,
  downloadApkKitZip,
  downloadRealApk,
} from '../lib/download';
import { kindToAddress, resolveOmniboxInput } from './BrowserChrome';
import {
  copyLinkSafely,
  extractLinkTargetFromElement,
  getDisplayHost,
  LinkContextMenu,
  LinkContextTarget,
} from './LinkContextMenu';

interface Mode2Shortcut {
  id: string;
  label: string;
  url: string;
}

interface ReadingListItem {
  id: string;
  title: string;
  url: string;
  addedAt: number;
}

interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

interface Mode2ChromeProps {
  tabs: BrowserTab[];
  activeTab: BrowserTab;
  isAuthenticated: boolean;
  language: Language;
  bookmarks: BookmarkItem[];
  sites: SiteItem[];
  desktopSite: boolean;
  pullToRefreshEnabled: boolean;
  pageZoom: number;
  loadingTabIds: Set<string>;
  tabTimers?: Record<string, TabTimerState>;
  timerNowMs?: number;
  onSwitchMode: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: (kind?: TabKind, title?: string, options?: { timerDurationSec?: number }) => void;
  onNewTabBackground?: (
    kind: TabKind,
    title?: string,
    options?: { timerDurationSec?: number },
  ) => void;
  onNavigateTab: (kind: TabKind, title?: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onToggleBookmark: (title: string, url: string) => void;
  onToggleDesktopSite: () => void;
  onTogglePullToRefresh: () => void;
  onChangeZoom: (next: number) => void;
  onOpenNotepad: () => void;
  onOpenThemes: () => void;
  onOpenFind: () => void;
  isAutoClickerOpen?: boolean;
  isAutoClickerRunning?: boolean;
  onToggleAutoClicker?: () => void;
}

const SHORTCUTS_KEY = 'r2y2_mode2_shortcuts';
const READING_LIST_KEY = 'r2y2_reading_list';
const HISTORY_KEY = 'r2y2_mode2_history';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatTabTitle(tab: BrowserTab): string {
  if (tab.kind.type === 'newtab') return 'Start page';
  return tab.title || 'Start page';
}

export const Mode2StartBrowserChrome: React.FC<
  Mode2ChromeProps & { children: React.ReactNode }
> = ({
  tabs,
  activeTab,
  isAuthenticated,
  language,
  bookmarks,
  sites,
  desktopSite,
  pullToRefreshEnabled,
  pageZoom,
  loadingTabIds,
  tabTimers = {},
  timerNowMs = Date.now(),
  onSwitchMode,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onNewTabBackground,
  onNavigateTab,
  onBack,
  onForward,
  onReload,
  onToggleBookmark,
  onToggleDesktopSite,
  onTogglePullToRefresh,
  onChangeZoom,
  onOpenNotepad,
  onOpenThemes,
  onOpenFind,
  isAutoClickerOpen = false,
  isAutoClickerRunning = false,
  onToggleAutoClicker,
  children,
}) => {
  const currentAddress = useMemo(
    () => kindToAddress(activeTab.kind, sites),
    [activeTab.kind, sites],
  );
  const [searchInput, setSearchInput] = useState(
    activeTab.kind.type === 'newtab' ? '' : currentAddress,
  );
  const [tabDrawerOpen, setTabDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<
    null | 'bookmarks' | 'history' | 'downloads' | 'reading' | 'add'
  >(null);
  const [editMode, setEditMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [shortcuts, setShortcuts] = useState<Mode2Shortcut[]>(() =>
    readJson<Mode2Shortcut[]>(SHORTCUTS_KEY, []),
  );
  const [readingList, setReadingList] = useState<ReadingListItem[]>(() =>
    readJson<ReadingListItem[]>(READING_LIST_KEY, []),
  );
  const [historyList, setHistoryList] = useState<HistoryEntry[]>(() =>
    readJson<HistoryEntry[]>(HISTORY_KEY, []),
  );
  const [newShortcutName, setNewShortcutName] = useState('');
  const [newShortcutUrl, setNewShortcutUrl] = useState('');
  const [readingUrlInput, setReadingUrlInput] = useState('');
  const [apkBusy, setApkBusy] = useState(false);
  const [linkMenuTarget, setLinkMenuTarget] = useState<LinkContextTarget | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  useEffect(() => {
    setSearchInput(activeTab.kind.type === 'newtab' ? '' : currentAddress);
  }, [activeTab.id, activeTab.kind.type, currentAddress]);

  useEffect(() => {
    try {
      localStorage.setItem(SHORTCUTS_KEY, JSON.stringify(shortcuts));
    } catch {
      // ignore quota
    }
  }, [shortcuts]);

  useEffect(() => {
    try {
      localStorage.setItem(READING_LIST_KEY, JSON.stringify(readingList));
    } catch {
      // ignore quota
    }
  }, [readingList]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(historyList));
    } catch {
      // ignore quota
    }
  }, [historyList]);

  // Record visited web pages in Mode 2 history
  useEffect(() => {
    if (activeTab.kind.type !== 'web') return;
    const url = activeTab.kind.url;
    const title = activeTab.title || url;
    setHistoryList((prev) => {
      if (prev[0]?.url === url) return prev;
      const filtered = prev.filter((item) => item.url !== url);
      return [
        { id: `h_${Date.now()}`, title, url, visitedAt: Date.now() },
        ...filtered,
      ].slice(0, 60);
    });
  }, [activeTab.kind, activeTab.title]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const handlePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const candidate = extractLinkTargetFromElement(e.target);
    if (!candidate) return;
    clearLongPressTimer();
    longPressStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      suppressClickUntilRef.current = Date.now() + 700;
      try {
        navigator.vibrate?.(18);
      } catch {
        // ignore if unsupported
      }
      setLinkMenuTarget(candidate);
    }, 480);
  };

  const handlePointerMoveCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = longPressStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
      clearLongPressTimer();
    }
  };

  const handleContextMenuCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    const candidate = extractLinkTargetFromElement(e.target);
    if (!candidate) return;
    e.preventDefault();
    clearLongPressTimer();
    suppressClickUntilRef.current = Date.now() + 700;
    setLinkMenuTarget(candidate);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const getTabRemainingSec = (tabId: string): number => {
    const t = tabTimers[tabId];
    if (!t || t.completed) return 0;
    const rem = Math.ceil((t.startTimestamp + t.duration * 1000 - timerNowMs) / 1000);
    return rem > 0 ? rem : 0;
  };

  const handleOpenLinkInBackground = (url: string, label?: string) => {
    if (!isSafeHttpUrl(url)) return;
    const title = label || getDisplayHost(url);
    if (onNewTabBackground) {
      onNewTabBackground({ type: 'web', url }, title, { timerDurationSec: 40 });
    } else {
      onNewTab({ type: 'web', url }, title, { timerDurationSec: 40 });
    }
    if (isNativeAndroidApp()) {
      openNativeBackgroundTab(url);
    }
    showToast('Tab opened in background');
  };

  const handleOpenLinkAndSwitch = (url: string, label?: string) => {
    if (!isSafeHttpUrl(url)) return;
    const title = label || getDisplayHost(url);
    onNewTab({ type: 'web', url }, title, { timerDurationSec: 40 });
    if (isNativeAndroidApp()) {
      openNativeNewTabWithTimer(url, 40);
    }
  };

  const handleCopyLink = async (url: string) => {
    const ok = await copyLinkSafely(url);
    showToast(ok ? 'Link copied' : 'Could not copy link');
  };

  const handleShareLink = async (url: string, label?: string) => {
    try {
      if (navigator.share) {
        await navigator.share({ title: label || getDisplayHost(url), url });
        return;
      }
    } catch (err) {
      // User cancelled share sheet or API unsupported
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    const ok = await copyLinkSafely(url);
    showToast(ok ? 'Link copied to share' : 'Could not share link');
  };

  const handleOpenLinkExternally = (url: string) => {
    if (!isSafeHttpUrl(url)) return;
    if (isNativeAndroidApp()) {
      if (isAuthOrOAuthUrl(url)) {
        openNativeGoogleSignIn(url);
        return;
      }
      if (openNativeCustomTab(url)) {
        return;
      }
    }
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => a.remove(), 200);
  };

  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;
  const activeIsLoading = loadingTabIds.has(activeTab.id);
  const isBookmarked = Boolean(
    currentAddress && bookmarks.some((b) => b.url === currentAddress),
  );

  const navigateWithQuery = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const resolved = resolveOmniboxInput(trimmed, isAuthenticated);
    onNavigateTab(resolved.kind, resolved.title);
    if (isNativeAndroidApp()) {
      if (resolved.kind.type === 'web') {
        openNativeBrowserUrl(resolved.kind.url, true);
      } else if (resolved.kind.type === 'search') {
        openNativeBrowserUrl(buildGoogleSearchUrl(resolved.kind.query), true);
      }
    }
  };

  const handleOpenExternalUrl = (url: string, label?: string) => {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const title =
      label ||
      (() => {
        try {
          return new URL(normalized).hostname.replace(/^www\./, '');
        } catch {
          return normalized;
        }
      })();
    onNavigateTab({ type: 'web', url: normalized }, title);
    if (isNativeAndroidApp()) {
      openNativeBrowserUrl(normalized, true);
    }
    setActiveSheet(null);
  };

  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      showToast(
        language === 'bn'
          ? 'এই ব্রাউজারে ভয়েস সার্চ সাপোর্ট নেই'
          : 'Voice search is not supported on this device',
      );
      return;
    }
    try {
      const rec = new SR();
      rec.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      rec.interimResults = false;
      setListening(true);
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setSearchInput(transcript);
          navigateWithQuery(transcript);
        }
      };
      rec.onerror = () => {
        setListening(false);
        showToast(language === 'bn' ? 'ভয়েস শোনা যায়নি' : 'Could not capture voice');
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      showToast(language === 'bn' ? 'ভয়েস সার্চ শুরু হয়নি' : 'Voice search unavailable');
    }
  };

  const handleAddShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = newShortcutUrl.trim();
    if (!rawUrl) return;
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const label =
      newShortcutName.trim() ||
      (() => {
        try {
          return new URL(url).hostname.replace(/^www\./, '');
        } catch {
          return rawUrl;
        }
      })();
    setShortcuts((prev) => [
      ...prev,
      { id: `sc_${Date.now()}`, label: label.slice(0, 22), url },
    ]);
    setNewShortcutName('');
    setNewShortcutUrl('');
    setActiveSheet(null);
    showToast(language === 'bn' ? 'শর্টকাট যোগ হয়েছে' : 'Shortcut added');
  };

  const handleAddReadingItem = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = (readingUrlInput || currentAddress).trim();
    if (!raw || raw.startsWith('r2y2://')) {
      showToast(language === 'bn' ? 'একটি সঠিক URL লিখুন' : 'Enter a valid URL');
      return;
    }
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let title = url;
    try {
      title = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      // keep url
    }
    setReadingList((prev) => [
      { id: `rl_${Date.now()}`, title, url, addedAt: Date.now() },
      ...prev.filter((item) => item.url !== url),
    ]);
    setReadingUrlInput('');
    showToast(language === 'bn' ? 'Reading list-এ সেভ হয়েছে' : 'Saved to Reading list');
  };

  const handleTriggerApkDownload = async () => {
    setApkBusy(true);
    const res = await downloadRealApk();
    setApkBusy(false);
    showToast(
      res.ok
        ? language === 'bn'
          ? 'APK ডাউনলোড শুরু হয়েছে'
          : 'APK download started'
        : res.error || 'Download failed',
    );
  };

  const isStartPage = activeTab.kind.type === 'newtab';

  const quickActions = [
    {
      id: 'bookmarks',
      label: 'Bookmarks',
      icon: <Bookmark className="w-5 h-5 text-[#4B4F56]" />,
      onClick: () => setActiveSheet('bookmarks'),
    },
    {
      id: 'history',
      label: 'History',
      icon: <History className="w-5 h-5 text-[#4B4F56]" />,
      onClick: () => setActiveSheet('history'),
    },
    {
      id: 'downloads',
      label: 'Downloads',
      icon: <Download className="w-5 h-5 text-[#4B4F56]" />,
      onClick: () => setActiveSheet('downloads'),
    },
    {
      id: 'reading',
      label: 'Reading list',
      icon: <BookMarked className="w-5 h-5 text-[#4B4F56]" />,
      onClick: () => setActiveSheet('reading'),
    },
    {
      id: 'edit',
      label: editMode ? 'Done' : 'Edit',
      icon: editMode ? (
        <Check className="w-5 h-5 text-emerald-600" />
      ) : (
        <Pencil className="w-5 h-5 text-[#4B4F56]" />
      ),
      onClick: () => setEditMode((m) => !m),
    },
    {
      id: 'youtube',
      label: 'YouTube',
      href: 'https://www.youtube.com/',
      icon: (
        <span className="w-7 h-5 rounded-md bg-[#FF0000] flex items-center justify-center">
          <Youtube className="w-4 h-4 text-white fill-white" />
        </span>
      ),
      onClick: () => handleOpenExternalUrl('https://www.youtube.com/', 'YouTube'),
    },
    {
      id: 'add',
      label: 'Add',
      icon: <Plus className="w-5 h-5 text-[#4B4F56]" />,
      onClick: () => setActiveSheet('add'),
    },
  ];

  return (
    <div
      className="min-h-screen flex flex-col bg-white text-slate-900"
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMoveCapture={handlePointerMoveCapture}
      onPointerUpCapture={clearLongPressTimer}
      onPointerCancelCapture={clearLongPressTimer}
      onContextMenuCapture={handleContextMenuCapture}
      onClickCapture={handleClickCapture}
    >
      {/* Dark Top Tab Strip (matching Mode 2 screenshot) */}
      <header className="sticky top-0 z-40 select-none">
        <div className="h-10 bg-[#2C2C2F] text-white flex items-center border-b border-white/10">
          {/* Tab Counter Badge on left */}
          <button
            type="button"
            onClick={() => setTabDrawerOpen((v) => !v)}
            aria-label={`Open tabs (${tabs.length})`}
            title="Show all tabs"
            className="h-full px-3 flex items-center justify-center shrink-0 hover:bg-white/10 transition-colors"
          >
            <span className="w-5 h-5 rounded-[4px] border-[1.75px] border-white/90 text-[10px] font-bold flex items-center justify-center tabular-nums">
              {tabs.length}
            </span>
          </button>

          {/* Horizontal Tab Strip */}
          <div className="flex-1 flex items-stretch h-full overflow-x-auto no-scrollbar min-w-0">
            {tabs.map((tb) => {
              const isActive = tb.id === activeTab.id;
              const isLoading = loadingTabIds.has(tb.id);
              const remainingSec = getTabRemainingSec(tb.id);
              return (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => onSelectTab(tb.id)}
                  className={`group relative flex-1 min-w-[96px] max-w-[220px] h-full px-2.5 flex items-center justify-center gap-1.5 text-[11px] font-medium border-r border-white/12 transition-colors ${
                    isActive
                      ? 'bg-[#3A3A3E] text-white'
                      : 'bg-transparent text-white/75 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {isLoading && (
                    <RotateCw className="w-3 h-3 animate-spin text-sky-300 shrink-0" />
                  )}
                  <span className="truncate">{formatTabTitle(tb)}</span>
                  {remainingSec > 0 && (
                    <span
                      aria-label={`${remainingSec} seconds remaining`}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-bold leading-none tabular-nums shrink-0"
                    >
                      <Clock className="w-2.5 h-2.5 shrink-0" />
                      <span>{remainingSec}s</span>
                    </span>
                  )}
                  {tb.desktopSite && (
                    <Monitor className="w-3 h-3 text-sky-300 shrink-0" />
                  )}
                  {tabs.length > 1 && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(tb.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                          onCloseTab(tb.id);
                        }
                      }}
                      aria-label={`Close ${formatTabTitle(tb)}`}
                      className={`ml-0.5 p-0.5 rounded hover:bg-white/20 text-white/70 hover:text-white shrink-0 transition-opacity ${
                        isActive ? 'opacity-100' : 'opacity-65 group-hover:opacity-100'
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#E5E7EB]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Persistent Switch: 1 / 2 Pill Button */}
          <button
            type="button"
            onClick={onSwitchMode}
            title="Switch between Mode 1 (Dark R2Y2) and Mode 2 (Light Start Page)"
            aria-label="Switch: 1 / 2"
            className="mx-2 h-7 px-2.5 rounded-full bg-white text-[#1F1F22] hover:bg-slate-200 text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 shadow-sm transition-colors"
          >
            <span>Switch:</span>
            <span className="text-slate-400">1</span>
            <span className="text-slate-300">/</span>
            <span className="px-1 rounded-full bg-[#1F1F22] text-white">2</span>
          </button>
        </div>

        {/* Dark Search Bar Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateWithQuery(searchInput);
          }}
          className="h-12 bg-[#232326] px-2.5 flex items-center gap-2 border-b border-black/15"
        >
          <button
            type="button"
            onClick={() => {
              if (currentAddress && !currentAddress.startsWith('r2y2://')) {
                onToggleBookmark(activeTab.title, currentAddress);
                showToast(
                  isBookmarked ? 'Bookmark removed' : 'Bookmarked page',
                );
              } else {
                setActiveSheet('bookmarks');
              }
            }}
            aria-label="Bookmark"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10 shrink-0"
          >
            <Star
              className={`w-4 h-4 ${
                isBookmarked ? 'fill-amber-400 text-amber-400' : ''
              }`}
            />
          </button>

          <div className="flex-1 min-w-0 relative flex items-center">
            <Search className="w-3.5 h-3.5 text-white/55 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search..."
              inputMode="search"
              enterKeyHint="go"
              className="w-full h-8 pl-8 pr-3 rounded-full bg-[#3B3B40] text-[13px] text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/30"
            />
          </div>

          <button
            type="submit"
            aria-label="Go"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10 shrink-0"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </header>

      {/* Main White Canvas (Start page) or Active Tab Content */}
      <main className="flex-1 flex flex-col bg-white text-slate-900 pb-14">
        {isStartPage ? (
          <div className="flex-1 flex flex-col items-center justify-center px-5 py-10 relative">
            {/* Subtle top-right overflow trigger like screenshot */}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Start page options"
              className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            <div className="w-full max-w-[680px] space-y-6">
              {/* Centered Rounded "Search..." Pill with Microphone Icon */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigateWithQuery(searchInput);
                }}
                className="relative flex items-center"
              >
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search..."
                  inputMode="search"
                  enterKeyHint="search"
                  className="w-full h-12 pl-5 pr-12 rounded-full bg-white border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] text-[15px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-slate-300 focus:ring-2 focus:ring-slate-200/80"
                />
                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  aria-label="Voice search"
                  title="Voice search"
                  className={`absolute right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                    listening
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
              </form>

              {/* Row of Circular Quick-Action Icons */}
              <div className="flex flex-wrap items-start justify-start sm:justify-center gap-x-4 gap-y-4 px-1">
                {quickActions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-href={'href' in item ? item.href : undefined}
                    data-label={item.label}
                    onClick={item.onClick}
                    className="w-[62px] flex flex-col items-center gap-1.5 group select-none"
                  >
                    <span className="w-12 h-12 rounded-full bg-[#F1F3F5] group-hover:bg-[#E6E9ED] flex items-center justify-center transition-colors">
                      {item.icon}
                    </span>
                    <span className="text-[11px] font-medium text-slate-700 truncate w-full text-center">
                      {item.label}
                    </span>
                  </button>
                ))}

                {shortcuts.map((sc) => (
                  <div
                    key={sc.id}
                    data-href={sc.url}
                    data-label={sc.label}
                    className="relative w-[62px] flex flex-col items-center gap-1.5 group select-none"
                  >
                    {editMode && (
                      <button
                        type="button"
                        data-r2y2-no-context="true"
                        onClick={() =>
                          setShortcuts((prev) => prev.filter((x) => x.id !== sc.id))
                        }
                        aria-label={`Remove ${sc.label}`}
                        className="absolute -top-1 right-0 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center shadow z-10"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenExternalUrl(sc.url, sc.label)}
                      className="w-full flex flex-col items-center gap-1.5"
                    >
                      <span className="w-12 h-12 rounded-full bg-[#F1F3F5] group-hover:bg-[#E6E9ED] flex items-center justify-center text-sm font-bold text-slate-700 transition-colors">
                        {sc.label.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="text-[11px] font-medium text-slate-700 truncate w-full text-center">
                        {sc.label}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col">{children}</div>
        )}
      </main>

      {/* Light Bottom Navigation Bar (matching Mode 2 screenshot) */}
      <nav
        aria-label="Browser navigation"
        className="fixed bottom-0 left-0 right-0 h-12 bg-[#DCDAD4] border-t border-black/10 flex items-center justify-around z-40"
      >
        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Back"
          className="w-12 h-full flex items-center justify-center text-slate-700 disabled:text-slate-400/80 hover:bg-black/5 transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onForward}
          disabled={!canGoForward}
          aria-label="Forward"
          className="w-12 h-full flex items-center justify-center text-slate-700 disabled:text-slate-400/80 hover:bg-black/5 transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onReload}
          aria-label="Reload"
          className="w-12 h-full flex items-center justify-center text-slate-700 hover:bg-black/5 transition-colors"
        >
          <RotateCw
            className={`w-[18px] h-[18px] ${activeIsLoading ? 'animate-spin' : ''}`}
          />
        </button>

        <button
          type="button"
          onClick={() => setTabDrawerOpen((v) => !v)}
          aria-label="Tab switcher"
          className="w-12 h-full flex items-center justify-center text-slate-700 hover:bg-black/5 transition-colors"
        >
          <span className="w-5 h-5 rounded-[4px] border-[1.75px] border-slate-700 text-[10px] font-bold flex items-center justify-center tabular-nums">
            {tabs.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNewTab({ type: 'newtab' }, 'Start page')}
          aria-label="New tab"
          className="w-12 h-full flex items-center justify-center text-slate-700 hover:bg-black/5 transition-colors"
        >
          <span className="w-5 h-5 rounded-[4px] border-[1.75px] border-slate-700 flex items-center justify-center">
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          </span>
        </button>

        <div className="relative h-full flex items-center" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu"
            className="w-12 h-full flex items-center justify-center text-slate-700 hover:bg-black/5 transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div className="absolute bottom-13 right-1 w-64 rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden divide-y divide-slate-100 text-slate-800 z-50">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchMode();
                }}
                className="w-full px-4 py-3 text-left text-xs font-bold flex items-center justify-between hover:bg-slate-50"
              >
                <span>Switch to Mode 1 (Dark R2Y2)</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px]">
                  1 / 2
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleDesktopSite();
                  setMenuOpen(false);
                }}
                className="w-full px-4 py-3 text-left text-xs font-semibold flex items-center justify-between hover:bg-slate-50"
              >
                <span className="inline-flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-sky-600" />
                  Desktop site
                </span>
                <span
                  className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                    desktopSite
                      ? 'bg-sky-500 border-sky-500 text-white'
                      : 'border-slate-400'
                  }`}
                >
                  {desktopSite && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
              </button>
              <button
                type="button"
                onClick={onTogglePullToRefresh}
                className="w-full px-4 py-3 text-left text-xs font-semibold flex items-center justify-between hover:bg-slate-50"
              >
                <span>Pull to refresh</span>
                <span
                  className={`text-[11px] font-bold ${
                    pullToRefreshEnabled ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {pullToRefreshEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
              <div className="px-4 py-2.5 flex items-center justify-between text-xs font-semibold">
                <span>Zoom</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeZoom(pageZoom - 10)}
                    className="w-6 h-6 rounded border border-slate-300 font-bold"
                  >
                    −
                  </button>
                  <span className="w-10 text-center tabular-nums">{pageZoom}%</span>
                  <button
                    type="button"
                    onClick={() => onChangeZoom(pageZoom + 10)}
                    className="w-6 h-6 rounded border border-slate-300 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
              {onToggleAutoClicker && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleAutoClicker();
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-3 text-left text-xs font-semibold flex items-center justify-between hover:bg-slate-50"
                >
                  <span className="inline-flex items-center gap-2">
                    <MousePointerClick className="w-4 h-4 text-[#9333ea]" />
                    Auto Clicker
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      isAutoClickerRunning
                        ? 'text-emerald-600'
                        : isAutoClickerOpen
                          ? 'text-[#9333ea]'
                          : 'text-slate-400'
                    }`}
                  >
                    {isAutoClickerRunning ? 'Running' : isAutoClickerOpen ? 'Open' : 'Off'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenFind();
                }}
                className="w-full px-4 py-3 text-left text-xs font-semibold flex items-center gap-2 hover:bg-slate-50"
              >
                <Search className="w-4 h-4 text-amber-500" />
                Find / Hint Finder
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenNotepad();
                }}
                className="w-full px-4 py-3 text-left text-xs font-semibold flex items-center gap-2 hover:bg-slate-50"
              >
                <NotebookPen className="w-4 h-4 text-emerald-600" />
                Notepad (1–100)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenThemes();
                }}
                className="w-full px-4 py-3 text-left text-xs font-semibold flex items-center gap-2 hover:bg-slate-50"
              >
                <Palette className="w-4 h-4 text-violet-600" />
                Themes & Customize (30)
              </button>
              {currentAddress &&
                currentAddress.startsWith('http') &&
                !isAuthOrOAuthUrl(currentAddress) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openNativeCustomTab(currentAddress);
                    }}
                    className="w-full px-4 py-3 text-left text-xs font-semibold flex items-center gap-2 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-4 h-4 text-blue-600" />
                    Open in Chrome
                  </button>
                )}
            </div>
          )}
        </div>
      </nav>

      {/* Tab Switcher Drawer */}
      {tabDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-3"
          onClick={() => setTabDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[75vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-bold">Open Tabs ({tabs.length})</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onNewTab({ type: 'newtab' }, 'Start page');
                    setTabDrawerOpen(false);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New Tab
                </button>
                <button
                  type="button"
                  onClick={() => setTabDrawerOpen(false)}
                  className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100">
              {tabs.map((tb) => {
                const isActive = tb.id === activeTab.id;
                const addr = kindToAddress(tb.kind, sites);
                const remainingSec = getTabRemainingSec(tb.id);
                return (
                  <div
                    key={tb.id}
                    onClick={() => {
                      onSelectTab(tb.id);
                      setTabDrawerOpen(false);
                    }}
                    className={`px-4 py-3 flex items-center justify-between gap-2 cursor-pointer ${
                      isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold flex items-center gap-1.5 min-w-0">
                        <span className="truncate">{formatTabTitle(tb)}</span>
                        {remainingSec > 0 && (
                          <span
                            aria-label={`${remainingSec} seconds remaining`}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 border border-amber-400/70 text-amber-700 text-[10px] font-bold leading-none tabular-nums shrink-0"
                          >
                            <Clock className="w-2.5 h-2.5 shrink-0" />
                            <span>{remainingSec}s</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {addr || 'Start page'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(tb.id);
                      }}
                      aria-label="Close tab"
                      className="w-7 h-7 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Sheets (Bookmarks, History, Downloads, Reading list, Add shortcut) */}
      {activeSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-3"
          onClick={() => setActiveSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[75vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-bold capitalize">
                {activeSheet === 'add' ? 'Add Shortcut' : activeSheet === 'reading' ? 'Reading list' : activeSheet}
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 text-xs">
              {activeSheet === 'bookmarks' && (
                bookmarks.length === 0 ? (
                  <p className="text-slate-500 text-center py-6">No bookmarks yet.</p>
                ) : (
                  bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200"
                    >
                      <button
                        type="button"
                        data-href={bm.url}
                        data-label={bm.title}
                        onClick={() => handleOpenExternalUrl(bm.url, bm.title)}
                        className="text-left min-w-0 flex-1 select-none"
                      >
                        <div className="font-semibold truncate">{bm.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">{bm.url}</div>
                      </button>
                      <button
                        type="button"
                        data-r2y2-no-context="true"
                        onClick={() => onToggleBookmark(bm.title, bm.url)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 shrink-0"
                        aria-label="Delete bookmark"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )
              )}

              {activeSheet === 'history' && (
                historyList.length === 0 ? (
                  <p className="text-slate-500 text-center py-6">No browsing history yet.</p>
                ) : (
                  <>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setHistoryList([])}
                        className="text-[11px] font-semibold text-red-600 hover:underline"
                      >
                        Clear history
                      </button>
                    </div>
                    {historyList.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        data-href={entry.url}
                        data-label={entry.title}
                        onClick={() => handleOpenExternalUrl(entry.url, entry.title)}
                        className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 select-none"
                      >
                        <div className="font-semibold truncate">{entry.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">{entry.url}</div>
                      </button>
                    ))}
                  </>
                )
              )}

              {activeSheet === 'downloads' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-slate-900">R2Y2 Browser Android APK</div>
                        <div className="text-[11px] text-slate-500">Latest signed APK (v{APP_APK_VERSION})</div>
                      </div>
                      <button
                        type="button"
                        disabled={apkBusy}
                        onClick={handleTriggerApkDownload}
                        className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-60 shrink-0"
                      >
                        {apkBusy ? '...' : 'Download'}
                      </button>
                    </div>
                    <a
                      href={APP_APK_API_URL}
                      download={APP_APK_FILENAME}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Direct APK link ({APP_APK_FILENAME})</span>
                    </a>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-slate-900">{APP_SOURCE_ZIP_FILENAME}</div>
                        <div className="text-[11px] text-slate-500">Clean Kotlin Android project + GitHub Actions CI + APK</div>
                      </div>
                      <button
                        type="button"
                        disabled={apkBusy}
                        onClick={async () => {
                          setApkBusy(true);
                          const res = await downloadApkKitZip();
                          setApkBusy(false);
                          showToast(
                            res.ok
                              ? language === 'bn'
                                ? 'সোর্স ZIP ডাউনলোড শুরু হয়েছে'
                                : 'Android source ZIP download started'
                              : res.error || 'Download failed',
                          );
                        }}
                        className="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold disabled:opacity-60 shrink-0"
                      >
                        ZIP
                      </button>
                    </div>
                    <a
                      href={APP_KIT_ZIP_URL}
                      download={APP_SOURCE_ZIP_FILENAME}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-700 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Direct source ZIP link</span>
                    </a>
                  </div>
                </div>
              )}

              {activeSheet === 'reading' && (
                <div className="space-y-3">
                  <form onSubmit={handleAddReadingItem} className="flex gap-2">
                    <input
                      type="text"
                      value={readingUrlInput}
                      onChange={(e) => setReadingUrlInput(e.target.value)}
                      placeholder="https://example.com"
                      className="flex-1 h-9 px-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-slate-300"
                    />
                    <button
                      type="submit"
                      className="px-3 rounded-xl bg-slate-900 text-white font-semibold shrink-0"
                    >
                      Save
                    </button>
                  </form>
                  {readingList.length === 0 ? (
                    <p className="text-slate-500 text-center py-4">Your reading list is empty.</p>
                  ) : (
                    readingList.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200"
                      >
                        <button
                          type="button"
                          data-href={item.url}
                          data-label={item.title}
                          onClick={() => handleOpenExternalUrl(item.url, item.title)}
                          className="text-left min-w-0 flex-1 select-none"
                        >
                          <div className="font-semibold truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.url}</div>
                        </button>
                        <button
                          type="button"
                          data-r2y2-no-context="true"
                          onClick={() =>
                            setReadingList((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 shrink-0"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeSheet === 'add' && (
                <form onSubmit={handleAddShortcut} className="space-y-3">
                  <div>
                    <label className="block font-semibold mb-1">Name</label>
                    <input
                      type="text"
                      value={newShortcutName}
                      onChange={(e) => setNewShortcutName(e.target.value)}
                      placeholder="e.g. Google"
                      className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">URL</label>
                    <input
                      type="text"
                      required
                      value={newShortcutUrl}
                      onChange={(e) => setNewShortcutUrl(e.target.value)}
                      placeholder="https://www.google.com"
                      className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                  >
                    Add to Start page
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      <LinkContextMenu
        target={linkMenuTarget}
        onClose={() => setLinkMenuTarget(null)}
        onOpenBackground={handleOpenLinkInBackground}
        onOpenAndSwitch={handleOpenLinkAndSwitch}
        onCopy={handleCopyLink}
        onShare={handleShareLink}
        onOpenExternally={handleOpenLinkExternally}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-14 left-1/2 -translate-x-1/2 z-[80] px-4 py-2 rounded-full bg-[#23222b] border border-white/10 text-white text-xs font-medium shadow-xl whitespace-nowrap"
        >
          {notice}
        </div>
      )}
    </div>
  );
};
