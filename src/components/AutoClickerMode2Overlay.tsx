import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crosshair,
  GripHorizontal,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  AutoClickerSettings,
  AutoClickerStep,
  SavedAutoClickerConfig,
} from '../types/workspace';
import { AutoClickerSettingsModal, formatHms } from './AutoClickerSettingsModal';

interface AutoClickerMode2OverlayProps {
  open: boolean;
  running: boolean;
  onSetRunning: (running: boolean) => void;
  onSmartBack: () => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

type DelayUnit = 'ms' | 's' | 'min';

interface BubblePrefs {
  x: number;
  y: number;
  bubbleSize: number; // 42..84
  panelWidth: number; // 240..420
  pinSize: number; // 24..48
  minimized: boolean;
}

const PREFS_KEY = 'r2y2_autoclicker_bubble_prefs_v1';
const SETTINGS_KEY = 'r2y2_autoclicker_settings_v1';
const CONFIGS_KEY = 'r2y2_autoclicker_configs_v1';
const STEPS_KEY = 'r2y2_autoclicker_steps_v1';

const SPEED_PRESETS = [300, 1000, 2000, 3000, 5000];
const SIZE_PRESETS = [
  { label: 'Small', bubble: 46, panel: 260, pin: 26 },
  { label: 'Medium', bubble: 58, panel: 310, pin: 32 },
  { label: 'Large', bubble: 74, panel: 370, pin: 40 },
];

const UNIT_LABELS: Record<DelayUnit, string> = {
  ms: 'Millisecond(s)',
  s: 'Second(s)',
  min: 'Minute(s)',
};

const DEFAULT_SETTINGS: AutoClickerSettings = {
  configId: 'config-0',
  configName: 'Config 0',
  stopCondition: 'indefinite',
  durationSeconds: 300,
  maxCycles: 10,
  antiDetection: false,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadPrefs(): BubblePrefs {
  const saved = loadJson<Partial<BubblePrefs>>(PREFS_KEY, {});
  const w = typeof window !== 'undefined' ? window.innerWidth : 390;
  return {
    x: typeof saved.x === 'number' ? saved.x : Math.max(12, w - 76),
    y: typeof saved.y === 'number' ? saved.y : 180,
    bubbleSize: typeof saved.bubbleSize === 'number' ? clamp(saved.bubbleSize, 42, 84) : 56,
    panelWidth: typeof saved.panelWidth === 'number' ? clamp(saved.panelWidth, 240, 420) : 300,
    pinSize: typeof saved.pinSize === 'number' ? clamp(saved.pinSize, 24, 48) : 32,
    minimized: typeof saved.minimized === 'boolean' ? saved.minimized : false,
  };
}

function formatDelay(ms: number): string {
  if (ms >= 60000) {
    const mins = ms / 60000;
    return Number.isInteger(mins) ? `${mins}m` : `${mins.toFixed(1)}m`;
  }
  if (ms < 1000) return `${ms}ms`;
  const sec = ms / 1000;
  return Number.isInteger(sec) ? `${sec}s` : `${sec.toFixed(1)}s`;
}

function msToUnitValue(ms: number): { value: number; unit: DelayUnit } {
  if (ms >= 60000 && ms % 60000 === 0) {
    return { value: ms / 60000, unit: 'min' };
  }
  if (ms >= 1000 && ms % 1000 === 0) {
    return { value: ms / 1000, unit: 's' };
  }
  return { value: ms, unit: 'ms' };
}

function unitValueToMs(value: number, unit: DelayUnit): number {
  const safe = Math.max(1, value);
  if (unit === 'min') return clamp(Math.round(safe * 60000), 50, 3600000);
  if (unit === 's') return clamp(Math.round(safe * 1000), 50, 3600000);
  return clamp(Math.round(safe), 50, 3600000);
}

function detectLabelAtPoint(clientX: number, clientY: number): string {
  const uiEls = Array.from(
    document.querySelectorAll('[data-r2y2-autoclicker="true"]'),
  ) as HTMLElement[];
  const prevPointer = uiEls.map((el) => el.style.pointerEvents);
  uiEls.forEach((el) => {
    el.style.pointerEvents = 'none';
  });
  const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
  uiEls.forEach((node, i) => {
    node.style.pointerEvents = prevPointer[i];
  });
  if (!el) return 'Target';
  const clickable =
    (el.closest('button, a, input, select, textarea, [role="button"]') as HTMLElement | null) ||
    el;
  const raw =
    clickable.getAttribute('aria-label') ||
    clickable.getAttribute('title') ||
    (clickable as HTMLInputElement).placeholder ||
    clickable.getAttribute('alt') ||
    clickable.innerText ||
    clickable.textContent ||
    clickable.tagName.toLowerCase();
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) return clickable.tagName.toLowerCase();
  return clean.length > 20 ? `${clean.slice(0, 19)}…` : clean;
}

export const AutoClickerMode2Overlay: React.FC<AutoClickerMode2OverlayProps> = ({
  open,
  running,
  onSetRunning,
  onSmartBack,
  onClose,
  onToast,
}) => {
  const [prefs, setPrefs] = useState<BubblePrefs>(loadPrefs);
  const [settings, setSettings] = useState<AutoClickerSettings>(() =>
    loadJson<AutoClickerSettings>(SETTINGS_KEY, DEFAULT_SETTINGS),
  );
  const [savedConfigs, setSavedConfigs] = useState<SavedAutoClickerConfig[]>(() => {
    const loaded = loadJson<SavedAutoClickerConfig[]>(CONFIGS_KEY, []);
    if (Array.isArray(loaded) && loaded.length > 0) return loaded;
    return [
      {
        id: 'config-0',
        name: 'Config 0',
        steps: [],
        intervalMs: 1000,
        autoBackAfterClick: false,
        loopMode: true,
        maxClicks: 0,
        stopCondition: 'indefinite',
        durationSeconds: 300,
        maxCycles: 10,
        antiDetection: false,
        savedAt: Date.now(),
      },
    ];
  });
  const [steps, setSteps] = useState<AutoClickerStep[]>(() => {
    const loaded = loadJson<AutoClickerStep[]>(STEPS_KEY, []);
    return Array.isArray(loaded) ? loaded : [];
  });
  const [intervalMs, setIntervalMs] = useState<number>(1000);
  const [maxClicks, setMaxClicks] = useState<number>(0); // 0 = unlimited
  const [loopMode, setLoopMode] = useState<boolean>(true);
  const [autoBackAfterClick, setAutoBackAfterClick] = useState<boolean>(false);

  const [isPicking, setIsPicking] = useState<boolean>(false);
  const [pickCursor, setPickCursor] = useState<{ x: number; y: number } | null>(null);
  const [showSizeDrawer, setShowSizeDrawer] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [delayDraftValue, setDelayDraftValue] = useState<string>('1000');
  const [delayDraftUnit, setDelayDraftUnit] = useState<DelayUnit>('ms');

  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [clickCount, setClickCount] = useState<number>(0);
  const [cyclesCompleted, setCyclesCompleted] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [ripplePoint, setRipplePoint] = useState<{
    xPct: number;
    yPct: number;
    key: number;
  } | null>(null);

  // Refs for accurate timer execution
  const stepsRef = useRef(steps);
  const intervalRef = useRef(intervalMs);
  const maxClicksRef = useRef(maxClicks);
  const clickCountRef = useRef(clickCount);
  const loopRef = useRef(loopMode);
  const autoBackRef = useRef(autoBackAfterClick);
  const settingsRef = useRef(settings);
  const onSmartBackRef = useRef(onSmartBack);
  const onSetRunningRef = useRef(onSetRunning);
  const onToastRef = useRef(onToast);

  stepsRef.current = steps;
  intervalRef.current = intervalMs;
  maxClicksRef.current = maxClicks;
  clickCountRef.current = clickCount;
  loopRef.current = loopMode;
  autoBackRef.current = autoBackAfterClick;
  settingsRef.current = settings;
  onSmartBackRef.current = onSmartBack;
  onSetRunningRef.current = onSetRunning;
  onToastRef.current = onToast;

  const dragPanelRef = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  const dragBubbleRef = useRef<{
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);
  const resizeRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const pinDragRef = useRef<{ id: string; moved: boolean } | null>(null);
  const bubbleTapTimerRef = useRef<number | null>(null);
  const lastBubbleTapRef = useRef<number>(0);
  const stepIndexRef = useRef<number>(0);
  const cyclesCompletedRef = useRef<number>(0);
  const stepTimerRef = useRef<number | null>(null);
  const autoBackTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIGS_KEY, JSON.stringify(savedConfigs));
    } catch {
      // ignore
    }
  }, [savedConfigs]);

  useEffect(() => {
    try {
      localStorage.setItem(STEPS_KEY, JSON.stringify(steps));
    } catch {
      // ignore
    }
  }, [steps]);

  const notify = (msg: string) => {
    onToastRef.current?.(msg);
  };

  const performAutoClick = useCallback((xPct: number, yPct: number) => {
    const clientX = (clamp(xPct, 2, 98) / 100) * window.innerWidth;
    const clientY = (clamp(yPct, 2, 98) / 100) * window.innerHeight;

    const uiEls = Array.from(
      document.querySelectorAll('[data-r2y2-autoclicker="true"]'),
    ) as HTMLElement[];
    const prevPointer = uiEls.map((el) => el.style.pointerEvents);
    uiEls.forEach((el) => {
      el.style.pointerEvents = 'none';
    });
    const rawTarget = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    uiEls.forEach((el, i) => {
      el.style.pointerEvents = prevPointer[i];
    });

    setRipplePoint({ xPct, yPct, key: Date.now() });
    const nextClicks = clickCountRef.current + 1;
    clickCountRef.current = nextClicks;
    setClickCount(nextClicks);

    if (rawTarget) {
      const clickable =
        (rawTarget.closest(
          'button, a, input, select, textarea, [role="button"]',
        ) as HTMLElement | null) || rawTarget;
      clickable.click();
      if (clickable.tagName === 'INPUT' || clickable.tagName === 'TEXTAREA') {
        clickable.focus();
      }
    }

    try {
      window.R2Y2Android?.tapAtPoint?.(
        clamp(xPct / 100, 0.02, 0.98),
        clamp(yPct / 100, 0.02, 0.98),
      );
    } catch {
      // ignore if not in native APK
    }

    return nextClicks;
  }, []);

  const findPrimaryAutoTarget = useCallback((): {
    xPct: number;
    yPct: number;
    label: string;
  } => {
    const candidates = Array.from(
      document.querySelectorAll('main button, main a, [role="button"]'),
    ) as HTMLElement[];
    for (const el of candidates) {
      if (el.closest('[data-r2y2-autoclicker="true"]')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width >= 30 && rect.height >= 24 && rect.top >= 40 && rect.bottom <= window.innerHeight - 40) {
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        return {
          xPct: clamp((cx / Math.max(1, window.innerWidth)) * 100, 5, 95),
          yPct: clamp((cy / Math.max(1, window.innerHeight)) * 100, 5, 95),
          label: detectLabelAtPoint(cx, cy),
        };
      }
    }
    return { xPct: 50, yPct: 50, label: 'Center' };
  }, []);

  const handleToggleRun = useCallback(() => {
    if (running) {
      onSetRunning(false);
      return;
    }
    if (stepsRef.current.length === 0) {
      const auto = findPrimaryAutoTarget();
      const quickStep: AutoClickerStep = {
        id: `step-${Date.now()}`,
        type: 'click',
        xPct: auto.xPct,
        yPct: auto.yPct,
        label: auto.label,
        delayMs: intervalRef.current,
      };
      stepsRef.current = [quickStep];
      setSteps([quickStep]);
      notify(`Auto Click started on "${auto.label}"`);
    }
    setIsPicking(false);
    onSetRunning(true);
  }, [running, onSetRunning, findPrimaryAutoTarget]);

  // Countdown timer when Stop After = Amount of time
  useEffect(() => {
    if (!running || settings.stopCondition !== 'time') {
      setRemainingSeconds(null);
      return;
    }
    let left = Math.max(1, settings.durationSeconds);
    setRemainingSeconds(left);
    const countdown = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(countdown);
        setRemainingSeconds(0);
        onSetRunningRef.current(false);
        setActiveStepIndex(null);
        notify('Auto Clicker stopped: time limit reached');
      } else {
        setRemainingSeconds(left);
      }
    }, 1000);
    return () => window.clearInterval(countdown);
  }, [running, settings.stopCondition, settings.durationSeconds]);

  // Main multi-step execution loop with anti-detection & smart back
  useEffect(() => {
    if (!running) {
      setActiveStepIndex(null);
      if (stepTimerRef.current !== null) {
        window.clearTimeout(stepTimerRef.current);
        stepTimerRef.current = null;
      }
      if (autoBackTimeoutRef.current !== null) {
        window.clearTimeout(autoBackTimeoutRef.current);
        autoBackTimeoutRef.current = null;
      }
      try {
        window.R2Y2Android?.stopAutoClicker?.();
      } catch {
        // ignore
      }
      return;
    }

    if (stepsRef.current.length === 0) {
      onSetRunningRef.current(false);
      return;
    }

    let cancelled = false;
    stepIndexRef.current = 0;
    cyclesCompletedRef.current = 0;
    setCyclesCompleted(0);

    const scheduleNext = () => {
      if (cancelled || stepsRef.current.length === 0) return;

      const idx = stepIndexRef.current % stepsRef.current.length;
      const step = stepsRef.current[idx];
      const baseDelay = Math.max(50, step.delayMs ?? intervalRef.current);
      const anti = settingsRef.current.antiDetection;
      const stepDelay = anti
        ? Math.max(50, Math.round(baseDelay * (0.9 + Math.random() * 0.2)))
        : baseDelay;

      setActiveStepIndex(idx);

      if (step.type === 'click' && step.xPct !== undefined && step.yPct !== undefined) {
        const jitterX = anti ? (Math.random() - 0.5) * 1.4 : 0;
        const jitterY = anti ? (Math.random() - 0.5) * 1.4 : 0;
        const countNow = performAutoClick(
          clamp(step.xPct + jitterX, 2, 98),
          clamp(step.yPct + jitterY, 2, 98),
        );
        if (maxClicksRef.current > 0 && countNow >= maxClicksRef.current) {
          stepTimerRef.current = window.setTimeout(() => {
            if (!cancelled) {
              onSetRunningRef.current(false);
              setActiveStepIndex(null);
              notify(`Stopped after ${maxClicksRef.current} clicks`);
            }
          }, 120);
          return;
        }
        if (autoBackRef.current) {
          const backDelay = Math.min(1200, Math.max(80, Math.floor(stepDelay * 0.55)));
          autoBackTimeoutRef.current = window.setTimeout(() => {
            if (!cancelled) onSmartBackRef.current();
          }, backDelay);
        }
      } else if (step.type === 'back') {
        onSmartBackRef.current();
      }

      const nextIdx = idx + 1;
      const finishedCycle = nextIdx >= stepsRef.current.length;

      if (finishedCycle) {
        cyclesCompletedRef.current += 1;
        setCyclesCompleted(cyclesCompletedRef.current);

        if (!loopRef.current) {
          stepTimerRef.current = window.setTimeout(() => {
            if (!cancelled) {
              onSetRunningRef.current(false);
              setActiveStepIndex(null);
            }
          }, Math.min(600, stepDelay));
          return;
        }

        if (
          settingsRef.current.stopCondition === 'cycles' &&
          cyclesCompletedRef.current >= settingsRef.current.maxCycles
        ) {
          stepTimerRef.current = window.setTimeout(() => {
            if (!cancelled) {
              onSetRunningRef.current(false);
              setActiveStepIndex(null);
              notify(`Completed ${settingsRef.current.maxCycles} cycles`);
            }
          }, Math.min(600, stepDelay));
          return;
        }
      }

      stepIndexRef.current = nextIdx % stepsRef.current.length;
      stepTimerRef.current = window.setTimeout(scheduleNext, stepDelay);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (stepTimerRef.current !== null) {
        window.clearTimeout(stepTimerRef.current);
        stepTimerRef.current = null;
      }
      if (autoBackTimeoutRef.current !== null) {
        window.clearTimeout(autoBackTimeoutRef.current);
        autoBackTimeoutRef.current = null;
      }
    };
  }, [running, performAutoClick]);

  // Reset picking when overlay closes
  useEffect(() => {
    if (!open) {
      setIsPicking(false);
      setEditingStepId(null);
      setShowSettingsModal(false);
    }
  }, [open]);

  const openDelayDialog = (step: AutoClickerStep) => {
    const parsed = msToUnitValue(step.delayMs ?? intervalMs);
    setDelayDraftValue(String(parsed.value));
    setDelayDraftUnit(parsed.unit);
    setEditingStepId(step.id);
  };

  const handleSaveDelayDialog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStepId) return;
    const ms = unitValueToMs(Number(delayDraftValue) || 100, delayDraftUnit);
    setSteps((prev) =>
      prev.map((s) => (s.id === editingStepId ? { ...s, delayMs: ms } : s)),
    );
    setEditingStepId(null);
    notify(`Step delay set to ${formatDelay(ms)}`);
  };

  const handleSaveSettings = (next: AutoClickerSettings) => {
    setSettings(next);
    if (next.stopCondition === 'cycles' || next.stopCondition === 'time') {
      setLoopMode(true);
    }
    setSavedConfigs((prev) => {
      const updatedEntry: SavedAutoClickerConfig = {
        id: next.configId,
        name: next.configName,
        steps,
        intervalMs,
        autoBackAfterClick,
        loopMode,
        maxClicks,
        stopCondition: next.stopCondition,
        durationSeconds: next.durationSeconds,
        maxCycles: next.maxCycles,
        antiDetection: next.antiDetection,
        savedAt: Date.now(),
      };
      if (prev.some((c) => c.id === next.configId)) {
        return prev.map((c) => (c.id === next.configId ? updatedEntry : c));
      }
      return [...prev, updatedEntry];
    });
    notify(`Saved ${next.configName}`);
  };

  const handleSaveAsNewConfig = (name: string, next: AutoClickerSettings) => {
    const newId = `config-${Date.now()}`;
    const updated: AutoClickerSettings = {
      ...next,
      configId: newId,
      configName: name,
    };
    setSettings(updated);
    setSavedConfigs((prev) => [
      ...prev,
      {
        id: newId,
        name,
        steps,
        intervalMs,
        autoBackAfterClick,
        loopMode,
        maxClicks,
        stopCondition: next.stopCondition,
        durationSeconds: next.durationSeconds,
        maxCycles: next.maxCycles,
        antiDetection: next.antiDetection,
        savedAt: Date.now(),
      },
    ]);
    notify(`Created ${name}`);
  };

  const handleLoadConfig = (cfg: SavedAutoClickerConfig) => {
    onSetRunning(false);
    setSteps(cfg.steps || []);
    setIntervalMs(cfg.intervalMs || 1000);
    setAutoBackAfterClick(Boolean(cfg.autoBackAfterClick));
    setLoopMode(typeof cfg.loopMode === 'boolean' ? cfg.loopMode : true);
    setMaxClicks(typeof cfg.maxClicks === 'number' ? cfg.maxClicks : 0);
    setSettings({
      configId: cfg.id,
      configName: cfg.name,
      stopCondition: cfg.stopCondition,
      durationSeconds: cfg.durationSeconds,
      maxCycles: cfg.maxCycles,
      antiDetection: cfg.antiDetection,
    });
    notify(`Loaded ${cfg.name}`);
  };

  const handleDeleteConfig = (id: string) => {
    setSavedConfigs((prev) => prev.filter((c) => c.id !== id));
    notify('Configuration deleted');
  };

  if (!open) return null;

  const editingStep = editingStepId
    ? steps.find((s) => s.id === editingStepId) || null
    : null;

  const safePanelLeft = clamp(
    prefs.x,
    8,
    Math.max(8, (typeof window !== 'undefined' ? window.innerWidth : 390) - prefs.panelWidth - 8),
  );
  const safePanelTop = clamp(
    prefs.y,
    8,
    Math.max(8, (typeof window !== 'undefined' ? window.innerHeight : 760) - 180),
  );

  return (
    <>
      {/* Animated Click Ripple */}
      {ripplePoint && (
        <div
          key={ripplePoint.key}
          data-r2y2-autoclicker="true"
          style={{
            left: `${ripplePoint.xPct}%`,
            top: `${ripplePoint.yPct}%`,
          }}
          className="fixed z-[64] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <span className="block w-12 h-12 rounded-full border-2 border-[#c084fc] bg-[#9333ea]/30 animate-ping" />
        </div>
      )}

      {/* Draggable Numbered Target Pins (1, 2, 3...) */}
      {steps.map((step, idx) => {
        if (step.type !== 'click' || step.xPct === undefined || step.yPct === undefined) {
          return null;
        }
        const isActive = activeStepIndex === idx && running;
        const size = prefs.pinSize;
        const delayText = formatDelay(step.delayMs ?? intervalMs);
        return (
          <div
            key={step.id}
            data-r2y2-autoclicker="true"
            data-r2y2-ignore-find="true"
            data-r2y2-no-ptr="true"
            style={{
              left: `${step.xPct}%`,
              top: `${step.yPct}%`,
            }}
            className="fixed z-[66] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 select-none"
          >
            <button
              type="button"
              onPointerDown={(e) => {
                if (running) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                pinDragRef.current = { id: step.id, moved: false };
              }}
              onPointerMove={(e) => {
                if (!pinDragRef.current || pinDragRef.current.id !== step.id) return;
                pinDragRef.current.moved = true;
                const nxPct = clamp((e.clientX / Math.max(1, window.innerWidth)) * 100, 3, 97);
                const nyPct = clamp((e.clientY / Math.max(1, window.innerHeight)) * 100, 3, 97);
                setSteps((prev) =>
                  prev.map((s) =>
                    s.id === step.id ? { ...s, xPct: nxPct, yPct: nyPct } : s,
                  ),
                );
              }}
              onPointerUp={(e) => {
                if (!pinDragRef.current || pinDragRef.current.id !== step.id) return;
                const wasMoved = pinDragRef.current.moved;
                pinDragRef.current = null;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                if (wasMoved) {
                  const label = detectLabelAtPoint(e.clientX, e.clientY);
                  setSteps((prev) =>
                    prev.map((s) => (s.id === step.id ? { ...s, label } : s)),
                  );
                } else {
                  openDelayDialog(step);
                }
              }}
              onPointerCancel={() => {
                pinDragRef.current = null;
              }}
              style={{ width: size, height: size }}
              aria-label={`Target ${idx + 1}: ${step.label}`}
              className={`rounded-full border-2 font-bold text-xs flex items-center justify-center shadow-lg touch-none transition-transform ${
                running ? 'pointer-events-none' : 'cursor-move'
              } ${
                isActive
                  ? 'bg-emerald-500 border-white text-white scale-115'
                  : 'bg-[#9333ea]/90 border-[#e9d5ff] text-white'
              }`}
            >
              {idx + 1}
            </button>

            <button
              type="button"
              onClick={() => openDelayDialog(step)}
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold leading-none tabular-nums shadow border ${
                running ? 'pointer-events-none' : ''
              } ${
                isActive
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                  : 'bg-[#1b1a22]/90 border-[#c084fc]/60 text-[#e9d5ff]'
              }`}
              title={`Tap to edit delay for step ${idx + 1}`}
            >
              {delayText}
            </button>
          </div>
        );
      })}

      {/* Fullscreen Target Picking Crosshair Layer */}
      {isPicking && (
        <div
          data-r2y2-autoclicker="true"
          data-r2y2-ignore-find="true"
          data-r2y2-no-ptr="true"
          onPointerMove={(e) => setPickCursor({ x: e.clientX, y: e.clientY })}
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('[data-r2y2-pick-cancel="true"]')) return;
            const xPct = clamp((e.clientX / Math.max(1, window.innerWidth)) * 100, 2, 98);
            const yPct = clamp((e.clientY / Math.max(1, window.innerHeight)) * 100, 2, 98);
            const label = detectLabelAtPoint(e.clientX, e.clientY);
            setSteps((prev) => [
              ...prev,
              {
                id: `step-${Date.now()}`,
                type: 'click',
                xPct,
                yPct,
                label,
                delayMs: intervalMs,
              },
            ]);
            setIsPicking(false);
            setPickCursor(null);
            notify(`Added target: "${label}"`);
          }}
          className="fixed inset-0 z-[75] bg-[#9333ea]/10 cursor-crosshair touch-none"
        >
          {pickCursor && (
            <>
              <div
                style={{ left: pickCursor.x }}
                className="fixed top-0 bottom-0 w-px bg-[#c084fc]/60 pointer-events-none"
              />
              <div
                style={{ top: pickCursor.y }}
                className="fixed left-0 right-0 h-px bg-[#c084fc]/60 pointer-events-none"
              />
            </>
          )}
          <div className="fixed top-12 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-[#1b1a22]/95 border border-[#c084fc] shadow-2xl flex items-center gap-3 text-xs text-white">
            <Crosshair className="w-4 h-4 text-[#c084fc] shrink-0" />
            <span className="font-semibold whitespace-nowrap">
              Tap anywhere to add target
            </span>
            <button
              type="button"
              data-r2y2-pick-cancel="true"
              onClick={() => {
                setIsPicking(false);
                setPickCursor(null);
              }}
              className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Minimized Floating Bubble Mode */}
      {prefs.minimized ? (
        <div
          data-r2y2-autoclicker="true"
          data-r2y2-ignore-find="true"
          data-r2y2-no-ptr="true"
          style={{
            left: clamp(prefs.x, 8, Math.max(8, (typeof window !== 'undefined' ? window.innerWidth : 390) - prefs.bubbleSize - 8)),
            top: clamp(prefs.y, 8, Math.max(8, (typeof window !== 'undefined' ? window.innerHeight : 760) - prefs.bubbleSize - 8)),
            width: prefs.bubbleSize,
            height: prefs.bubbleSize,
          }}
          className="fixed z-[70] select-none touch-none"
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragBubbleRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                dx: e.clientX - prefs.x,
                dy: e.clientY - prefs.y,
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              const d = dragBubbleRef.current;
              if (!d) return;
              if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 8) {
                d.moved = true;
              }
              if (d.moved) {
                setPrefs((p) => ({
                  ...p,
                  x: clamp(e.clientX - d.dx, 8, window.innerWidth - p.bubbleSize - 8),
                  y: clamp(e.clientY - d.dy, 8, window.innerHeight - p.bubbleSize - 8),
                }));
              }
            }}
            onPointerUp={(e) => {
              const d = dragBubbleRef.current;
              dragBubbleRef.current = null;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              if (!d || d.moved) return;
              const now = Date.now();
              if (now - lastBubbleTapRef.current < 240) {
                if (bubbleTapTimerRef.current !== null) {
                  window.clearTimeout(bubbleTapTimerRef.current);
                  bubbleTapTimerRef.current = null;
                }
                lastBubbleTapRef.current = 0;
                setPrefs((p) => ({ ...p, minimized: false }));
              } else {
                lastBubbleTapRef.current = now;
                bubbleTapTimerRef.current = window.setTimeout(() => {
                  bubbleTapTimerRef.current = null;
                  handleToggleRun();
                }, 240);
              }
            }}
            onPointerCancel={() => {
              dragBubbleRef.current = null;
            }}
            aria-label="Auto Clicker bubble (tap to start/stop, double-tap to expand)"
            title="Tap: Start/Stop · Double-tap: Expand"
            className={`w-full h-full rounded-full border-2 shadow-2xl flex flex-col items-center justify-center transition-colors ${
              running
                ? 'bg-emerald-600/95 border-emerald-200 text-white animate-pulse'
                : 'bg-[#23222b]/95 border-[#c084fc] text-[#e9d5ff]'
            }`}
          >
            {running ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5 ml-0.5" />
            )}
            <span className="text-[9px] font-bold leading-none mt-0.5 tabular-nums">
              {remainingSeconds !== null
                ? formatHms(remainingSeconds).slice(-5)
                : `${steps.length || 0}pt`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPrefs((p) => ({ ...p, minimized: false }))}
            aria-label="Expand Auto Clicker"
            className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white text-slate-900 border border-slate-300 shadow flex items-center justify-center"
          >
            <Maximize2 className="w-2.5 h-2.5" />
          </button>
        </div>
      ) : (
        /* Expanded Draggable & Resizable Panel */
        <div
          data-r2y2-autoclicker="true"
          data-r2y2-ignore-find="true"
          data-r2y2-no-ptr="true"
          style={{
            left: safePanelLeft,
            top: safePanelTop,
            width: prefs.panelWidth,
          }}
          className="fixed z-[70] rounded-2xl bg-[#23222b]/98 border border-white/15 shadow-2xl text-zinc-200 overflow-hidden select-none backdrop-blur-md"
        >
          {/* Draggable Header Bar */}
          <div
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              dragPanelRef.current = {
                dx: e.clientX - safePanelLeft,
                dy: e.clientY - safePanelTop,
                moved: true,
              };
            }}
            onPointerMove={(e) => {
              if (!dragPanelRef.current) return;
              setPrefs((p) => ({
                ...p,
                x: clamp(e.clientX - dragPanelRef.current!.dx, 8, window.innerWidth - p.panelWidth - 8),
                y: clamp(e.clientY - dragPanelRef.current!.dy, 8, window.innerHeight - 160),
              }));
            }}
            onPointerUp={(e) => {
              dragPanelRef.current = null;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerCancel={() => {
              dragPanelRef.current = null;
            }}
            className="px-2.5 py-2 bg-[#18171f] border-b border-white/10 flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing touch-none"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <GripHorizontal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <MousePointerClick className="w-4 h-4 text-[#c084fc] shrink-0" />
              <span className="text-[11px] font-bold text-white truncate">
                {settings.configName}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                  running
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-white/10 text-zinc-400'
                }`}
              >
                {running ? 'Running' : 'Idle'}
              </span>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowSizeDrawer((v) => !v)}
                aria-label="Customize size"
                title="Customize sizes"
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  showSizeDrawer ? 'bg-[#9333ea]/40 text-white' : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                aria-label="Auto Clicker settings"
                title="Settings & presets"
                className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <Settings className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setPrefs((p) => ({ ...p, minimized: true }))}
                aria-label="Minimize to bubble"
                title="Minimize to floating bubble"
                className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <Minimize2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSetRunning(false);
                  setIsPicking(false);
                  onClose();
                }}
                aria-label="Close Auto Clicker"
                className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-2.5 space-y-2.5 text-xs max-h-[62dvh] overflow-y-auto relative">
            {/* Customize Size Drawer */}
            {showSizeDrawer && (
              <div className="p-2.5 rounded-xl bg-[#18171f] border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-zinc-400">
                  <span>Customize Sizes</span>
                  <div className="flex items-center gap-1">
                    {SIZE_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            bubbleSize: preset.bubble,
                            panelWidth: preset.panel,
                            pinSize: preset.pin,
                          }))
                        }
                        className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-[#9333ea]/50 text-zinc-200 text-[9px] font-semibold"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-400 w-16 shrink-0">Bubble</span>
                  <input
                    type="range"
                    min={42}
                    max={84}
                    value={prefs.bubbleSize}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, bubbleSize: Number(e.target.value) }))
                    }
                    className="flex-1 accent-[#a855f7]"
                  />
                  <span className="w-9 text-right tabular-nums text-zinc-300">
                    {prefs.bubbleSize}px
                  </span>
                </label>
                <label className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-400 w-16 shrink-0">Pin</span>
                  <input
                    type="range"
                    min={24}
                    max={48}
                    value={prefs.pinSize}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, pinSize: Number(e.target.value) }))
                    }
                    className="flex-1 accent-[#a855f7]"
                  />
                  <span className="w-9 text-right tabular-nums text-zinc-300">
                    {prefs.pinSize}px
                  </span>
                </label>
                <label className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-400 w-16 shrink-0">Panel</span>
                  <input
                    type="range"
                    min={240}
                    max={420}
                    value={prefs.panelWidth}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, panelWidth: Number(e.target.value) }))
                    }
                    className="flex-1 accent-[#a855f7]"
                  />
                  <span className="w-9 text-right tabular-nums text-zinc-300">
                    {prefs.panelWidth}px
                  </span>
                </label>
              </div>
            )}

            {/* Primary Step Action Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={running}
                onClick={() => setIsPicking(true)}
                className="flex-1 h-8 rounded-lg bg-[#9333ea]/30 hover:bg-[#9333ea]/45 border border-[#c084fc]/40 text-[#f3e8ff] text-[11px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-45"
              >
                <Plus className="w-3.5 h-3.5" />
                Target
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() =>
                  setSteps((prev) => [
                    ...prev,
                    {
                      id: `step-${Date.now()}`,
                      type: 'back',
                      label: 'Auto Back',
                      delayMs: intervalMs,
                    },
                  ])
                }
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-45"
              >
                <ArrowLeft className="w-3 h-3" />
                Back
              </button>
              <button
                type="button"
                disabled={running || steps.length === 0}
                onClick={() => setSteps([])}
                title="Clear all steps"
                aria-label="Clear all steps"
                className="h-8 w-8 rounded-lg bg-white/10 hover:bg-rose-500/25 border border-white/10 text-zinc-300 hover:text-rose-300 flex items-center justify-center disabled:opacity-35"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Steps Sequence List */}
            {steps.length > 0 && (
              <div className="rounded-xl bg-[#18171f] border border-white/10 divide-y divide-white/5 max-h-28 overflow-y-auto">
                {steps.map((step, idx) => {
                  const isActive = activeStepIndex === idx && running;
                  return (
                    <div
                      key={step.id}
                      className={`px-2 py-1.5 flex items-center justify-between gap-1.5 text-[11px] ${
                        isActive ? 'bg-emerald-500/15' : ''
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0 ${
                            step.type === 'back'
                              ? 'bg-sky-500/30 text-sky-200'
                              : isActive
                                ? 'bg-emerald-500 text-white'
                                : 'bg-[#9333ea]/60 text-white'
                          }`}
                        >
                          {step.type === 'back' ? '↩' : idx + 1}
                        </span>
                        <span className="truncate text-zinc-200">{step.label}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openDelayDialog(step)}
                          className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-[#9333ea]/40 text-[10px] font-bold text-[#e9d5ff] tabular-nums"
                        >
                          {formatDelay(step.delayMs ?? intervalMs)}
                        </button>
                        <button
                          type="button"
                          disabled={running}
                          onClick={() =>
                            setSteps((prev) => prev.filter((s) => s.id !== step.id))
                          }
                          aria-label={`Remove step ${idx + 1}`}
                          className="p-0.5 text-zinc-500 hover:text-rose-400 disabled:opacity-30"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Default Speed Slider & Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-zinc-400 font-medium">Speed</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => setIntervalMs((v) => clamp(v - 200, 100, 8000))}
                    className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[10px] font-bold"
                  >
                    −0.2s
                  </button>
                  <span className="min-w-[44px] text-center font-bold tabular-nums text-white">
                    {formatDelay(intervalMs)}
                  </span>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => setIntervalMs((v) => clamp(v + 200, 100, 8000))}
                    className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[10px] font-bold"
                  >
                    +0.2s
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={100}
                max={8000}
                step={100}
                disabled={running}
                value={intervalMs}
                onChange={(e) => setIntervalMs(Number(e.target.value))}
                className="w-full accent-[#a855f7] disabled:opacity-50"
              />
              <div className="grid grid-cols-5 gap-1">
                {SPEED_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={running}
                    onClick={() => setIntervalMs(preset)}
                    className={`py-1 rounded text-[10px] font-bold tabular-nums transition-colors disabled:opacity-40 ${
                      intervalMs === preset
                        ? 'bg-[#9333ea] text-white'
                        : 'bg-white/8 hover:bg-white/15 text-zinc-300'
                    }`}
                  >
                    {formatDelay(preset)}
                  </button>
                ))}
              </div>
            </div>

            {/* Loop, Auto Back & Repeats Row */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setLoopMode((l) => !l)}
                className={`h-7 rounded-lg border text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  loopMode
                    ? 'bg-[#9333ea]/25 border-[#c084fc]/50 text-[#e9d5ff]'
                    : 'bg-white/5 border-white/10 text-zinc-400'
                }`}
              >
                <Repeat className="w-3 h-3" />
                Loop: {loopMode ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setAutoBackAfterClick((b) => !b)}
                className={`h-7 rounded-lg border text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  autoBackAfterClick
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                    : 'bg-white/5 border-white/10 text-zinc-400'
                }`}
              >
                <ArrowLeft className="w-3 h-3" />
                Auto Back: {autoBackAfterClick ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-zinc-400">Repeats (0 = ∞)</span>
              <input
                type="number"
                min={0}
                max={99999}
                disabled={running}
                value={maxClicks}
                onChange={(e) =>
                  setMaxClicks(clamp(Number(e.target.value) || 0, 0, 99999))
                }
                className="w-16 h-6 px-2 rounded-md bg-[#18171f] border border-white/15 text-right text-xs font-semibold text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-[#c084fc] disabled:opacity-50"
              />
            </div>

            {/* Stats & Reset */}
            <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-0.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span>
                  Clicks: <strong className="text-white tabular-nums">{clickCount}</strong>
                </span>
                <span>
                  Cycles: <strong className="text-white tabular-nums">{cyclesCompleted}</strong>
                </span>
                {remainingSeconds !== null && (
                  <span className="text-amber-300 font-bold tabular-nums">
                    {formatHms(remainingSeconds)}
                  </span>
                )}
                {settings.antiDetection && (
                  <span className="text-emerald-300 font-semibold">Anti-detect</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setClickCount(0);
                  clickCountRef.current = 0;
                  setCyclesCompleted(0);
                }}
                className="inline-flex items-center gap-1 hover:text-white shrink-0"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Start / Stop Button */}
            <button
              type="button"
              onClick={handleToggleRun}
              className={`w-full h-9 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${
                running
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-[#9333ea] hover:bg-[#a855f7] text-white'
              }`}
            >
              {running ? (
                <>
                  <Pause className="w-3.5 h-3.5" /> Stop Auto Clicker
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Start Auto Clicker
                </>
              )}
            </button>
          </div>

          {/* Bottom-right Panel Width Resize Handle */}
          <div
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              resizeRef.current = { startX: e.clientX, startWidth: prefs.panelWidth };
            }}
            onPointerMove={(e) => {
              if (!resizeRef.current) return;
              const delta = e.clientX - resizeRef.current.startX;
              setPrefs((p) => ({
                ...p,
                panelWidth: clamp(Math.round(resizeRef.current!.startWidth + delta), 240, 420),
              }));
            }}
            onPointerUp={(e) => {
              resizeRef.current = null;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerCancel={() => {
              resizeRef.current = null;
            }}
            title="Drag to resize panel width"
            className="absolute bottom-0 right-0 w-5 h-5 cursor-ew-resize touch-none flex items-end justify-end p-1 text-zinc-500 hover:text-zinc-200"
          >
            <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rounded-br-[2px]" />
          </div>
        </div>
      )}

      {/* Per-Target Delay Dialog */}
      {editingStep && (
        <div
          data-r2y2-autoclicker="true"
          data-r2y2-ignore-find="true"
          data-r2y2-no-ptr="true"
          onClick={() => setEditingStepId(null)}
          className="fixed inset-0 z-[85] bg-black/60 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveDelayDialog}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[300px] rounded-2xl bg-[#2a2934] border border-white/15 shadow-2xl p-4 text-zinc-100 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate">
                  Target Delay
                </h4>
                <p className="text-[11px] text-zinc-400 truncate">{editingStep.label}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStepId(null)}
                className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step="any"
                value={delayDraftValue}
                onChange={(e) => setDelayDraftValue(e.target.value)}
                autoFocus
                className="flex-1 h-9 px-3 rounded-xl bg-[#18171f] border border-white/15 text-sm font-semibold text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#c084fc]"
              />
              <select
                value={delayDraftUnit}
                onChange={(e) => setDelayDraftUnit(e.target.value as DelayUnit)}
                className="h-9 px-2.5 rounded-xl bg-[#18171f] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#c084fc]"
              >
                {(Object.keys(UNIT_LABELS) as DelayUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingStepId(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-[#9333ea] hover:bg-[#a855f7] text-xs font-bold text-white"
              >
                Save Delay
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full Settings & Saved Configurations Modal */}
      {showSettingsModal && (
        <AutoClickerSettingsModal
          settings={settings}
          savedConfigs={savedConfigs}
          onSaveSettings={handleSaveSettings}
          onSaveAsNewConfig={handleSaveAsNewConfig}
          onLoadConfig={handleLoadConfig}
          onDeleteConfig={handleDeleteConfig}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </>
  );
};
