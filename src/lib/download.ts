export const APP_APK_VERSION = '1.0.24';
export const APP_APK_VERSION_CODE = 25;
export const APP_APK_FILENAME = `R2Y2-Browser-v${APP_APK_VERSION}-debug.apk`;
export const APP_APK_API_URL = `/api/download/apk?v=${APP_APK_VERSION}`;
export const APP_APK_DIRECT_URL = `/r2y2-app-debug.apk?v=${APP_APK_VERSION}`;
export const APP_KIT_ZIP_URL = `/api/download/android-source?v=${APP_APK_VERSION}`;
export const APP_SOURCE_ZIP_FILENAME = 'R2Y2-Fast-Portal-Android-Source.zip';

export interface DownloadResult {
  ok: boolean;
  sizeBytes?: number;
  error?: string;
}

async function isPkZipArchive(blob: Blob): Promise<boolean> {
  if (blob.size < 4) return false;
  const header = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  return header[0] === 0x50 && header[1] === 0x4b;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 5000);
}

function triggerDirectUrlDownload(href: string, filename: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
  }, 2000);
}

export function triggerTextDownload(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mime });
  triggerBlobDownload(blob, filename);
}

async function fetchValidBinary(urls: string[], mimeType: string): Promise<Blob> {
  let lastError = 'Download failed.';
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        lastError = `Server returned HTTP ${res.status}`;
        continue;
      }
      const rawBlob = await res.blob();
      const valid = await isPkZipArchive(rawBlob);
      if (!valid) {
        lastError = 'Received non-APK response. Try copying the link and opening in Chrome.';
        continue;
      }
      return new Blob([rawBlob], { type: mimeType });
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error.';
    }
  }
  throw new Error(lastError);
}

export async function downloadRealApk(): Promise<DownloadResult> {
  try {
    const blob = await fetchValidBinary(
      [APP_APK_API_URL, APP_APK_DIRECT_URL],
      'application/vnd.android.package-archive',
    );
    triggerBlobDownload(blob, APP_APK_FILENAME);
    return { ok: true, sizeBytes: blob.size };
  } catch (err) {
    try {
      triggerDirectUrlDownload(APP_APK_DIRECT_URL, APP_APK_FILENAME);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'APK download failed.',
      };
    }
  }
}

export async function downloadApkKitZip(): Promise<DownloadResult> {
  try {
    const blob = await fetchValidBinary(
      [APP_KIT_ZIP_URL],
      'application/zip',
    );
    triggerBlobDownload(blob, APP_SOURCE_ZIP_FILENAME);
    return { ok: true, sizeBytes: blob.size };
  } catch (err) {
    try {
      triggerDirectUrlDownload(APP_KIT_ZIP_URL, APP_SOURCE_ZIP_FILENAME);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ZIP download failed.',
      };
    }
  }
}
