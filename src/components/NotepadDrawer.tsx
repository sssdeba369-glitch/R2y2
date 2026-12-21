import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  NotebookPen,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Language } from '../types/workspace';
import { safeCopyText } from '../lib/hintFinder';
import { isNativeAndroidApp, openNativeBrowserUrl } from '../lib/nativeBrowser';

export interface QuickNote {
  id: string;
  title: string;
  body: string;
  rows?: string[];
  mode?: 'rows' | 'text';
  updatedAt: number;
}

interface NotepadGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
  bubbleX: number;
  bubbleY: number;
  minimized: boolean;
}

const NOTEPAD_STORAGE_KEY = 'r2y2_notepad_notes_v1';
const NOTEPAD_GEO_KEY = 'r2y2_notepad_geo_v1';

const TOTAL_ROWS = 100;
const MIN_WIDTH = 260;
const MIN_HEIGHT = 240;
const BUBBLE_SIZE = 56;

function makeNoteId(): string {
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyRows(): string[] {
  return Array.from({ length: TOTAL_ROWS }, () => '');
}

function normalizeRows(rows?: string[], fallbackBody?: string): string[] {
  if (Array.isArray(rows) && rows.length > 0) {
    return Array.from({ length: TOTAL_ROWS }, (_, i) =>
      typeof rows[i] === 'string' ? rows[i] : '',
    );
  }
  const result = createEmptyRows();
  if (fallbackBody && fallbackBody.trim()) {
    const lines = fallbackBody.split('\n');
    for (let i = 0; i < Math.min(TOTAL_ROWS, lines.length); i++) {
      result[i] = lines[i].replace(/^\s*\d+[.)]\s*/, '');
    }
  }
  return result;
}

function formatRowsAsText(rows: string[]): string {
  const out: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const val = (rows[i] || '').trim();
    if (val) out.push(`${i + 1}. ${val}`);
  }
  return out.join('\n');
}

interface ExtractedLink {
  raw: string;
  href: string;
  label: string;
}

const URL_MATCH_RE =
  /(?:https?:\/\/[^\s<>"')]+|www\.[^\s<>"')]+|\b[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s<>"')]*)?)/gi;

const COMMON_TLD_RE =
  /\.(com|net|org|io|ai|app|dev|co|me|info|biz|xyz|site|online|shop|store|bd|in|uk|us|gov|edu|tv|gg|cc|ly|to|pro|top|vip|live|cloud|page|link|tech|club|world|news|blog)(\/|$|\?|#|:)/i;

function extractLinksFromText(text: string): ExtractedLink[] {
  if (!text) return [];
  const matches = text.match(URL_MATCH_RE);
  if (!matches) return [];
  const seen = new Set<string>();
  const results: ExtractedLink[] = [];

  for (const token of matches) {
    const raw = token.replace(/[.,;:!?)\]]+$/, '');
    if (!raw || raw.includes('@')) continue;
    const hasProtocol = /^https?:\/\//i.test(raw);
    const hasWww = /^www\./i.test(raw);
    if (!hasProtocol && !hasWww && !COMMON_TLD_RE.test(raw)) continue;

    const candidate = hasProtocol ? raw : `https://${raw}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      const href = parsed.toString();
      if (seen.has(href)) continue;
      seen.add(href);
      const label = parsed.hostname.replace(/^www\./, '');
      results.push({ raw, href, label });
    } catch {
      // ignore invalid URLs
    }
  }
  return results;
}

function loadInitialNotes(): QuickNote[] {
  try {
    const raw = localStorage.getItem(NOTEPAD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as QuickNote[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((n) => ({
          ...n,
          rows: normalizeRows(n.rows, n.body),
          mode: n.mode === 'text' ? 'text' : 'rows',
        }));
      }
    }
  } catch {
    // ignore storage errors
  }
  return [
    {
      id: makeNoteId(),
      title: '1–100 List',
      body: '',
      rows: createEmptyRows(),
      mode: 'rows',
      updatedAt: Date.now(),
    },
  ];
}

function getViewportBounds(navPosition: 'top' | 'bottom') {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const bottomSafe = navPosition === 'bottom' ? 108 : 12;
  const topSafe = 12;
  return { vw, vh, topSafe, bottomSafe };
}

function clampGeometry(geo: NotepadGeometry, navPosition: 'top' | 'bottom'): NotepadGeometry {
  const { vw, vh, topSafe, bottomSafe } = getViewportBounds(navPosition);
  const maxW = Math.max(MIN_WIDTH, vw - 16);
  const maxH = Math.max(MIN_HEIGHT, vh - topSafe - bottomSafe);
  const width = Math.min(maxW, Math.max(MIN_WIDTH, geo.width));
  const height = Math.min(maxH, Math.max(MIN_HEIGHT, geo.height));
  const x = Math.min(Math.max(8, vw - width - 8), Math.max(8, geo.x));
  const y = Math.min(Math.max(topSafe, vh - height - bottomSafe), Math.max(topSafe, geo.y));
  const bubbleX = Math.min(Math.max(8, vw - BUBBLE_SIZE - 8), Math.max(8, geo.bubbleX));
  const bubbleY = Math.min(
    Math.max(topSafe, vh - BUBBLE_SIZE - bottomSafe),
    Math.max(topSafe, geo.bubbleY),
  );
  return { ...geo, width, height, x, y, bubbleX, bubbleY };
}

function loadInitialGeometry(navPosition: 'top' | 'bottom'): NotepadGeometry {
  const { vw, vh, bottomSafe } = getViewportBounds(navPosition);
  const defaultW = Math.min(370, Math.max(MIN_WIDTH, vw - 24));
  const defaultH = Math.min(480, Math.max(MIN_HEIGHT, vh - 160));
  const fallback: NotepadGeometry = {
    x: Math.max(12, vw - defaultW - 18),
    y: Math.max(70, Math.round((vh - defaultH) / 2)),
    width: defaultW,
    height: defaultH,
    bubbleX: Math.max(12, vw - BUBBLE_SIZE - 16),
    bubbleY: Math.max(84, vh - BUBBLE_SIZE - bottomSafe - 16),
    minimized: false,
  };
  try {
    const raw = localStorage.getItem(NOTEPAD_GEO_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NotepadGeometry>;
      return clampGeometry(
        {
          x: typeof parsed.x === 'number' ? parsed.x : fallback.x,
          y: typeof parsed.y === 'number' ? parsed.y : fallback.y,
          width: typeof parsed.width === 'number' ? parsed.width : fallback.width,
          height: typeof parsed.height === 'number' ? parsed.height : fallback.height,
          bubbleX: typeof parsed.bubbleX === 'number' ? parsed.bubbleX : fallback.bubbleX,
          bubbleY: typeof parsed.bubbleY === 'number' ? parsed.bubbleY : fallback.bubbleY,
          minimized: Boolean(parsed.minimized),
        },
        navPosition,
      );
    }
  } catch {
    // ignore storage errors
  }
  return clampGeometry(fallback, navPosition);
}

interface NotepadDrawerProps {
  open: boolean;
  language: Language;
  navPosition: 'top' | 'bottom';
  onClose: () => void;
  onFindText?: (text: string) => void;
  onOpenLinkInNewTab?: (url: string, title?: string) => void;
}

export const NotepadDrawer: React.FC<NotepadDrawerProps> = ({
  open,
  language,
  navPosition,
  onClose,
  onFindText,
  onOpenLinkInNewTab,
}) => {
  const [notes, setNotes] = useState<QuickNote[]>(() => loadInitialNotes());
  const [activeNoteId, setActiveNoteId] = useState<string>(() => notes[0]?.id || '');
  const [copied, setCopied] = useState(false);
  const [copiedRowIdx, setCopiedRowIdx] = useState<number | null>(null);
  const [rowFilter, setRowFilter] = useState('');
  const [geo, setGeo] = useState<NotepadGeometry>(() => loadInitialGeometry(navPosition));
  const [isMaximized, setIsMaximized] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  const rowInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const prevGeoBeforeMaxRef = useRef<Pick<NotepadGeometry, 'x' | 'y' | 'width' | 'height'> | null>(
    null,
  );

  // When reopened from the menu while minimized, expand automatically so user sees it right away
  const wasOpenRef = useRef(open);
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setGeo((prev) => clampGeometry({ ...prev, minimized: false }, navPosition));
    }
    wasOpenRef.current = open;
  }, [open, navPosition]);

  // Keep inside viewport on browser resize or navPosition change
  useEffect(() => {
    const syncBounds = () => {
      setGeo((prev) => clampGeometry(prev, navPosition));
    };
    syncBounds();
    window.addEventListener('resize', syncBounds);
    return () => window.removeEventListener('resize', syncBounds);
  }, [navPosition]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTEPAD_STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // ignore quota
    }
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTEPAD_GEO_KEY, JSON.stringify(geo));
    } catch {
      // ignore quota
    }
  }, [geo]);

  // Pointer drag / resize state ref
  const interactionRef = useRef<{
    kind: 'window-drag' | 'bubble-drag' | 'resize-br' | 'resize-bl';
    pointerId: number;
    startX: number;
    startY: number;
    orig: NotepadGeometry;
    moved: boolean;
  } | null>(null);

  const beginInteraction = (
    e: React.PointerEvent<HTMLElement>,
    kind: 'window-drag' | 'bubble-drag' | 'resize-br' | 'resize-bl',
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (kind === 'window-drag' && (e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    if (kind !== 'bubble-drag') e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    interactionRef.current = {
      kind,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      orig: geo,
      moved: false,
    };
    setIsInteracting(true);
  };

  const handleInteractionMove = (e: React.PointerEvent<HTMLElement>) => {
    const act = interactionRef.current;
    if (!act || act.pointerId !== e.pointerId) return;
    const dx = e.clientX - act.startX;
    const dy = e.clientY - act.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      act.moved = true;
    }

    if (act.kind === 'bubble-drag') {
      if (!act.moved) return;
      setGeo((prev) =>
        clampGeometry(
          {
            ...prev,
            bubbleX: act.orig.bubbleX + dx,
            bubbleY: act.orig.bubbleY + dy,
          },
          navPosition,
        ),
      );
      return;
    }

    if (act.kind === 'window-drag') {
      if (isMaximized) return;
      setGeo((prev) =>
        clampGeometry(
          {
            ...prev,
            x: act.orig.x + dx,
            y: act.orig.y + dy,
          },
          navPosition,
        ),
      );
      return;
    }

    if (act.kind === 'resize-br') {
      setIsMaximized(false);
      setGeo((prev) =>
        clampGeometry(
          {
            ...prev,
            width: act.orig.width + dx,
            height: act.orig.height + dy,
          },
          navPosition,
        ),
      );
      return;
    }

    if (act.kind === 'resize-bl') {
      setIsMaximized(false);
      const { vw } = getViewportBounds(navPosition);
      const nextWidth = Math.min(vw - 16, Math.max(MIN_WIDTH, act.orig.width - dx));
      const actualDelta = act.orig.width - nextWidth;
      setGeo((prev) =>
        clampGeometry(
          {
            ...prev,
            x: act.orig.x + actualDelta,
            width: nextWidth,
            height: act.orig.height + dy,
          },
          navPosition,
        ),
      );
    }
  };

  const endInteraction = (e: React.PointerEvent<HTMLElement>) => {
    const act = interactionRef.current;
    if (!act || act.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const wasTapBubble = act.kind === 'bubble-drag' && !act.moved;
    interactionRef.current = null;
    setIsInteracting(false);

    if (wasTapBubble) {
      setGeo((prev) => clampGeometry({ ...prev, minimized: false }, navPosition));
    }
  };

  const toggleMaximize = () => {
    const { vw, vh, topSafe, bottomSafe } = getViewportBounds(navPosition);
    if (isMaximized) {
      setIsMaximized(false);
      if (prevGeoBeforeMaxRef.current) {
        setGeo((prev) =>
          clampGeometry({ ...prev, ...prevGeoBeforeMaxRef.current }, navPosition),
        );
      }
      return;
    }
    prevGeoBeforeMaxRef.current = {
      x: geo.x,
      y: geo.y,
      width: geo.width,
      height: geo.height,
    };
    setIsMaximized(true);
    setGeo((prev) =>
      clampGeometry(
        {
          ...prev,
          x: 8,
          y: topSafe,
          width: vw - 16,
          height: vh - topSafe - bottomSafe,
        },
        navPosition,
      ),
    );
  };

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) ?? notes[0],
    [notes, activeNoteId],
  );

  const activeRows = useMemo(
    () => normalizeRows(activeNote?.rows, activeNote?.body),
    [activeNote?.rows, activeNote?.body],
  );

  const activeMode: 'rows' | 'text' = activeNote?.mode === 'text' ? 'text' : 'rows';

  const filledRowCount = useMemo(
    () => activeRows.filter((val) => val.trim().length > 0).length,
    [activeRows],
  );

  const nonEmptyNotesCount = useMemo(
    () =>
      notes.filter((n) => {
        if (n.body.trim().length > 0) return true;
        return Array.isArray(n.rows) && n.rows.some((r) => r.trim().length > 0);
      }).length,
    [notes],
  );

  const visibleRowIndices = useMemo(() => {
    const q = rowFilter.trim().toLowerCase();
    if (!q) {
      return Array.from({ length: TOTAL_ROWS }, (_, i) => i);
    }
    return Array.from({ length: TOTAL_ROWS }, (_, i) => i).filter((i) => {
      const numStr = String(i + 1);
      if (numStr === q || numStr.includes(q)) return true;
      return (activeRows[i] || '').toLowerCase().includes(q);
    });
  }, [rowFilter, activeRows]);

  if (!open || !activeNote) return null;

  // Minimized floating draggable bubble!
  if (geo.minimized) {
    return (
      <button
        type="button"
        data-r2y2-ignore-find="true"
        onPointerDown={(e) => beginInteraction(e, 'bubble-drag')}
        onPointerMove={handleInteractionMove}
        onPointerUp={endInteraction}
        onPointerCancel={endInteraction}
        aria-label={language === 'bn' ? 'নোটপ্যাড খুলুন' : 'Open Notepad bubble'}
        title={language === 'bn' ? 'ট্যাপ করে খুলুন • চেপে ধরে সরান' : 'Tap to expand • Drag to move'}
        style={{
          left: geo.bubbleX,
          top: geo.bubbleY,
          width: BUBBLE_SIZE,
          height: BUBBLE_SIZE,
        }}
        className={`fixed z-50 rounded-full bg-gradient-to-br from-violet-600 via-indigo-600 to-fuchsia-600 text-white shadow-[0_10px_28px_rgba(124,58,237,0.45)] border-2 border-white/75 dark:border-white/30 flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing ${
          isInteracting ? 'scale-110' : 'hover:scale-105 transition-transform'
        }`}
      >
        <NotebookPen className="w-6 h-6 pointer-events-none" />
        {nonEmptyNotesCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-yellow-400 text-slate-950 text-[10px] font-bold flex items-center justify-center tabular-nums shadow border border-white/80 pointer-events-none">
            {nonEmptyNotesCount}
          </span>
        )}
      </button>
    );
  }

  const updateActive = (patch: Partial<Pick<QuickNote, 'title' | 'body' | 'rows' | 'mode'>>) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNote.id ? { ...n, ...patch, updatedAt: Date.now() } : n,
      ),
    );
  };

  const handleRowChange = (index: number, value: string) => {
    const nextRows = [...activeRows];
    nextRows[index] = value;
    updateActive({ rows: nextRows, mode: 'rows' });
  };

  const handleSwitchMode = (target: 'rows' | 'text') => {
    if (target === activeMode) return;
    if (target === 'text') {
      const formatted = formatRowsAsText(activeRows);
      updateActive({ mode: 'text', body: formatted || activeNote.body });
    } else {
      const nextRows = normalizeRows(undefined, activeNote.body);
      updateActive({ mode: 'rows', rows: nextRows });
    }
  };

  const handleNewNote = () => {
    const fresh: QuickNote = {
      id: makeNoteId(),
      title: language === 'bn' ? `নোট ${notes.length + 1}` : `Note ${notes.length + 1}`,
      body: '',
      rows: createEmptyRows(),
      mode: 'rows',
      updatedAt: Date.now(),
    };
    setNotes((prev) => [fresh, ...prev]);
    setActiveNoteId(fresh.id);
    setRowFilter('');
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => {
      const filtered = prev.filter((n) => n.id !== id);
      if (filtered.length === 0) {
        const fallback: QuickNote = {
          id: makeNoteId(),
          title: '1–100 List',
          body: '',
          rows: createEmptyRows(),
          mode: 'rows',
          updatedAt: Date.now(),
        };
        setActiveNoteId(fallback.id);
        return [fallback];
      }
      if (id === activeNote.id) {
        setActiveNoteId(filtered[0].id);
      }
      return filtered;
    });
  };

  const exportText =
    activeMode === 'rows' ? formatRowsAsText(activeRows) : activeNote.body;

  const handleCopyAll = async () => {
    const text = exportText.trim() || activeNote.title;
    if (!text.trim()) return;
    const ok = await safeCopyText(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    }
  };

  const handleCopyRow = async (index: number) => {
    const val = (activeRows[index] || '').trim();
    if (!val) return;
    const ok = await safeCopyText(val);
    if (ok) {
      setCopiedRowIdx(index);
      window.setTimeout(() => setCopiedRowIdx((cur) => (cur === index ? null : cur)), 1100);
    }
  };

  const handleDownload = () => {
    if (!exportText.trim()) return;
    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (activeNote.title || 'r2y2-note').replace(/[^a-zA-Z0-9_-]+/g, '-');
    a.download = `${safeName}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleClearActive = () => {
    if (activeMode === 'rows') {
      updateActive({ rows: createEmptyRows(), body: '' });
    } else {
      updateActive({ body: '' });
    }
  };

  const handleOpenLink = (link: ExtractedLink) => {
    if (isNativeAndroidApp()) {
      openNativeBrowserUrl(link.href, true);
    }
    if (onOpenLinkInNewTab) {
      onOpenLinkInNewTab(link.href, link.label);
      setIsMaximized(false);
      setGeo((prev) => clampGeometry({ ...prev, minimized: true }, navPosition));
    }
  };

  const textModeLinks = activeMode === 'text' ? extractLinksFromText(activeNote.body) : [];
  const words = exportText.trim() ? exportText.trim().split(/\s+/).length : 0;

  return (
    <div
      data-r2y2-ignore-find="true"
      style={{
        left: geo.x,
        top: geo.y,
        width: geo.width,
        height: geo.height,
      }}
      className={`fixed z-50 rounded-2xl border border-slate-300 dark:border-white/20 bg-white/95 dark:bg-[#141222]/95 backdrop-blur-md text-slate-900 dark:text-slate-100 shadow-[0_18px_48px_rgba(0,0,0,0.42)] flex flex-col overflow-hidden ${
        isInteracting ? 'select-none ring-2 ring-violet-500/50' : ''
      }`}
    >
      {/* Draggable Floating Header */}
      <div
        onPointerDown={(e) => beginInteraction(e, 'window-drag')}
        onPointerMove={handleInteractionMove}
        onPointerUp={endInteraction}
        onPointerCancel={endInteraction}
        className="px-3 py-2 border-b border-slate-200 dark:border-white/10 bg-gradient-to-r from-violet-600/15 via-indigo-500/10 to-transparent flex items-center justify-between gap-2 touch-none cursor-grab active:cursor-grabbing shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0 pointer-events-none">
          <div className="w-7 h-7 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
            <NotebookPen className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold leading-tight truncate">
              {language === 'bn' ? 'নোটপ্যাড (1–100)' : 'Notepad (1–100)'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {Math.round(geo.width)}×{Math.round(geo.height)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleNewNote}
            title={language === 'bn' ? 'নতুন নোট' : 'New note'}
            className="w-7 h-7 rounded-lg bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsMaximized(false);
              setGeo((prev) => clampGeometry({ ...prev, minimized: true }, navPosition));
            }}
            aria-label="Minimize to bubble"
            title={language === 'bn' ? 'মিনিমাইজ (বাবল করুন)' : 'Minimize to bubble'}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/10"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleMaximize}
            aria-label={isMaximized ? 'Restore size' : 'Expand size'}
            title={
              isMaximized
                ? language === 'bn'
                  ? 'ছোট করুন'
                  : 'Restore'
                : language === 'bn'
                  ? 'বড় করুন'
                  : 'Maximize'
            }
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/10"
          >
            {isMaximized ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notepad"
            title={language === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-rose-500/15 hover:text-rose-500"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Note Selector Strip */}
      <div className="px-2.5 py-1.5 border-b border-slate-200/70 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-slate-50/80 dark:bg-[#0E0C1A]/80 shrink-0">
        {notes.map((n) => {
          const selected = n.id === activeNote.id;
          return (
            <div
              key={n.id}
              onClick={() => setActiveNoteId(n.id)}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] cursor-pointer shrink-0 max-w-[140px] transition-colors ${
                selected
                  ? 'bg-violet-600 text-white font-semibold'
                  : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-violet-500/40'
              }`}
            >
              <span className="truncate">{n.title || 'Untitled'}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteNote(n.id);
                }}
                aria-label="Delete note"
                className={`p-0.5 rounded hover:bg-black/15 ${
                  selected ? 'text-white/80 hover:text-white' : 'text-slate-400 hover:text-rose-400'
                }`}
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Title + Mode Switch (1–100 Boxes vs Free Text) */}
      <div className="px-2.5 pt-2.5 pb-1.5 flex items-center gap-1.5 shrink-0">
        <input
          type="text"
          value={activeNote.title}
          onChange={(e) => updateActive({ title: e.target.value })}
          placeholder={language === 'bn' ? 'নোটের শিরোনাম...' : 'Note title...'}
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0A14] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/40"
        />
        <div className="flex items-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#0B0A14] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSwitchMode('rows')}
            title={language === 'bn' ? '১ থেকে ১০০ ঘর' : '1–100 numbered boxes'}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold inline-flex items-center gap-1 transition-colors ${
              activeMode === 'rows'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ListOrdered className="w-3 h-3" />
            <span>1–100</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('text')}
            title={language === 'bn' ? 'সাধারণ নোট' : 'Free text note'}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold inline-flex items-center gap-1 transition-colors ${
              activeMode === 'text'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <AlignLeft className="w-3 h-3" />
            <span>Text</span>
          </button>
        </div>
      </div>

      {/* Editor Area: 1–100 Numbered Boxes OR Free Textarea */}
      {activeMode === 'rows' ? (
        <div className="flex-1 flex flex-col min-h-0 px-2.5 pb-2 gap-1.5">
          {/* Quick filter / jump to number */}
          <div className="relative flex items-center shrink-0">
            <Search className="w-3 h-3 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={rowFilter}
              onChange={(e) => setRowFilter(e.target.value)}
              placeholder={
                language === 'bn'
                  ? 'নম্বর (1-100) বা লেখা খুঁজুন...'
                  : 'Filter by # (1–100) or text...'
              }
              className="w-full h-7 pl-7 pr-7 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-[#0B0A14] text-[11px] focus:outline-none focus:ring-1 focus:ring-violet-500/40"
            />
            {rowFilter && (
              <button
                type="button"
                onClick={() => setRowFilter('')}
                aria-label="Clear filter"
                className="absolute right-2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Scrollable 1 to 100 individual boxes */}
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 min-h-0">
            {visibleRowIndices.map((idx) => {
              const val = activeRows[idx] || '';
              const hasText = val.trim().length > 0;
              const rowLinks = hasText ? extractLinksFromText(val) : [];
              return (
                <div
                  key={idx}
                  className={`flex flex-col rounded-xl border px-1.5 py-1 transition-colors ${
                    hasText
                      ? 'border-violet-500/35 bg-violet-500/5 dark:bg-violet-500/10'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0A14]/80 focus-within:border-violet-500/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`min-w-[28px] h-7 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                        hasText
                          ? 'bg-violet-600 text-white'
                          : 'bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <input
                      ref={(el) => {
                        rowInputRefs.current[idx] = el;
                      }}
                      type="text"
                      value={val}
                      onChange={(e) => handleRowChange(idx, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          const nextEl = rowInputRefs.current[idx + 1];
                          if (nextEl) {
                            nextEl.focus();
                            nextEl.scrollIntoView({ block: 'nearest' });
                          }
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          const prevEl = rowInputRefs.current[idx - 1];
                          if (prevEl) {
                            prevEl.focus();
                            prevEl.scrollIntoView({ block: 'nearest' });
                          }
                        }
                      }}
                      placeholder={`${language === 'bn' ? 'ঘর' : 'Line'} ${idx + 1}...`}
                      className={`flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] py-1 px-1 placeholder:text-slate-400/70 focus:outline-none ${
                        rowLinks.length > 0
                          ? 'text-cyan-700 dark:text-cyan-300 underline decoration-cyan-500/40'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    />
                    {hasText && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        {rowLinks.length > 0 && onOpenLinkInNewTab && (
                          <button
                            type="button"
                            onClick={() => handleOpenLink(rowLinks[0])}
                            title={
                              language === 'bn'
                                ? 'নতুন ট্যাবে খুলুন'
                                : 'Open link in new tab'
                            }
                            className="w-6 h-6 rounded-md flex items-center justify-center text-cyan-600 dark:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        {onFindText && (
                          <button
                            type="button"
                            onClick={() => onFindText(val.trim())}
                            title={language === 'bn' ? 'পেজে খুঁজুন' : 'Find in page'}
                            className="w-6 h-6 rounded-md flex items-center justify-center text-yellow-600 dark:text-yellow-300 hover:bg-yellow-400/15"
                          >
                            <Search className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyRow(idx)}
                          title={language === 'bn' ? 'এই ঘর কপি করুন' : 'Copy row'}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                        >
                          {copiedRowIdx === idx ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRowChange(idx, '')}
                          title={language === 'bn' ? 'ঘর খালি করুন' : 'Clear row'}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Clickable link chips inside the row (opens directly in a new tab in this browser) */}
                  {rowLinks.length > 0 && onOpenLinkInNewTab && (
                    <div className="flex flex-wrap gap-1 pl-[34px] pt-1 pb-0.5">
                      {rowLinks.map((lnk) => (
                        <button
                          key={lnk.href}
                          type="button"
                          onClick={() => handleOpenLink(lnk)}
                          title={lnk.href}
                          className="inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-md border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-medium text-cyan-700 dark:text-cyan-300 transition-colors"
                        >
                          <Globe className="w-3 h-3 shrink-0" />
                          <span className="truncate">{lnk.raw}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-80" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 px-2.5 pb-2 gap-1.5">
          <textarea
            value={activeNote.body}
            onChange={(e) => updateActive({ body: e.target.value })}
            placeholder={
              language === 'bn'
                ? 'এখানে লিংক, পাসওয়ার্ড, হিন্ট বা যেকোনো নোট লিখে রাখুন...'
                : 'Write quick notes, links, hints, or text here...'
            }
            className="flex-1 w-full min-h-[80px] resize-none px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0A14] text-xs sm:text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          />
          {textModeLinks.length > 0 && onOpenLinkInNewTab && (
            <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1.5 p-2 rounded-lg border border-cyan-500/25 bg-cyan-500/5 shrink-0">
              {textModeLinks.map((lnk) => (
                <button
                  key={lnk.href}
                  type="button"
                  onClick={() => handleOpenLink(lnk)}
                  title={lnk.href}
                  className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-medium text-cyan-700 dark:text-cyan-300 transition-colors"
                >
                  <Globe className="w-3 h-3 shrink-0" />
                  <span className="truncate">{lnk.raw}</span>
                  <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-80" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer Actions + Corner Resize Grips */}
      <div className="relative px-2.5 py-2 border-t border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-[#0E0C1A]/90 flex items-center justify-between gap-1.5 shrink-0">
        {/* Bottom-left resize grip */}
        <div
          onPointerDown={(e) => beginInteraction(e, 'resize-bl')}
          onPointerMove={handleInteractionMove}
          onPointerUp={endInteraction}
          onPointerCancel={endInteraction}
          title={language === 'bn' ? 'ছোট-বড় করুন' : 'Resize'}
          className="absolute left-0 bottom-0 w-5 h-5 cursor-nesw-resize touch-none flex items-end justify-start p-1 text-slate-400 hover:text-violet-500"
        >
          <span className="w-2.5 h-2.5 border-l-2 border-b-2 border-current rounded-bl-sm" />
        </div>

        <span className="pl-3 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
          {activeMode === 'rows'
            ? `${filledRowCount}/${TOTAL_ROWS}`
            : `${words}w · ${exportText.length}c`}
        </span>

        <div className="flex items-center gap-1 pr-4">
          {onFindText && activeMode === 'text' && (
            <button
              type="button"
              onClick={() => {
                const snippet = activeNote.body.trim();
                if (!snippet) return;
                onFindText(snippet);
              }}
              disabled={!activeNote.body.trim()}
              title={language === 'bn' ? 'পেজে খুঁজুন' : 'Find in page'}
              className="h-7 px-2 rounded-lg border border-yellow-400/40 bg-yellow-400/10 text-yellow-700 dark:text-yellow-300 text-[11px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Search className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyAll()}
            disabled={!exportText.trim()}
            title={language === 'bn' ? 'সব কপি করুন' : 'Copy all'}
            className="h-7 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-[11px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
          >
            {copied ? (
              <Check className="w-3 h-3 text-emerald-500" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!exportText.trim()}
            title="Download .txt"
            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 flex items-center justify-center disabled:opacity-40"
          >
            <Download className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleClearActive}
            disabled={!exportText.trim()}
            title={language === 'bn' ? 'সব মুছে ফেলুন' : 'Clear all'}
            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 flex items-center justify-center text-rose-500 disabled:opacity-40"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>

        {/* Bottom-right resize grip */}
        <div
          onPointerDown={(e) => beginInteraction(e, 'resize-br')}
          onPointerMove={handleInteractionMove}
          onPointerUp={endInteraction}
          onPointerCancel={endInteraction}
          title={language === 'bn' ? 'ছোট-বড় করুন' : 'Drag to resize'}
          className="absolute right-0 bottom-0 w-6 h-6 cursor-nwse-resize touch-none flex items-end justify-end p-1 text-violet-500/80 hover:text-violet-400"
        >
          <span className="w-3 h-3 border-r-2 border-b-2 border-current rounded-br-sm" />
        </div>
      </div>
    </div>
  );
};
