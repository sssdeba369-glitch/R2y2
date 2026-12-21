export interface R2Y2AndroidBridge {
  isNativeApp: () => boolean;
  openUrl: (url: string) => void;
  openUrlInNewTab?: (url: string) => void;
  openUrlInNewTabWithTimer?: (url: string, durationSec: number) => void;
  openUrlInBackgroundTab?: (url: string) => void;
  openOrFocusUrl?: (url: string) => void;
  openInCustomTab: (url: string) => void;
  setDesktopSite?: (enabled: boolean) => void;
  setPullToRefresh?: (enabled: boolean) => void;
  setNavPosition?: (bottom: boolean) => void;
  setPageZoom?: (zoomPercent: number) => void;
  setFullScreen?: (enabled: boolean) => void;
  openBookmarks?: () => void;
  openHistory?: () => void;
  openTabs?: () => void;
  getAppVersion?: () => string;
  getActiveTabUrl?: () => string;
  startAutoClicker?: (xPct: number, yPct: number, intervalMs: number, maxClicks: number) => void;
  stopAutoClicker?: () => void;
  tapAtPoint?: (xPct: number, yPct: number) => void;
  openGoogleSignIn?: (authUrl: string) => void;
  returnToPageOne?: () => void;
}

declare global {
  interface Window {
    R2Y2Android?: R2Y2AndroidBridge;
  }
}

export function isNativeAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.R2Y2Android?.openUrl);
  } catch {
    return false;
  }
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Opens an external website using the native top-level Android WebView
 * when running inside the R2Y2 APK (avoiding cross-origin iframe
 * net::ERR_BLOCKED_BY_RESPONSE errors), preserving cookies and original logins.
 */
export function openNativeBrowserUrl(url: string, newTab = false): boolean {
  if (typeof window === 'undefined' || !isSafeHttpUrl(url)) return false;
  try {
    if (newTab && window.R2Y2Android?.openUrlInNewTab) {
      window.R2Y2Android.openUrlInNewTab(url);
      return true;
    }
    if (window.R2Y2Android?.openUrl) {
      window.R2Y2Android.openUrl(url);
      return true;
    }
  } catch {
    // Fall through to false
  }
  return false;
}

/**
 * Opens an external URL in a NEW foreground native tab with a countdown timer badge.
 */
export function openNativeNewTabWithTimer(url: string, durationSec: number): boolean {
  if (typeof window === 'undefined' || !isSafeHttpUrl(url)) return false;
  try {
    if (window.R2Y2Android?.openUrlInNewTabWithTimer) {
      window.R2Y2Android.openUrlInNewTabWithTimer(url, durationSec);
      return true;
    }
    return openNativeBrowserUrl(url, true);
  } catch {
    return false;
  }
}

/**
 * Opens an external URL in a NEW background native tab without leaving the
 * user's currently visible page/tab.
 */
export function openNativeBackgroundTab(url: string): boolean {
  if (typeof window === 'undefined' || !isSafeHttpUrl(url)) return false;
  try {
    if (window.R2Y2Android?.openUrlInBackgroundTab) {
      window.R2Y2Android.openUrlInBackgroundTab(url);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Focuses an existing native tab matching `url` (preserving its WebView history
 * and scroll position) or opens it in a NEW tab so it never overwrites another
 * open page like cubig.club/account or YouTube.
 */
export function openOrFocusNativeBrowserUrl(url: string): boolean {
  if (typeof window === 'undefined' || !isSafeHttpUrl(url)) return false;
  try {
    if (window.R2Y2Android?.openOrFocusUrl) {
      window.R2Y2Android.openOrFocusUrl(url);
      return true;
    }
    return openNativeBrowserUrl(url, true);
  } catch {
    return false;
  }
}

/**
 * Opens a URL in Chrome Custom Tabs / external browser (used for Google Sign-In
 * and OAuth flows that disallow embedded WebViews).
 */
export function openNativeCustomTab(url: string): boolean {
  if (typeof window === 'undefined' || !isSafeHttpUrl(url)) return false;
  try {
    if (window.R2Y2Android?.openInCustomTab) {
      window.R2Y2Android.openInCustomTab(url);
      return true;
    }
  } catch {
    // Fall through to false
  }
  return false;
}

export function syncNativeDesktopSite(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.R2Y2Android?.setDesktopSite?.(enabled);
  } catch {
    // ignore
  }
}

export function convertUrlForDesktopSite(rawUrl: string, desktop: boolean): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (desktop) {
      if (host === 'm.youtube.com') {
        parsed.hostname = 'www.youtube.com';
        parsed.searchParams.set('app', 'desktop');
        return parsed.toString();
      }
      if (host === 'm.facebook.com') {
        parsed.hostname = 'www.facebook.com';
        return parsed.toString();
      }
      if (host === 'mobile.twitter.com') {
        parsed.hostname = 'twitter.com';
        return parsed.toString();
      }
      if (host.endsWith('.m.wikipedia.org')) {
        parsed.hostname = host.replace('.m.wikipedia.org', '.wikipedia.org');
        return parsed.toString();
      }
    } else if (host === 'www.youtube.com' && parsed.searchParams.get('app') === 'desktop') {
      parsed.searchParams.delete('app');
      return parsed.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export function syncNativePullToRefresh(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.R2Y2Android?.setPullToRefresh?.(enabled);
  } catch {
    // ignore
  }
}

export function syncNativeNavPosition(navPosition: 'top' | 'bottom'): void {
  if (typeof window === 'undefined') return;
  try {
    window.R2Y2Android?.setNavPosition?.(navPosition === 'bottom');
  } catch {
    // ignore
  }
}

export function syncNativePageZoom(zoomPercent: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.R2Y2Android?.setPageZoom?.(zoomPercent);
  } catch {
    // ignore
  }
}

export function buildGoogleSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`;
}

export const QUICK_TEST_SITES = [
  { label: 'R2Y2 Sites', url: 'https://r2y2.com/sites' },
  { label: 'Google', url: 'https://www.google.com/' },
  { label: 'YouTube', url: 'https://www.youtube.com/' },
  { label: 'Wikipedia', url: 'https://www.wikipedia.org/' },
] as const;

export const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/conductive-cove-nc62s/authentication/providers';

export const R2Y2_PAGE_ONE_URL = 'https://r2y2.com/sites';

export const R2Y2_WEB_APP_URL =
  'https://ais-pre-ybpuct245hdeham6tfxn6q-212450502637.asia-east1.run.app';

export const R2Y2_AUTH_CALLBACK_URL = 'r2y2://auth/callback';

export function openNativeGoogleSignIn(authUrl: string = R2Y2_PAGE_ONE_URL): boolean {
  if (typeof window === 'undefined' || !isSafeHttpUrl(authUrl)) return false;
  try {
    if (window.R2Y2Android?.openGoogleSignIn) {
      window.R2Y2Android.openGoogleSignIn(authUrl);
      return true;
    }
    return openNativeCustomTab(authUrl);
  } catch {
    return false;
  }
}

export function returnNativeToPageOne(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.R2Y2Android?.returnToPageOne) {
      window.R2Y2Android.returnToPageOne();
      return true;
    }
    return openNativeBrowserUrl(R2Y2_PAGE_ONE_URL, false);
  } catch {
    return false;
  }
}

export function isAuthOrOAuthUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (host === 'accounts.google.com' || host.endsWith('.accounts.google.com')) {
      return true;
    }
    if (host === 'oauth2.googleapis.com') {
      return true;
    }
    if (
      (host.endsWith('.firebaseapp.com') || host.endsWith('.web.app')) &&
      path.includes('/__/auth/')
    ) {
      return true;
    }
    if (path.includes('/oauth2') || path.includes('/auth/callback')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getOAuthCallbackUrl(): string {
  if (isNativeAndroidApp()) {
    return R2Y2_AUTH_CALLBACK_URL;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/auth/callback`;
  }
  return `${R2Y2_WEB_APP_URL}/auth/callback`;
}
