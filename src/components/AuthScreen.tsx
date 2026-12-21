import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Languages,
  Moon,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { R2Y2Logo } from './R2Y2Logo';
import { Language, ThemeMode } from '../types/workspace';
import { copy, R2Y2_LOGIN_URL } from '../lib/i18n';
import {
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import {
  FIREBASE_AUTH_PROVIDERS_URL,
  isNativeAndroidApp,
  openNativeBrowserUrl,
  openNativeCustomTab,
  openNativeGoogleSignIn,
  QUICK_TEST_SITES,
  R2Y2_PAGE_ONE_URL,
} from '../lib/nativeBrowser';
import {
  initGoogleSignInButton,
  VerifiedGoogleUser,
} from '../lib/googleSignIn';
import { GoogleLoginButton } from './GoogleLoginButton';

interface AuthScreenProps {
  language: Language;
  onToggleLanguage: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBrowseWithoutLogin?: () => void;
  onOpenQuickSite?: (url: string, label: string) => void;
  onGoogleUserVerified?: (user: VerifiedGoogleUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  language,
  onToggleLanguage,
  theme,
  onToggleTheme,
  onBrowseWithoutLogin,
  onOpenQuickSite,
  onGoogleUserVerified,
}) => {
  const t = copy[language];
  const nativeAndroid = isNativeAndroidApp();
  const gisBtnRef = useRef<HTMLDivElement | null>(null);
  const [gisReady, setGisReady] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [animPaused, setAnimPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [providerTip, setProviderTip] = useState(false);

  useEffect(() => {
    if (nativeAndroid) return;
    const el = gisBtnRef.current;
    if (!el) return;
    let cancelled = false;
    void initGoogleSignInButton(el, {
      theme: theme === 'dark' ? 'filled_black' : 'outline',
      width: 340,
      enableOneTap: true,
      onBusy: (busy) => {
        if (!cancelled) setLoading(busy);
      },
      onError: (msg) => {
        if (!cancelled) setErrorMsg(msg);
      },
      onSuccess: (verified) => {
        if (cancelled) return;
        setErrorMsg(null);
        setInfoMsg(
          language === 'bn'
            ? `সাইন-ইন সফল: ${verified.email}`
            : `Signed in as ${verified.email}`,
        );
        onGoogleUserVerified?.(verified);
      },
    }).then((ok) => {
      if (!cancelled) setGisReady(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [nativeAndroid, theme, language]);

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/operation-not-allowed') {
      setProviderTip(true);
      return language === 'bn'
        ? 'ইমেইল/পাসওয়ার্ড লগইন Firebase Console-এ এখনো চালু (Enable) করা হয়নি। নিচের লিংকে গিয়ে চালু করুন, অথবা লগইন ছাড়াই সরাসরি ওয়েবসাইট ব্রাউজ করুন।'
        : 'Email/Password sign-in is not enabled in Firebase Console yet. Enable it using the link below, use Continue with Google, or browse websites directly without login.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return language === 'bn' ? 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।' : 'Invalid email or password.';
    }
    if (code === 'auth/email-already-in-use') {
      return language === 'bn' ? 'এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট আছে।' : 'An account already exists with this email.';
    }
    if (code === 'auth/weak-password') {
      return language === 'bn' ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return language === 'bn' ? 'Google লগইন পপআপ বন্ধ করা হয়েছে।' : 'Google sign-in popup was closed.';
    }
    if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-supported-in-this-environment') {
      return language === 'bn'
        ? 'Android WebView-এর ভেতরে Google পপআপ সাইন-ইন অনুমোদিত নয়। নিরাপদ লগইনের জন্য Chrome-এ খুলুন অথবা লগইন ছাড়াই ব্রাউজ করুন।'
        : 'Google popup sign-in is restricted inside embedded WebViews. Open in Chrome to sign in securely, or browse websites without login.';
    }
    return err instanceof Error ? err.message : 'Authentication failed.';
  };

  const handleGoogleOAuthStart = async (redirectTo: string) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderTip(false);

    // Google blocks OAuth inside embedded Android WebViews (disallowed_useragent).
    // Open OAuth in Chrome Custom Tabs within the same flow and return to Page 1 (r2y2.com/sites).
    if (nativeAndroid) {
      const opened = openNativeGoogleSignIn(R2Y2_PAGE_ONE_URL);
      setInfoMsg(
        opened
          ? language === 'bn'
            ? 'একই ব্রাউজার ফ্লো-তে Chrome Custom Tab খোলা হয়েছে। লগইন শেষে স্বয়ংক্রিয়ভাবে Page 1 (r2y2.com/sites)-এ ফিরে যাবে।'
            : 'Opened Google Sign-In in Chrome Custom Tab. After login you will return to R2Y2 Sites (Page 1).'
          : language === 'bn'
            ? 'Google লগইন চালু করা যায়নি। নিচ থেকে লগইন ছাড়াই ব্রাউজ করুন।'
            : 'Could not open Chrome Custom Tab. You can browse websites below without login.',
      );
      if (!opened) {
        throw new Error('Could not open Chrome Custom Tab.');
      }
      return;
    }

    setLoading(true);
    try {
      await signInWithGoogle();
      window.dispatchEvent(new CustomEvent('r2y2:auth-callback'));
    } catch (err) {
      setErrorMsg(formatAuthError(err));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderTip(false);

    if (!email.trim() || !password) {
      setErrorMsg(language === 'bn' ? 'ইমেইল ও পাসওয়ার্ড লিখুন।' : 'Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(name || email.split('@')[0], email, password);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg(
        language === 'bn'
          ? 'পাসওয়ার্ড রিসেট করতে আগে আপনার ইমেইল লিখুন।'
          : 'Enter your email address first to send a password reset link.',
      );
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email);
      setInfoMsg(t.resetSent);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-124px)] bg-slate-50 dark:bg-[#080710] text-slate-900 dark:text-slate-100 transition-colors duration-200 flex flex-col">
      {/* Top 3-zone bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-4">
        <R2Y2Logo size="md" />

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <a
            href={R2Y2_LOGIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t.officialPortal}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#110F1D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-violet-500/50 transition-colors whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-violet-500" />
            <span>{t.langLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={t.toggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#110F1D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-violet-500/50 transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-violet-600" />
            )}
            <span className="hidden sm:inline">{t.toggleTheme}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-12 pt-2 flex flex-col gap-8">
        {/* Hero Banner Card matching R2Y2 screenshot */}
        <section
          aria-label="R2Y2 Overview"
          className="relative overflow-hidden rounded-3xl border border-violet-200/80 dark:border-violet-500/20 bg-gradient-to-br from-violet-100 via-white to-indigo-50 dark:from-[#1A0D35] dark:via-[#120926] dark:to-[#0C081B] px-6 sm:px-10 py-8 sm:py-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3.5">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-violet-700 dark:text-violet-300/90 uppercase">
                {t.heroEyebrow}
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.12] tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {t.heroTitleLead}
                <span className="text-violet-600 dark:text-violet-300">{t.heroTitleAccent}</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300/85 max-w-xl leading-relaxed">
                {t.heroSubtitle}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <a
                  href={R2Y2_LOGIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-violet-700 dark:text-violet-300 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>r2y2.com/login</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <span aria-hidden="true">·</span>
                <span>Sites Studio</span>
                <span aria-hidden="true">·</span>
                <span>Office & Ledger</span>
                <span aria-hidden="true">·</span>
                <span>AI Partner</span>
              </div>
            </div>

            {/* Dual Floating Preview Cards */}
            <div className="lg:col-span-5 flex flex-col items-center lg:items-end">
              <div className="relative w-full max-w-[330px] h-[205px] flex items-center justify-center">
                {/* Left Card: My sites */}
                <div
                  className={`animate-r2y2-card-a ${animPaused ? 'animation-paused' : ''} absolute left-2 top-3 w-[165px] rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#19132E]/95 p-3.5 shadow-xl`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    <span>My sites</span>
                    <span className="font-mono text-[10px] text-violet-600 dark:text-violet-300 tabular-nums">
                      +24%
                    </span>
                  </div>
                  <p className="mt-0.5 text-[9px] tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                    Grow a little, every day
                  </p>
                  <svg viewBox="0 0 140 62" className="w-full h-14 mt-2.5" fill="none">
                    <defs>
                      <linearGradient id="site-spark" x1="0" y1="0" x2="0" y2="62" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M4 50 L28 38 L52 43 L76 26 L104 29 L136 10 L136 58 L4 58 Z"
                      fill="url(#site-spark)"
                    />
                    <path
                      d="M4 50 L28 38 L52 43 L76 26 L104 29 L136 10"
                      stroke="#A78BFA"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                {/* Right Card: Today, one small step */}
                <div
                  className={`animate-r2y2-card-b ${animPaused ? 'animation-paused' : ''} absolute right-1 bottom-2 w-[178px] rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#1D1636]/95 p-3.5 shadow-2xl`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-300">
                    <span>R2Y2</span>
                    <span className="text-violet-600 dark:text-violet-300">AI</span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                    Today, one small step
                  </p>
                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                      <span className="h-2 flex-1 rounded bg-slate-200 dark:bg-white/15" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-white/25 shrink-0" />
                      <span className="h-2 w-4/5 rounded bg-slate-200 dark:bg-white/10" />
                    </div>
                  </div>
                  <p className="mt-3 text-[8.5px] tracking-widest text-slate-400 uppercase">
                    Your space. Your partner.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAnimPaused((p) => !p)}
                className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {animPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{animPaused ? t.resumeAnim : t.pauseAnim}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Auth Section */}
        <section className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center">
          <div className="space-y-2.5 mb-6">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-violet-600 dark:text-violet-300 uppercase">
              {language === 'bn' ? 'ঐচ্ছিক ক্লাউড সিঙ্ক' : 'Optional Cloud Sync'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'signin' ? t.welcomeTitle : t.signUpTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {language === 'bn'
                ? 'যেকোনো ওয়েবসাইটে (যেমন r2y2.com/sites) লগইন করতে এই ফর্মের প্রয়োজন নেই। সরাসরি আসল ওয়েবসাইট খুলুন।'
                : 'You do not need this login to browse or sign in to websites like r2y2.com/sites. Open the original website login directly below.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (nativeAndroid && openNativeBrowserUrl('https://r2y2.com/sites')) {
                    return;
                  }
                  if (onOpenQuickSite) {
                    onOpenQuickSite('https://r2y2.com/sites', 'R2Y2 Sites');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>
                  {language === 'bn' ? 'আসল r2y2.com/sites খুলুন' : 'Open real r2y2.com/sites'}
                </span>
              </button>
              {onBrowseWithoutLogin && (
                <button
                  type="button"
                  onClick={onBrowseWithoutLogin}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/20 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-violet-500/40"
                >
                  <span>
                    {language === 'bn' ? 'হোমপেজে ফিরুন' : 'Browser Homepage'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Segmented Tabs */}
          <div className="grid grid-cols-2 border-b border-slate-200 dark:border-white/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
              }}
              className={`pb-3 text-sm font-semibold transition-colors border-b-2 ${
                mode === 'signin'
                  ? 'border-violet-600 dark:border-violet-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.signInTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
              }}
              className={`pb-3 text-sm font-semibold transition-colors border-b-2 ${
                mode === 'signup'
                  ? 'border-violet-600 dark:border-violet-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.signUpTab}
            </button>
          </div>

          {/* Google Identity Services Button (popup-free) */}
          {!nativeAndroid && (
            <div
              ref={gisBtnRef}
              className={`w-full flex justify-center ${gisReady ? 'mb-2 min-h-[44px]' : 'hidden'}`}
            />
          )}

          {/* Continue with Google (APK Custom Tab / SDK fallback with stuck-callback warning) */}
          {(nativeAndroid || !gisReady) && (
            <GoogleLoginButton
              onStartOAuth={handleGoogleOAuthStart}
              disabled={loading}
              label={t.continueGoogle}
              redirectingLabel="Redirecting to Google..."
              className="w-full h-12 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171622] hover:bg-slate-50 dark:hover:bg-[#1F1E2E] text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
            />
          )}

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
            <span className="text-xs text-slate-500 dark:text-slate-400">{t.orEmail}</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200 leading-relaxed space-y-2">
              <p>{errorMsg}</p>
              {providerTip && (
                <div className="text-[11px] text-rose-700 dark:text-rose-200/95 space-y-1.5">
                  <p>
                    Firebase Console → Authentication → Sign-in method → Email/Password → Enable
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (nativeAndroid && openNativeBrowserUrl(R2Y2_LOGIN_URL)) {
                          return;
                        }
                        if (onOpenQuickSite) {
                          onOpenQuickSite(R2Y2_LOGIN_URL, 'r2y2.com/login');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                    >
                      <Globe className="w-3 h-3" />
                      <span>
                        {language === 'bn'
                          ? 'আসল r2y2.com/login খুলুন'
                          : 'Open real r2y2.com/login'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (nativeAndroid && openNativeCustomTab(FIREBASE_AUTH_PROVIDERS_URL)) {
                          return;
                        }
                        const link = document.createElement('a');
                        link.href = FIREBASE_AUTH_PROVIDERS_URL;
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                        link.click();
                      }}
                      className="inline-flex items-center gap-1.5 font-semibold underline text-rose-800 dark:text-rose-100 hover:opacity-80"
                    >
                      <span>
                        {language === 'bn'
                          ? 'Firebase Sign-in Settings খুলুন'
                          : 'Open Firebase Sign-in Settings'}
                      </span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-200">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.fullName}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rahman"
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D0C18] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@company.com"
                className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D0C18] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.password}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  className="w-full h-12 pl-4 pr-16 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D0C18] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPassword ? t.hide : t.show}</span>
                </button>
              </div>
            </div>

            {mode === 'signin' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-violet-600 dark:text-violet-300 hover:underline"
                >
                  {t.forgotPassword}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-violet-700 to-indigo-600 hover:from-violet-600 hover:to-indigo-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60 shadow-lg shadow-violet-900/25"
            >
              <span>{loading ? '...' : mode === 'signin' ? t.signInBtn : t.signUpBtn}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </form>

          {/* Browse without Firebase login */}
          <div className="mt-5 rounded-xl border border-emerald-200 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-500/10 p-3.5 space-y-2.5">
            {onBrowseWithoutLogin && (
              <button
                type="button"
                onClick={onBrowseWithoutLogin}
                className="w-full h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>
                  {language === 'bn'
                    ? 'লগইন ছাড়াই ওয়েবসাইট ব্রাউজ করুন'
                    : 'Browse websites without login'}
                </span>
              </button>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {QUICK_TEST_SITES.map((site) => (
                <button
                  key={site.url}
                  type="button"
                  onClick={() => {
                    if (nativeAndroid && openNativeBrowserUrl(site.url)) {
                      return;
                    }
                    if (onOpenQuickSite) {
                      onOpenQuickSite(site.url, site.label);
                    }
                  }}
                  className="px-2 py-1.5 rounded-lg border border-emerald-300/70 dark:border-emerald-400/25 bg-white/80 dark:bg-[#0D0C18]/80 text-[11px] font-medium text-emerald-800 dark:text-emerald-200 hover:border-emerald-500 transition-colors truncate"
                >
                  {site.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-5 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>R2Y2 Official Portal</span>
            <a
              href={R2Y2_LOGIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-violet-600 dark:text-violet-300 hover:underline"
            >
              <span>{R2Y2_LOGIN_URL}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </section>
      </main>
    </div>
  );
};
