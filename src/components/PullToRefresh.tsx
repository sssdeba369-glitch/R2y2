import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCw } from 'lucide-react';

interface PullToRefreshProps {
  enabled: boolean;
  onRefresh: () => void;
}

const PULL_THRESHOLD = 68;
const MAX_PULL_DISTANCE = 96;
const ACTIVATION_DEADZONE = 14;

function isInsideBlockedOrScrolledElement(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const tag = node.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      node.isContentEditable ||
      node.getAttribute('role') === 'dialog' ||
      node.getAttribute('data-r2y2-no-ptr') === 'true'
    ) {
      return true;
    }
    if (node.scrollTop > 2) {
      const style = window.getComputedStyle(node);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({ enabled, onRefresh }) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const trackingRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const distanceRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    refreshingRef.current = refreshing;
  }, [refreshing]);

  useEffect(() => {
    if (!enabled) {
      trackingRef.current = false;
      distanceRef.current = 0;
      setPullDistance(0);
      return;
    }

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) {
        trackingRef.current = false;
        return;
      }
      if (window.scrollY > 2) {
        trackingRef.current = false;
        return;
      }
      if (isInsideBlockedOrScrolledElement(e.target)) {
        trackingRef.current = false;
        return;
      }
      trackingRef.current = true;
      startXRef.current = e.touches[0].clientX;
      startYRef.current = e.touches[0].clientY;
      distanceRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!trackingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 2) {
        trackingRef.current = false;
        distanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      const dx = e.touches[0].clientX - startXRef.current;
      const dy = e.touches[0].clientY - startYRef.current;

      // Cancel gesture on upward scroll or dominant horizontal swipe
      if (dy <= 0 || (Math.abs(dx) > Math.abs(dy) && distanceRef.current < 8)) {
        if (distanceRef.current === 0) {
          trackingRef.current = false;
        }
        return;
      }

      if (dy < ACTIVATION_DEADZONE) {
        return;
      }

      const adjusted = Math.min(
        MAX_PULL_DISTANCE,
        (dy - ACTIVATION_DEADZONE) * 0.55,
      );
      distanceRef.current = adjusted;
      setPullDistance(adjusted);
    };

    const finishGesture = () => {
      if (!trackingRef.current) return;
      trackingRef.current = false;
      const dist = distanceRef.current;
      distanceRef.current = 0;

      if (dist >= PULL_THRESHOLD && !refreshingRef.current) {
        setRefreshing(true);
        setPullDistance(52);
        onRefreshRef.current();
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
        resetTimerRef.current = window.setTimeout(() => {
          setRefreshing(false);
          setPullDistance(0);
          resetTimerRef.current = null;
        }, 600);
      } else {
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', finishGesture, { passive: true });
    window.addEventListener('touchcancel', finishGesture, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', finishGesture);
      window.removeEventListener('touchcancel', finishGesture);
    };
  }, [enabled]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  if (pullDistance <= 0 && !refreshing) return null;

  const ready = pullDistance >= PULL_THRESHOLD;
  const progress = Math.min(1, pullDistance / PULL_THRESHOLD);
  const rotation = Math.round(progress * 270);

  return (
    <div
      aria-live="polite"
      className="fixed left-1/2 top-2 z-[70] pointer-events-none"
      style={{
        transform: `translate(-50%, ${Math.max(0, pullDistance)}px)`,
        transition: trackingRef.current
          ? 'none'
          : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
        opacity: refreshing ? 1 : Math.min(1, progress + 0.2),
      }}
    >
      <div
        className={`w-10 h-10 rounded-full shadow-lg border flex items-center justify-center transition-colors ${
          ready || refreshing
            ? 'bg-emerald-500 border-emerald-400 text-white'
            : 'bg-white dark:bg-[#1E1C2D] border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-100'
        }`}
      >
        {refreshing ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <RotateCw
            className="w-5 h-5"
            style={{ transform: `rotate(${rotation}deg)` }}
          />
        )}
      </div>
    </div>
  );
};
