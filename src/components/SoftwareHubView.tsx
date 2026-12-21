import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Info,
  KeyRound,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Terminal,
  Timer,
  Trash2,
} from 'lucide-react';
import { Language, ShortLink } from '../types/workspace';
import { copy, R2Y2_LOGIN_URL } from '../lib/i18n';
import { generateQrMatrix } from '../lib/qr';
import {
  APP_APK_API_URL,
  APP_APK_DIRECT_URL,
  APP_APK_FILENAME,
  APP_APK_VERSION,
  APP_KIT_ZIP_URL,
  APP_SOURCE_ZIP_FILENAME,
  downloadApkKitZip,
  downloadRealApk,
  triggerTextDownload,
} from '../lib/download';

interface SoftwareHubViewProps {
  language: Language;
  shortLinks: ShortLink[];
  onCreateShortLink: (label: string, targetUrl: string, code: string) => Promise<void>;
  onDeleteShortLink: (id: string) => Promise<void>;
  disabledWrites: boolean;
}

type ToolId = 'android' | 'qr' | 'image' | 'code' | 'vault' | 'calc' | 'stopwatch';

export const SoftwareHubView: React.FC<SoftwareHubViewProps> = ({
  language,
  shortLinks,
  onCreateShortLink,
  onDeleteShortLink,
  disabledWrites,
}) => {
  const t = copy[language];
  const [activeTool, setActiveTool] = useState<ToolId>('android');
  const [apkBusy, setApkBusy] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [apkSizeMb, setApkSizeMb] = useState<string | null>(null);
  const [dlStatus, setDlStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/download/info', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.available && typeof data.sizeBytes === 'number') {
          setApkSizeMb((data.sizeBytes / (1024 * 1024)).toFixed(2));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // 1. QR & Link Studio
  const [qrUrl, setQrUrl] = useState(R2Y2_LOGIN_URL);
  const [linkLabel, setLinkLabel] = useState('R2Y2 Login Portal');
  const [linkCode, setLinkCode] = useState('r2y2-login');
  const qrMatrix = useMemo(() => generateQrMatrix(qrUrl), [qrUrl]);
  const qrSvgRef = useRef<SVGSVGElement | null>(null);

  const handleDownloadQr = () => {
    if (!qrSvgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(qrSvgRef.current);
    triggerTextDownload(`${linkCode || 'r2y2-qr'}.svg`, svgData, 'image/svg+xml;charset=utf-8');
  };

  const handleDownloadQrPng = () => {
    if (!qrSvgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(qrSvgRef.current);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const size = 600;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `${linkCode || 'r2y2-qr'}.png`;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          window.setTimeout(() => {
            a.remove();
            URL.revokeObjectURL(pngUrl);
          }, 5000);
        }, 'image/png');
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.src = svgUrl;
  };

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrUrl.startsWith('http') || !linkLabel.trim() || disabledWrites) return;
    await onCreateShortLink(
      linkLabel.trim(),
      qrUrl.trim(),
      linkCode.replace(/[^a-zA-Z0-9_-]/g, '') || 'link',
    );
  };

  // 2. Image Optimizer
  const [origFile, setOrigFile] = useState<{ name: string; size: number; w: number; h: number } | null>(null);
  const [optResult, setOptResult] = useState<{ url: string; size: number; w: number; h: number } | null>(null);
  const [maxWidth, setMaxWidth] = useState(1280);
  const [quality, setQuality] = useState(82);
  const [imgSource, setImgSource] = useState<HTMLImageElement | null>(null);
  const [imgFormat, setImgFormat] = useState<'image/webp' | 'image/jpeg'>('image/webp');

  const processImage = (img: HTMLImageElement, widthLimit: number, q: number, fmt: 'image/webp' | 'image/jpeg') => {
    const scale = img.width > widthLimit ? widthLimit / img.width : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setOptResult((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return { url: URL.createObjectURL(blob), size: blob.size, w, h };
        });
      },
      fmt,
      q / 100,
    );
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setOrigFile({ name: file.name, size: file.size, w: img.width, h: img.height });
      setImgSource(img);
      processImage(img, maxWidth, quality, imgFormat);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  useEffect(() => {
    if (imgSource) {
      processImage(imgSource, maxWidth, quality, imgFormat);
    }
  }, [maxWidth, quality, imgFormat]);

  // 3. Code & JSON Formatter
  const [codeInput, setCodeInput] = useState('{"brand":"R2Y2","speed":"high","modules":["Sites","Office","AI"]}');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  // 4. Password & Token Vault
  const [pwLength, setPwLength] = useState(20);
  const [pwUpper, setPwUpper] = useState(true);
  const [pwNumbers, setPwNumbers] = useState(true);
  const [pwSymbols, setPwSymbols] = useState(true);
  const [generatedPw, setGeneratedPw] = useState('');

  const generatePassword = () => {
    let chars = 'abcdefghijklmnopqrstuvwxyz';
    if (pwUpper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (pwNumbers) chars += '0123456789';
    if (pwSymbols) chars += '!@#$%^&*()-_=+[]{}';
    const arr = new Uint32Array(pwLength);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < pwLength; i++) {
      out += chars[arr[i] % chars.length];
    }
    setGeneratedPw(out);
  };

  useEffect(() => {
    generatePassword();
  }, [pwLength, pwUpper, pwNumbers, pwSymbols]);

  // 5. Business Margin Calculator
  const [costPrice, setCostPrice] = useState('45');
  const [sellPrice, setSellPrice] = useState('79');
  const [taxRate, setTaxRate] = useState('5');
  const costNum = Number(costPrice) || 0;
  const sellNum = Number(sellPrice) || 0;
  const taxNum = Number(taxRate) || 0;
  const netRevenue = sellNum / (1 + taxNum / 100);
  const profit = netRevenue - costNum;
  const marginPct = netRevenue > 0 ? (profit / netRevenue) * 100 : 0;
  const markupPct = costNum > 0 ? (profit / costNum) * 100 : 0;

  // 6. Precision Stopwatch
  const [swRunning, setSwRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const swStartRef = useRef<number>(0);

  useEffect(() => {
    if (!swRunning) return;
    swStartRef.current = performance.now() - elapsedMs;
    let raf = 0;
    const tick = (now: number) => {
      setElapsedMs(now - swStartRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [swRunning]);

  const formatMs = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    const cs = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
    return `${m}:${s}.${cs}`;
  };

  const fallbackPublicUrl =
    'https://ais-pre-ybpuct245hdeham6tfxn6q-212450502637.asia-east1.run.app';
  const appOrigin =
    typeof window !== 'undefined' &&
    window.location?.origin &&
    !window.location.origin.includes('127.0.0.1') &&
    !window.location.origin.includes('localhost') &&
    window.location.origin.startsWith('http')
      ? window.location.origin
      : fallbackPublicUrl;
  const shareAppUrl = appOrigin;
  const directApkFullUrl = `${shareAppUrl}${APP_APK_DIRECT_URL}`;
  const shareQrMatrix = useMemo(() => generateQrMatrix(shareAppUrl), [shareAppUrl]);

  const downloadTextFile = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    triggerTextDownload(filename, content, mime);
  };

  const githubWorkflowYml = `name: Build Android APK

on:
  workflow_dispatch:
  push:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'

      - name: Grant execute permission for gradlew
        run: chmod +x gradlew

      - name: Build Debug APK
        run: ./gradlew assembleDebug

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: R2Y2-Fast-Portal-APK
          path: app/build/outputs/apk/debug/app-debug.apk
`;

  const cliCommands = `# 1. Unzip R2Y2-Fast-Portal-Android-Source.zip
# 2. Option A — Build in GitHub Actions:
git init && git branch -M main
git add . && git commit -m "Initial R2Y2 Fast Portal Android source"
# Push to GitHub -> Actions -> Build Android APK -> download R2Y2-Fast-Portal-APK

# 3. Option B — Build locally with JDK 17 & Android SDK:
chmod +x gradlew && ./gradlew assembleDebug
# Output: app/build/outputs/apk/debug/app-debug.apk`;

  const tools: { id: ToolId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'android',
      label: language === 'bn' ? 'মোবাইল ও APK' : 'Mobile & APK',
      icon: <Smartphone className="w-4 h-4" />,
    },
    { id: 'qr', label: 'QR & Links', icon: <QrCode className="w-4 h-4" /> },
    { id: 'image', label: 'Image Optimizer', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'code', label: 'JSON & Base64', icon: <Code2 className="w-4 h-4" /> },
    { id: 'vault', label: 'Password Gen', icon: <KeyRound className="w-4 h-4" /> },
    { id: 'calc', label: 'Margin Calc', icon: <Calculator className="w-4 h-4" /> },
    { id: 'stopwatch', label: 'Stopwatch', icon: <Timer className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.softwareHeader}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.softwareSub}</p>
      </div>

      {/* Tool Selector */}
      <div className="flex flex-wrap gap-2">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => setActiveTool(tool.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              activeTool === tool.id
                ? 'bg-violet-600 border-violet-600 text-white'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] text-slate-700 dark:text-slate-300 hover:border-violet-500/40'
            }`}
          >
            {tool.icon}
            <span>{tool.label}</span>
          </button>
        ))}
      </div>

      {/* Tool Panel */}
      {activeTool === 'android' && (
        <div className="space-y-5">
          {/* Real Compiled Android Debug APK Download */}
          <div className="rounded-2xl border border-emerald-500/50 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {language === 'bn'
                      ? `আসল ইনস্টলযোগ্য Android APK (v${APP_APK_VERSION}${apkSizeMb ? ` • ${apkSizeMb} MB` : ''})`
                      : `Real Installable Android APK (v${APP_APK_VERSION}${apkSizeMb ? ` • ${apkSizeMb} MB` : ''})`}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {language === 'bn'
                      ? 'সম্পূর্ণ R2Y2 Browser অ্যাপটি APK-এর ভেতরেই বান্ডেল করা হয়েছে—পাবলিশ করার পর সরাসরি ফোন থেকে ডাউনলোড ও ইনস্টল করুন। (OpenJDK 17 + Android SDK 34, v2/v3 সাইন করা)'
                      : 'Full R2Y2 Browser app is bundled inside the APK — download and install directly from the published link on your phone. (OpenJDK 17 + Android SDK 34, v2/v3 signed)'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={apkBusy}
                  onClick={async () => {
                    setApkBusy(true);
                    setDlStatus(null);
                    const res = await downloadRealApk();
                    setApkBusy(false);
                    if (res.ok) {
                      const mb = res.sizeBytes
                        ? ` (${(res.sizeBytes / (1024 * 1024)).toFixed(2)} MB)`
                        : apkSizeMb
                          ? ` (${apkSizeMb} MB)`
                          : '';
                      setDlStatus({
                        ok: true,
                        text:
                          language === 'bn'
                            ? `${APP_APK_FILENAME}${mb} ডাউনলোড শুরু হয়েছে! Downloads ফোল্ডার থেকে ট্যাপ করে ইনস্টল করুন।`
                            : `${APP_APK_FILENAME}${mb} download started! Open it from Downloads to install.`,
                      });
                    } else {
                      setDlStatus({
                        ok: false,
                        text:
                          res.error ||
                          (language === 'bn'
                            ? 'ডাউনলোড শুরু হয়নি — "APK লিংক" কপি করে Chrome-এ খুলুন।'
                            : 'Download failed — copy the APK link and open it in Chrome.'),
                      });
                    }
                  }}
                  className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-md transition-colors"
                >
                  {apkBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {apkBusy
                      ? language === 'bn'
                        ? 'ডাউনলোড হচ্ছে...'
                        : 'Downloading...'
                      : language === 'bn'
                        ? 'APK ডাউনলোড করুন'
                        : 'Download APK'}
                  </span>
                </button>
                <a
                  href={APP_APK_API_URL}
                  download={APP_APK_FILENAME}
                  className="px-3.5 py-3 rounded-xl border border-emerald-500/40 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'ডাইরেক্ট লিংক' : 'Direct Link'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => copyText(directApkFullUrl, 'apk-direct')}
                  className="px-3.5 py-3 rounded-xl border border-emerald-500/40 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {copiedKey === 'apk-direct' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'APK লিংক' : 'APK Link'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            {dlStatus && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
                  dlStatus.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200'
                }`}
              >
                {dlStatus.text}
              </div>
            )}
          </div>

          {/* Direct 1-Click Clean Kotlin Android Source Project ZIP */}
          <div className="rounded-2xl border border-cyan-500/40 bg-gradient-to-r from-cyan-500/10 via-violet-500/10 to-indigo-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                <Download className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {language === 'bn'
                    ? `সম্পূর্ণ Android Kotlin সোর্স প্রজেক্ট: ${APP_SOURCE_ZIP_FILENAME}`
                    : `Clean Android Kotlin Source: ${APP_SOURCE_ZIP_FILENAME}`}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {language === 'bn'
                    ? 'কোনো Chrome শর্টকাট বা PWA র‍্যাপার নয় — সম্পূর্ণ Kotlin প্রজেক্ট (com.r2y2.fastportal, R2Y2 Fast Portal), MainActivity.kt, AndroidManifest.xml, Gradle Wrapper, GitHub Actions (.github/workflows/build-apk.yml), অফলাইন বান্ডেল ও app-debug.apk একসাথে।'
                    : 'Pure native Kotlin Android project (com.r2y2.fastportal, R2Y2 Fast Portal) with MainActivity.kt, AndroidManifest.xml, Gradle Kotlin DSL + Wrapper, .github/workflows/build-apk.yml, offline assets, and prebuilt app-debug.apk.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={zipBusy}
                onClick={async () => {
                  setZipBusy(true);
                  setDlStatus(null);
                  const res = await downloadApkKitZip();
                  setZipBusy(false);
                  setDlStatus(
                    res.ok
                      ? {
                          ok: true,
                          text:
                            language === 'bn'
                              ? `${APP_SOURCE_ZIP_FILENAME} ডাউনলোড শুরু হয়েছে!`
                              : `${APP_SOURCE_ZIP_FILENAME} download started!`,
                        }
                      : {
                          ok: false,
                          text: res.error || 'ZIP download failed.',
                        },
                  );
                }}
                className="px-5 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shrink-0 shadow-md transition-colors"
              >
                {zipBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {zipBusy
                    ? language === 'bn'
                      ? 'ডাউনলোড হচ্ছে...'
                      : 'Downloading...'
                    : language === 'bn'
                      ? 'Android Source ZIP'
                      : 'Download Source ZIP'}
                </span>
              </button>
              <a
                href={APP_KIT_ZIP_URL}
                download={APP_SOURCE_ZIP_FILENAME}
                className="px-3.5 py-3 rounded-xl border border-cyan-500/40 hover:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'ডাইরেক্ট ZIP' : 'Direct ZIP'}</span>
              </a>
            </div>
          </div>

          {/* Direct App Link & Scannable QR Code for Mobile */}
          <div className="rounded-2xl border border-violet-500/30 bg-white dark:bg-[#110F1D] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-8 space-y-3 min-w-0">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                <Link2 className="w-3.5 h-3.5" />
                <span>
                  {language === 'bn'
                    ? 'অ্যাপ ডাউনলোড ও ইনস্টল লিংক'
                    : 'App Download & Install Link'}
                </span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {language === 'bn'
                  ? 'মোবাইলে এই লিংকটি খুলুন বা QR কোড স্ক্যান করুন'
                  : 'Open this link on your phone or scan the QR code'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {language === 'bn'
                  ? 'এই QR কোড স্ক্যান করে সরাসরি APK পেজে যান অথবা উপরের "Download Source ZIP" দিয়ে সম্পূর্ণ Kotlin Android প্রজেক্ট ডাউনলোড করে GitHub Actions বা Android Studio দিয়ে APK বিল্ড করুন।'
                  : 'Scan this QR code on your phone to open this download page, or grab the clean Kotlin Android source ZIP above to build your own APK via GitHub Actions or Android Studio.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareAppUrl}
                  aria-label="App download page link"
                  className="flex-1 min-w-[220px] h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-[11px] text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => copyText(shareAppUrl, 'app-url')}
                  className="h-10 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey === 'app-url' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'লিংক কপি' : 'Copy Link'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <div className="md:col-span-4 flex flex-col items-center justify-center gap-2">
              <div className="p-3 rounded-2xl bg-white shadow-sm border border-slate-200/80">
                <svg
                  width={136}
                  height={136}
                  viewBox={`0 0 ${shareQrMatrix.length + 4} ${shareQrMatrix.length + 4}`}
                  xmlns="http://www.w3.org/2000/svg"
                  aria-label="Mobile install QR code"
                >
                  <rect width="100%" height="100%" fill="#ffffff" />
                  {shareQrMatrix.map((row, r) =>
                    row.map((dark, c) =>
                      dark ? (
                        <rect
                          key={`${r}-${c}`}
                          x={c + 2}
                          y={r + 2}
                          width={1}
                          height={1}
                          fill="#090812"
                        />
                      ) : null,
                    ),
                  )}
                </svg>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {language === 'bn' ? 'মোবাইল ক্যামেরায় স্ক্যান করুন' : 'Scan with phone camera'}
              </span>
            </div>
          </div>

          {/* Build Verification Note */}
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10 p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                {language === 'bn'
                  ? 'আসল APK সফলভাবে বিল্ড ও সাইন করা হয়েছে'
                  : 'Real APK built & verified'}
              </div>
              <p>
                {language === 'bn'
                  ? 'Eclipse Temurin OpenJDK 17 এবং Android SDK (platforms;android-34, build-tools;34.0.0) দিয়ে আসল com.r2y2.workspace APK তৈরি করে .build-outputs/app-debug.apk এবং ZIP ফাইলের ভেতরে রাখা হয়েছে। নিজে পিসিতে রিবিল্ড করতে চাইলে নিচের অফিশিয়াল লিংকগুলো ব্যবহার করুন।'
                  : 'Compiled with Eclipse Temurin OpenJDK 17 and Android SDK (platforms;android-34, build-tools;34.0.0), signed with apksigner (v2/v3), saved at .build-outputs/app-debug.apk and bundled inside the downloadable ZIP. Official tools for local rebuilds are linked below.'}
              </p>
            </div>
          </div>

          {/* All Official Downloads Grid */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {language === 'bn'
                ? 'APK তৈরি ও ডাউনলোডের সব প্রয়োজনীয় সফটওয়্যার (৮টি লিংক)'
                : 'All Required Software Downloads (8 Official Links)'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
              {
                title: 'Android Studio & Android SDK',
                desc:
                  language === 'bn'
                    ? 'লোকালি Build → Build Bundle(s) / APK(s) → Build APK(s) চালানোর জন্য অফিশিয়াল IDE।'
                    : 'Official IDE to open the Kotlin project and run Build > Build Bundle(s) / APK(s) > Build APK(s).',
                href: 'https://developer.android.com/studio',
              },
              {
                title: 'Eclipse Temurin Java JDK (17 LTS)',
                desc:
                  language === 'bn'
                    ? 'Android Gradle বিল্ডের জন্য ফ্রি ওপেন-সোর্স Java JDK 17।'
                    : 'Free OpenJDK 17 distribution matching GitHub Actions and Android Gradle Plugin 8.5.',
                href: 'https://adoptium.net/temurin/releases/',
              },
              {
                title: 'Android SDK Command-Line Tools',
                desc:
                  language === 'bn'
                    ? 'শুধু sdkmanager ও হালকা SDK টুল চাইলে এটি ডাউনলোড করুন।'
                    : 'Lightweight command-line SDK tools (sdkmanager) without full IDE.',
                href: 'https://developer.android.com/studio#command-line-tools-only',
              },
              {
                title: 'Git (Windows / Mac / Linux)',
                desc:
                  language === 'bn'
                    ? 'GitHub-এ সোর্স কোড পুশ করে অটোমেটিক APK আর্টিফ্যাক্ট তৈরি করার জন্য।'
                    : 'Push the unzipped Kotlin project to GitHub main branch to trigger automatic APK builds.',
                href: 'https://git-scm.com/downloads',
              },
              {
                title: 'GitHub Actions (Automated APK CI)',
                desc:
                  language === 'bn'
                    ? 'পিসিতে SDK ছাড়াই .github/workflows/build-apk.yml দিয়ে ক্লাউডে APK বিল্ড করুন।'
                    : 'Automated cloud build running ./gradlew assembleDebug and uploading R2Y2-Fast-Portal-APK.',
                href: 'https://github.com/features/actions',
              },
              {
                title: 'Gradle Build Tool',
                desc:
                  language === 'bn'
                    ? 'Android Kotlin প্রজেক্ট কম্পাইল ও APK প্যাকেজিং বিল্ড টুল।'
                    : 'Build system configured via gradle-8.7 wrapper inside the exported project.',
                href: 'https://gradle.org/install/',
              },
              {
                title: 'Oracle Java JDK',
                desc:
                  language === 'bn'
                    ? 'অফিশিয়াল Oracle JDK ইনস্টলার (Windows/Mac/Linux)।'
                    : 'Alternative official JDK installer for Windows, macOS, and Linux.',
                href: 'https://www.oracle.com/java/technologies/downloads/',
              },
            ].map((item) => (
                <div
                  key={item.href}
                  className="group rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#080710] p-4 hover:border-violet-500/50 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => copyText(item.href, item.href)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:border-violet-500/40 text-slate-600 dark:text-slate-300 text-[11px] font-medium inline-flex items-center gap-1"
                    >
                      {copiedKey === item.href ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span>{language === 'bn' ? 'কপি' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{language === 'bn' ? 'লিংক' : 'Link'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* GitHub Actions Workflow & Build Commands */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-violet-500" />
                  <span>
                    {language === 'bn'
                      ? 'GitHub Actions ও লোকাল Android Studio বিল্ড'
                      : 'GitHub Actions CI & Local Android Studio Build'}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {language === 'bn'
                    ? 'প্রজেক্ট ZIP-এর ভেতরেই .github/workflows/build-apk.yml আছে। main ব্রাঞ্চে পুশ করলেই R2Y2-Fast-Portal-APK আর্টিফ্যাক্ট তৈরি হবে, অথবা Android Studio-তে Build > Build Bundle(s) / APK(s) > Build APK(s) চালান।'
                    : 'Included inside the ZIP at .github/workflows/build-apk.yml. Push to main for automatic APK artifact builds, or open in Android Studio and select Build > Build Bundle(s) / APK(s) > Build APK(s).'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'build-apk.yml',
                      githubWorkflowYml,
                      'text/yaml;charset=utf-8',
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>build-apk.yml</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText(githubWorkflowYml, 'gh-yml')}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 hover:border-violet-500/50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  {copiedKey === 'gh-yml' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'gh-yml' ? 'Copied' : 'Copy YAML'}</span>
                </button>
              </div>
            </div>

            <div className="relative rounded-xl border border-slate-200 dark:border-white/10 bg-slate-950 text-slate-100 p-4 font-mono text-[11px] leading-relaxed overflow-x-auto">
              <button
                type="button"
                onClick={() => copyText(cliCommands, 'apk-cli')}
                className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-sans font-medium text-white inline-flex items-center gap-1"
              >
                {copiedKey === 'apk-cli' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>{language === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>{language === 'bn' ? 'কপি' : 'Copy'}</span>
                  </>
                )}
              </button>
              <pre className="pr-16">{cliCommands}</pre>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'qr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveLink}
            className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              QR Code & Link Studio
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Target URL
                </label>
                <input
                  type="url"
                  value={qrUrl}
                  onChange={(e) => setQrUrl(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={linkLabel}
                    maxLength={80}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Short Code
                  </label>
                  <input
                    type="text"
                    value={linkCode}
                    maxLength={32}
                    onChange={(e) => setLinkCode(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="submit"
                disabled={disabledWrites || !qrUrl.startsWith('http')}
                className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                Save link to cloud
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download SVG</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
            </div>

            {shortLinks.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-white/10 space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Saved Links ({shortLinks.length})
                </div>
                <div className="divide-y divide-slate-100 dark:divide-white/5">
                  {shortLinks.map((lnk) => (
                    <div
                      key={lnk.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setQrUrl(lnk.targetUrl);
                          setLinkLabel(lnk.label);
                          setLinkCode(lnk.code);
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {lnk.label}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {lnk.targetUrl}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteShortLink(lnk.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 flex flex-col items-center justify-center space-y-4">
            <div className="p-4 rounded-2xl bg-white shadow-sm">
              <svg
                ref={qrSvgRef}
                width={200}
                height={200}
                viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="100%" height="100%" fill="#ffffff" />
                {qrMatrix.map((row, r) =>
                  row.map((dark, c) =>
                    dark ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c + 2}
                        y={r + 2}
                        width={1}
                        height={1}
                        fill="#090812"
                      />
                    ) : null,
                  ),
                )}
              </svg>
            </div>
            <div className="text-center space-y-1 max-w-xs">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                <Link2 className="w-3.5 h-3.5 text-violet-500" />
                <span className="truncate max-w-[240px] font-mono">{qrUrl}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'image' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Instant Image Optimizer & Resizer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Runs 100% locally in your browser at native speed.
              </p>
            </div>
            <label className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer">
              Choose Image
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 tabular-nums">
                Max Width: {maxWidth}px
              </label>
              <input
                type="range"
                min={320}
                max={2560}
                step={80}
                value={maxWidth}
                onChange={(e) => setMaxWidth(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 tabular-nums">
                Quality: {quality}%
              </label>
              <input
                type="range"
                min={20}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Format
              </label>
              <select
                value={imgFormat}
                onChange={(e) => setImgFormat(e.target.value as 'image/webp' | 'image/jpeg')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
              >
                <option value="image/webp">WebP (Smallest)</option>
                <option value="image/jpeg">JPEG (Universal)</option>
              </select>
            </div>
          </div>

          {origFile && optResult && (
            <div className="pt-4 border-t border-slate-100 dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <img
                src={optResult.url}
                alt="Optimized preview"
                className="max-h-64 rounded-xl border border-slate-200 dark:border-white/10 object-contain mx-auto"
              />
              <div className="space-y-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Original: <span className="font-mono tabular-nums text-slate-900 dark:text-white">{(origFile.size / 1024).toFixed(1)} KB</span> ({origFile.w}×{origFile.h})
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Optimized: <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">{(optResult.size / 1024).toFixed(1)} KB</span> ({optResult.w}×{optResult.h})
                </div>
                <a
                  href={optResult.url}
                  download={`optimized-${origFile.name.replace(/\.[^.]+$/, '')}.${imgFormat === 'image/webp' ? 'webp' : 'jpg'}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Optimized</span>
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTool === 'code' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              JSON Formatter & Base64 Studio
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(JSON.stringify(JSON.parse(codeInput), null, 2));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Invalid JSON');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-medium"
              >
                Format JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(JSON.stringify(JSON.parse(codeInput)));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Invalid JSON');
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Minify
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(btoa(unescape(encodeURIComponent(codeInput))));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Encode failed');
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Base64 Encode
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setCodeInput(decodeURIComponent(escape(atob(codeInput.trim()))));
                    setCodeError(null);
                  } catch (err) {
                    setCodeError(err instanceof Error ? err.message : 'Decode failed');
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Base64 Decode
              </button>
              <button
                type="button"
                onClick={() => copyText(codeInput, 'code')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              >
                {copiedKey === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = codeInput.trim();
                  const isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
                  downloadTextFile(
                    isJson ? 'formatted.json' : 'output.txt',
                    codeInput,
                    isJson ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8',
                  );
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          {codeError && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
              {codeError}
            </div>
          )}

          <textarea
            rows={12}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            className="w-full p-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      )}

      {activeTool === 'vault' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5 max-w-2xl">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Cryptographic Password & Token Generator
          </h2>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={generatedPw}
              className="flex-1 h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={generatePassword}
              aria-label="Regenerate"
              className="h-12 px-4 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-violet-500/40"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => copyText(generatedPw, 'pw')}
              className="h-12 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {copiedKey === 'pw' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'pw' ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'r2y2-password.txt',
                  `Generated Password (${pwLength} chars):\n${generatedPw}\n`,
                )
              }
              aria-label="Download password"
              className="h-12 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Download</span>
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 tabular-nums">
                Length: {pwLength} characters
              </label>
              <input
                type="range"
                min={8}
                max={64}
                value={pwLength}
                onChange={(e) => setPwLength(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pwUpper}
                  onChange={(e) => setPwUpper(e.target.checked)}
                  className="accent-violet-600"
                />
                Uppercase (A-Z)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pwNumbers}
                  onChange={(e) => setPwNumbers(e.target.checked)}
                  className="accent-violet-600"
                />
                Numbers (0-9)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pwSymbols}
                  onChange={(e) => setPwSymbols(e.target.checked)}
                  className="accent-violet-600"
                />
                Symbols (!@#$)
              </label>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'calc' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5 max-w-2xl">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Business Profit Margin & Tax Calculator
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Cost Price
              </label>
              <input
                type="number"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Selling Price
              </label>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                VAT / Tax %
              </label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-mono text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-white/10">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Net Profit</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {profit.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Gross Margin</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {marginPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Markup</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {markupPct.toFixed(1)}%
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'margin-report.txt',
                  `R2Y2 Margin Report\nCost Price: ${costNum.toFixed(2)}\nSelling Price: ${sellNum.toFixed(2)}\nVAT/Tax: ${taxNum.toFixed(2)}%\nNet Revenue: ${netRevenue.toFixed(2)}\nNet Profit: ${profit.toFixed(2)}\nGross Margin: ${marginPct.toFixed(2)}%\nMarkup: ${markupPct.toFixed(2)}%\n`,
                )
              }
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Report</span>
            </button>
          </div>
        </div>
      )}

      {activeTool === 'stopwatch' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5 max-w-xl">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Precision Stopwatch & Split Logger
          </h2>
          <div className="py-4 text-center font-mono text-5xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatMs(elapsedMs)}
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setSwRunning((r) => !r)}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
            >
              {swRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => setLaps((l) => [elapsedMs, ...l])}
              disabled={!swRunning && elapsedMs === 0}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
            >
              Lap
            </button>
            <button
              type="button"
              onClick={() => {
                setSwRunning(false);
                setElapsedMs(0);
                setLaps([]);
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Reset
            </button>
            {laps.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const rows = ['Lap,Time', ...laps.map((l, idx) => `${laps.length - idx},${formatMs(l)}`)];
                  downloadTextFile('stopwatch-laps.csv', rows.join('\n'), 'text/csv;charset=utf-8');
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            )}
          </div>
          {laps.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-white/5 pt-2">
              {laps.map((lap, idx) => (
                <li
                  key={idx}
                  className="py-2 flex items-center justify-between font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300"
                >
                  <span>Lap #{laps.length - idx}</span>
                  <span>{formatMs(lap)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
