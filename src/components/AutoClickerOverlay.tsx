import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  GripHorizontal,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { isNativeAndroidApp } from '../lib/nativeBrowser';

interface AutoClickerOverlayProps {
  open: boolean;
  running: boolean;
  onSetRunning: (running: boolean) => void;
  onClose: () => void;
}

export const AutoClickerOverlay: React.FC<AutoClickerOverlayProps> = ({
  open,
  running,
  onSetRunning,
  onClose,
}) => {
  const [intervalMs, setIntervalMs] = useState(1000);
  const [maxClicks, setMaxClicks] = useState(0); // 0 = unlimited
  const [clickCount, setClickCount] = useState(0);
  const [target, setTarget] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.round(window.innerWidth / 2) : 200,
    y: typeof window !== 'undefined' ? Math.round(window.innerHeight / 2) : 320,
  }));
  const [panelPos, setPanelPos] = useState<{ x: number; y: number }>({
    x: 16,
    y: 120,
  });
  const [pulse, setPulse] = useState(false);

  const targetDragRef = useRef<{ dx: number; dy: number } | null>(null);
  const panelDragRef = useRef<{ dx: number; dy: number } | null>(null);
  const targetRef = useRef(target);
  const maxClicksRef = useRef(maxClicks);
  const countRef = useRef(clickCount);

  useEffect(() => {
    targetRef.current = target;
  }, [target]);

  useEffect(() => {
    maxClicksRef.current = maxClicks;
  }, [maxClicks]);

  useEffect(() => {
    countRef.current = clickCount;
  }, [clickCount]);

  useEffect(() => {
    if (!running) {
      try {
        window.R2Y2Android?.stopAutoClicker?.();
      } catch {
        // ignore
      }
      return;
    }

    if (isNativeAndroidApp() && window.R2Y2Android?.startAutoClicker) {
      const xPct = Math.max(0.02, Math.min(0.98, targetRef.current.x / Math.max(1, window.innerWidth)));
      const yPct = Math.max(0.05, Math.min(0.95, targetRef.current.y / Math.max(1, window.innerHeight)));
      window.R2Y2Android.startAutoClicker(xPct, yPct, intervalMs, maxClicks);
    }

    const id = window.setInterval(() => {
      const { x, y } = targetRef.current;
      const limit = maxClicksRef.current;
      if (limit > 0 && countRef.current >= limit) {
        onSetRunning(false);
        return;
      }

      setPulse(true);
      window.setTimeout(() => setPulse(false), 160);

      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      if (el && !el.closest('[data-r2y2-autoclicker="true"]')) {
        el.dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX: x,
            clientY: y,
          }),
        );
      }

      const nextCount = countRef.current + 1;
      countRef.current = nextCount;
      setClickCount(nextCount);
      if (limit > 0 && nextCount >= limit) {
        onSetRunning(false);
      }
    }, Math.max(100, intervalMs));

    return () => {
      window.clearInterval(id);
    };
  }, [running, intervalMs, maxClicks, onSetRunning]);

  if (!open) return null;

  return (
    <>
      {/* Draggable Target Crosshair */}
      <div
        data-r2y2-autoclicker="true"
        data-r2y2-ignore-find="true"
        data-r2y2-no-ptr="true"
        style={{ left: target.x - 22, top: target.y - 22 }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          targetDragRef.current = {
            dx: e.clientX - target.x,
            dy: e.clientY - target.y,
          };
        }}
        onPointerMove={(e) => {
          if (!targetDragRef.current) return;
          const nx = Math.max(20, Math.min(window.innerWidth - 20, e.clientX - targetDragRef.current.dx));
          const ny = Math.max(20, Math.min(window.innerHeight - 20, e.clientY - targetDragRef.current.dy));
          setTarget({ x: Math.round(nx), y: Math.round(ny) });
        }}
        onPointerUp={(e) => {
          e.currentTarget.releasePointerCapture(e.pointerId);
          targetDragRef.current = null;
        }}
        onPointerCancel={() => {
          targetDragRef.current = null;
        }}
        className={`fixed z-[60] w-11 h-11 rounded-full flex items-center justify-center touch-none cursor-move transition-transform ${
          running ? 'pointer-events-none' : ''
        } ${pulse ? 'scale-125' : 'scale-100'}`}
      >
        <div
          className={`w-11 h-11 rounded-full border-2 flex items-center justify-center shadow-lg ${
            running
              ? 'border-emerald-400 bg-emerald-500/20'
              : 'border-[#c084fc] bg-[#9333ea]/25'
          }`}
        >
          <Crosshair
            className={`w-5 h-5 ${running ? 'text-emerald-300' : 'text-[#e9d5ff]'}`}
          />
        </div>
      </div>

      {/* Floating Control Panel */}
      <div
        data-r2y2-autoclicker="true"
        data-r2y2-ignore-find="true"
        data-r2y2-no-ptr="true"
        style={{ left: panelPos.x, top: panelPos.y }}
        className="fixed z-[61] w-60 rounded-2xl bg-[#23222b] border border-white/15 shadow-2xl text-zinc-200 overflow-hidden select-none"
      >
        <div
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            panelDragRef.current = {
              dx: e.clientX - panelPos.x,
              dy: e.clientY - panelPos.y,
            };
          }}
          onPointerMove={(e) => {
            if (!panelDragRef.current) return;
            const nx = Math.max(8, Math.min(window.innerWidth - 248, e.clientX - panelDragRef.current.dx));
            const ny = Math.max(8, Math.min(window.innerHeight - 160, e.clientY - panelDragRef.current.dy));
            setPanelPos({ x: Math.round(nx), y: Math.round(ny) });
          }}
          onPointerUp={(e) => {
            e.currentTarget.releasePointerCapture(e.pointerId);
            panelDragRef.current = null;
          }}
          onPointerCancel={() => {
            panelDragRef.current = null;
          }}
          className="px-3 py-2.5 bg-[#1b1a22] border-b border-white/10 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <MousePointerClick className="w-4 h-4 text-[#c084fc] shrink-0" />
            <span className="text-xs font-bold text-white truncate">Auto Clicker</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                running
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-white/10 text-zinc-400'
              }`}
            >
              {running ? 'Running' : 'Idle'}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <GripHorizontal className="w-3.5 h-3.5 text-zinc-500" />
            <button
              type="button"
              onClick={() => {
                onSetRunning(false);
                onClose();
              }}
              aria-label="Close Auto Clicker"
              className="w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-zinc-400">Interval (ms)</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={running}
                onClick={() => setIntervalMs((v) => Math.max(100, v - 100))}
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-40 font-bold"
              >
                −
              </button>
              <span className="min-w-[46px] text-center font-semibold tabular-nums text-white">
                {intervalMs}
              </span>
              <button
                type="button"
                disabled={running}
                onClick={() => setIntervalMs((v) => Math.min(10000, v + 100))}
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-40 font-bold"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-zinc-400">Repeats (0 = ∞)</span>
            <input
              type="number"
              min={0}
              max={9999}
              disabled={running}
              value={maxClicks}
              onChange={(e) =>
                setMaxClicks(Math.max(0, Math.min(9999, Number(e.target.value) || 0)))
              }
              className="w-16 h-6 px-2 rounded-md bg-[#18171f] border border-white/15 text-right text-xs font-semibold text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-[#c084fc] disabled:opacity-50"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>
              Clicks: <strong className="text-white tabular-nums">{clickCount}</strong>
            </span>
            <button
              type="button"
              onClick={() => setClickCount(0)}
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          <button
            type="button"
            onClick={() => onSetRunning(!running)}
            className={`w-full h-9 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${
              running
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-[#9333ea] hover:bg-[#a855f7] text-white'
            }`}
          >
            {running ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Stop
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Start Auto Clicker
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
};
