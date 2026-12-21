import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  getOAuthCallbackUrl,
  isNativeAndroidApp,
  R2Y2_PAGE_ONE_URL,
  returnNativeToPageOne,
} from '../lib/nativeBrowser';

interface GoogleLoginButtonProps {
  onStartOAuth: (redirectTo: string) => Promise<void> | void;
  onReturnToPageOne?: () => void;
  disabled?: boolean;
  label?: string;
  redirectingLabel?: string;
  className?: string;
  timeoutMs?: number;
}

export function GoogleLoginButton({
  onStartOAuth,
  onReturnToPageOne,
  disabled = false,
  label = 'Continue with Google',
  redirectingLabel = 'Redirecting to Google...',
  className,
  timeoutMs = 8000,
}: GoogleLoginButtonProps) {
  const [loading, setLoading] = useState(false);
  const [stuckWarning, setStuckWarning] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    const handleCallbackEvent = () => {
      clearTimer();
      setLoading(false);
      setStuckWarning(false);
    };
    window.addEventListener('r2y2:auth-callback', handleCallbackEvent);
    return () => {
      clearTimer();
      window.removeEventListener('r2y2:auth-callback', handleCallbackEvent);
    };
  }, []);

  const handleReset = () => {
    clearTimer();
    setLoading(false);
    setStuckWarning(false);
  };

  const handleBackToPageOne = () => {
    clearTimer();
    setLoading(false);
    setStuckWarning(false);
    if (onReturnToPageOne) {
      onReturnToPageOne();
      return;
    }
    if (isNativeAndroidApp()) {
      returnNativeToPageOne();
      return;
    }
    window.location.assign(R2Y2_PAGE_ONE_URL);
  };

  const handleReload = () => {
    clearTimer();
    setLoading(false);
    setStuckWarning(false);
    if (isNativeAndroidApp()) {
      returnNativeToPageOne();
      return;
    }
    window.location.reload();
  };

  const handleGoogleLogin = async () => {
    if (loading || disabled) return;
    setLoading(true);
    setStuckWarning(false);
    clearTimer();

    const callbackUrl = getOAuthCallbackUrl();
    timerRef.current = window.setTimeout(() => {
      setStuckWarning(true);
    }, timeoutMs);

    try {
      await onStartOAuth(callbackUrl);
    } catch (err) {
      console.error('Google OAuth start failed:', err);
      clearTimer();
      setLoading(false);
      setStuckWarning(false);
    }
  };

  return (
    <div className="space-y-2 w-full">
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading || disabled}
        className={
          className ||
          'w-full rounded-lg border px-4 py-2.5 font-medium flex items-center justify-center gap-2.5 disabled:opacity-60'
        }
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
        )}
        <span>{loading ? redirectingLabel : label}</span>
      </button>

      {stuckWarning && (
        <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-300 space-y-2">
          <p>
            Still signed out after returning? Retry Google Sign-In inside the
            app flow or refresh Page 1 (r2y2.com/sites).
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleReset();
                void handleGoogleLogin();
              }}
              className="px-2.5 py-1 rounded-md bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold"
            >
              Retry Google Sign-In
            </button>
            <button
              type="button"
              onClick={handleReload}
              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
            >
              Refresh Page
            </button>
            <button
              type="button"
              onClick={handleBackToPageOne}
              className="px-2.5 py-1 rounded-md border border-amber-400/40 text-[11px] font-semibold hover:bg-amber-500/10"
            >
              Back to R2Y2 Sites (Page 1)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
