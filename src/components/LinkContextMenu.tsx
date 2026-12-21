import React from 'react';
import {
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Share2,
  SquareArrowOutUpRight,
  X,
} from 'lucide-react';
import { isSafeHttpUrl } from '../lib/nativeBrowser';

export interface LinkContextTarget {
  url: string;
  label?: string;
}

interface LinkContextMenuProps {
  target: LinkContextTarget | null;
  onClose: () => void;
  onOpenBackground: (url: string, label?: string) => void;
  onOpenAndSwitch: (url: string, label?: string) => void;
  onCopy: (url: string) => void;
  onShare: (url: string, label?: string) => void;
  onOpenExternally: (url: string) => void;
}

function normalizeSafeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (isSafeHttpUrl(trimmed)) return trimmed;
  try {
    const resolved = new URL(trimmed, window.location.href).toString();
    return isSafeHttpUrl(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

/**
 * Resolves a safe http/https URL from a tapped/long-pressed element,
 * traversing nested anchors, cards, ad/banner wrappers, and data-link attributes.
 */
export function extractLinkTargetFromElement(
  eventTarget: EventTarget | null,
): LinkContextTarget | null {
  if (!(eventTarget instanceof Element)) return null;

  // Skip interactive chrome controls that explicitly opt out
  if (eventTarget.closest('[data-r2y2-no-context="true"]')) return null;

  // 1. Standard (possibly nested) anchor tag
  const anchor = eventTarget.closest('a[href]') as HTMLAnchorElement | null;
  if (anchor) {
    const rawHref = anchor.getAttribute('href') || anchor.href;
    const safeUrl = normalizeSafeUrl(rawHref);
    if (safeUrl) {
      const label =
        anchor.getAttribute('aria-label') ||
        anchor.getAttribute('title') ||
        anchor.textContent?.trim().slice(0, 60) ||
        undefined;
      return { url: safeUrl, label };
    }
  }

  // 2. Banner/card/button wrapper carrying data-href / data-url / data-link
  const dataEl = eventTarget.closest(
    '[data-href], [data-url], [data-link], [data-target-url]',
  ) as HTMLElement | null;
  if (dataEl) {
    const raw =
      dataEl.dataset.href ||
      dataEl.dataset.url ||
      dataEl.dataset.link ||
      dataEl.dataset.targetUrl;
    const safeUrl = normalizeSafeUrl(raw);
    if (safeUrl) {
      const label =
        dataEl.dataset.label ||
        dataEl.getAttribute('aria-label') ||
        dataEl.getAttribute('title') ||
        dataEl.textContent?.trim().slice(0, 60) ||
        undefined;
      return { url: safeUrl, label };
    }
  }

  // 3. Button wrapping or pointing to a link text (e.g. redirect/ad button)
  const btn = eventTarget.closest('button[data-external-url]') as HTMLElement | null;
  if (btn) {
    const safeUrl = normalizeSafeUrl(btn.dataset.externalUrl);
    if (safeUrl) {
      return {
        url: safeUrl,
        label: btn.textContent?.trim().slice(0, 60) || undefined,
      };
    }
  }

  return null;
}

export async function copyLinkSafely(url: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function getDisplayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export const LinkContextMenu: React.FC<LinkContextMenuProps> = ({
  target,
  onClose,
  onOpenBackground,
  onOpenAndSwitch,
  onCopy,
  onShare,
  onOpenExternally,
}) => {
  if (!target) return null;

  const host = getDisplayHost(target.url);

  const actions = [
    {
      id: 'bg',
      label: 'Open in new tab',
      sub: 'Opens in background without leaving this page',
      icon: <Link2 className="w-4 h-4 text-[#c084fc]" />,
      onClick: () => {
        onOpenBackground(target.url, target.label || host);
        onClose();
      },
    },
    {
      id: 'switch',
      label: 'Open in new tab & switch',
      sub: 'Creates a tab and switches to it now',
      icon: <SquareArrowOutUpRight className="w-4 h-4 text-sky-400" />,
      onClick: () => {
        onOpenAndSwitch(target.url, target.label || host);
        onClose();
      },
    },
    {
      id: 'copy',
      label: 'Copy link address',
      icon: <Copy className="w-4 h-4 text-emerald-400" />,
      onClick: () => {
        onCopy(target.url);
        onClose();
      },
    },
    {
      id: 'share',
      label: 'Share link',
      icon: <Share2 className="w-4 h-4 text-amber-400" />,
      onClick: () => {
        onShare(target.url, target.label || host);
        onClose();
      },
    },
    {
      id: 'external',
      label: 'Open externally',
      icon: <ExternalLink className="w-4 h-4 text-zinc-300" />,
      onClick: () => {
        onOpenExternally(target.url);
        onClose();
      },
    },
  ];

  return (
    <div
      data-r2y2-no-context="true"
      data-r2y2-ignore-find="true"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-2.5 sm:p-4"
    >
      <div
        role="menu"
        aria-label="Link options"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#23222b] border border-white/12 text-zinc-100 shadow-2xl overflow-hidden"
      >
        {/* Header with URL preview */}
        <div className="px-4 py-3 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4 text-sky-300" />
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-white truncate">
                {target.label || host}
              </div>
              <div className="text-[11px] text-zinc-400 break-all line-clamp-2 leading-snug">
                {target.url}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close link menu"
            className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="py-1.5 divide-y divide-white/5">
          {actions.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={item.onClick}
              className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-white/8 active:bg-white/12 transition-colors"
            >
              <span className="w-8 h-8 rounded-xl bg-white/6 flex items-center justify-center shrink-0">
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold text-white">
                  {item.label}
                </span>
                {item.sub && (
                  <span className="block text-[11px] text-zinc-400 truncate">
                    {item.sub}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
