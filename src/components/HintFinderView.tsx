import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Code2,
  Copy,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Language } from '../types/workspace';
import {
  buildExternalBookmarklet,
  extractQuotedPhrases,
  safeCopyText,
} from '../lib/hintFinder';

interface HintFinderViewProps {
  language: Language;
  onTriggerFind: (phrase: string, label?: string) => void;
}

const DEMO_HINTS = [
  {
    label: 'Hint 1/3',
    text: 'The article title starts with “Gates of Olympus:…”',
    progress: '1/2',
    progressPct: 50,
  },
  {
    label: 'Hint 2/3',
    text: 'Look for the post that begins with "Spribe Games: A Cautious"',
    progress: '1/2',
    progressPct: 68,
  },
  {
    label: 'Hint 3/3',
    text: 'Open the guide titled “Sweet Bonanza: Bonus Round...”',
    progress: '2/2',
    progressPct: 100,
  },
];

const DEMO_ARTICLES = [
  {
    num: '07',
    date: 'Oct 2, 2026',
    title: 'Gates of Olympus: My Mobile Test Report',
    excerpt:
      'A session can feel very different when the screen starts dropping multiplier symbols, the balance moves quickly, and every spin seems to promise a turnaround.',
  },
  {
    num: '08',
    date: 'Oct 2, 2026',
    title: 'Spribe Games: A Cautious First-Deposit Guide',
    excerpt:
      'You have PHP 1,000 ready, your phone is charged, and before you press spin, though, what exactly are Spribe games and how should you pace your session?',
  },
  {
    num: '09',
    date: 'Oct 4, 2026',
    title: 'Sweet Bonanza: Bonus Round Pacing & Notes',
    excerpt:
      'Tracking scatter frequency and tumble chains across mobile sessions shows why setting clear session limits keeps gameplay predictable.',
  },
];

export const HintFinderView: React.FC<HintFinderViewProps> = ({
  language,
  onTriggerFind,
}) => {
  const [hintIdx, setHintIdx] = useState(0);
  const [hintOpen, setHintOpen] = useState(true);
  const [customHintInput, setCustomHintInput] = useState(DEMO_HINTS[0].text);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeHint = DEMO_HINTS[hintIdx];
  const extractedFromCustom = useMemo(
    () => extractQuotedPhrases(customHintInput),
    [customHintInput],
  );
  const bookmarkletCode = useMemo(() => buildExternalBookmarklet(), []);

  const handleRunCustomHint = async (e: React.FormEvent) => {
    e.preventDefault();
    const quotes = extractQuotedPhrases(customHintInput);
    const target = quotes[0] || customHintInput.trim();
    if (!target) return;
    await safeCopyText(target);
    setCopiedQuote(true);
    setTimeout(() => setCopiedQuote(false), 1500);
    onTriggerFind(target, 'Custom Hint');
  };

  const handleNextHint = () => {
    const next = (hintIdx + 1) % DEMO_HINTS.length;
    setHintIdx(next);
    setHintOpen(true);
    setCustomHintInput(DEMO_HINTS[next].text);
    const quotes = extractQuotedPhrases(DEMO_HINTS[next].text);
    if (quotes[0]) {
      onTriggerFind(quotes[0], DEMO_HINTS[next].label);
    }
  };

  const handleScanImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanning(true);
    setScanError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const resp = await fetch('/api/ai/extract-hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type || 'image/jpeg' }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Hint extraction failed');

      const label = String(data.hintLabel || 'Hint');
      const fullHint = String(data.fullHintText || '');
      const quoted = String(data.quotedText || '').trim() || extractQuotedPhrases(fullHint)[0] || '';
      if (fullHint) setCustomHintInput(fullHint);
      if (!quoted) {
        throw new Error(
          language === 'bn'
            ? 'এই ছবিতে কোনো "..." উদ্ধৃত লেখা পাওয়া যায়নি।'
            : 'Could not detect quoted text in this screenshot.',
        );
      }
      await safeCopyText(quoted);
      onTriggerFind(quoted, label);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan error');
    } finally {
      setScanning(false);
    }
  };

  const handleCopyBookmarklet = async () => {
    const ok = await safeCopyText(bookmarkletCode);
    if (ok) {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    }
  };

  return (
    <div className="min-h-[calc(100vh-124px)] bg-slate-50 dark:bg-[#0B0914] px-5 sm:px-8 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div
          data-r2y2-ignore-find="true"
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {language === 'bn'
                ? 'অটো Hint ফাইন্ডার ও হলুদ আন্ডারমার্ক'
                : 'Auto Hint Finder & Yellow Underline'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {language === 'bn'
                ? 'যেকোনো Hint 1/3 বা Hint X/Y বক্সের " " চিহ্নের ভেতরের লেখা স্বয়ংক্রিয়ভাবে কপি করে Find in Page চালিয়ে পেজের লেখার নিচে হলুদ আন্ডারলাইন দিয়ে দেখিয়ে দেয়।'
                : 'Automatically extracts quoted text ("..." or “…”) from any Hint 1/3 or Hint X/Y box, copies it, runs Find in Page, and underlines matches in yellow.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleNextHint}
              className="h-10 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'পরবর্তী Hint টেস্ট' : 'Next Hint'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={scanning}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#151324] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
            >
              {scanning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-yellow-500" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-yellow-500" />
              )}
              <span>{scanning ? 'Scanning...' : language === 'bn' ? 'স্ক্রিনশট স্ক্যান' : 'Scan Screenshot'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleScanImage}
              className="hidden"
            />
          </div>
        </div>

        {/* Manual Paste Hint Extractor Bar */}
        <form
          data-r2y2-ignore-find="true"
          onSubmit={handleRunCustomHint}
          className="rounded-2xl border border-yellow-400/40 bg-white dark:bg-[#141222] p-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-yellow-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={customHintInput}
                onChange={(e) => setCustomHintInput(e.target.value)}
                placeholder='Paste hint text e.g. The article title starts with “Gates of Olympus:…”'
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-400/50"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedQuote ? <Check className="w-4 h-4" /> : <Lightbulb className="w-4 h-4" />}
              <span>
                {copiedQuote
                  ? language === 'bn'
                    ? 'কপি ও হাইলাইট হয়েছে'
                    : 'Copied & Highlighted'
                  : language === 'bn'
                    ? 'অটো কপি ও খুঁজুন'
                    : 'Extract, Copy & Find'}
              </span>
            </button>
          </div>
          {extractedFromCustom.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>{language === 'bn' ? 'শনাক্তকৃত লেখা:' : 'Extracted quote:'}</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-yellow-300 border-b-2 border-yellow-400 px-1">
                {extractedFromCustom[0]}
              </span>
            </div>
          )}
          {scanError && <div className="text-xs text-rose-500 dark:text-rose-300">{scanError}</div>}
        </form>

        {/* Live Article List + Floating Yellow Hint Card */}
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Article cards (scanned by Find in Page & underlined in yellow) */}
          <div className="lg:col-span-8 space-y-4">
            {DEMO_ARTICLES.map((art) => (
              <article
                key={art.num}
                className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#191224] p-5 sm:p-6 flex flex-col sm:flex-row gap-5"
              >
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-violet-900 via-indigo-900 to-slate-900 border border-white/10 flex items-center justify-center shrink-0">
                  <span className="font-mono text-2xl font-bold text-yellow-300 tabular-nums">
                    {art.num}
                  </span>
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono text-amber-500 font-semibold">{art.num}</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{art.date}</span>
                    </span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug">
                    {art.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 leading-relaxed">
                    {art.excerpt}
                  </p>
                  <button
                    type="button"
                    onClick={() => onTriggerFind(art.title.split(':')[0] + ':', 'Article')}
                    className="pt-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-rose-500 dark:text-rose-400 hover:underline"
                  >
                    <span>READ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Floating Yellow Hint Box matching screenshot */}
          <div className="lg:col-span-4 space-y-4">
            {hintOpen && (
              <div className="rounded-3xl border border-emerald-400/30 bg-[#0E131A] text-white p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">Treasure Hunt</span>
                  <div className="flex items-center gap-3 text-xs text-slate-300">
                    <span className="tabular-nums">Stage 1/1</span>
                    <button
                      type="button"
                      onClick={() => setHintOpen(false)}
                      aria-label="Dismiss hint"
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-300">
                  Find the target page from the menu or links.
                </p>

                {/* Yellow rectangular Hint card */}
                <div
                  data-r2y2-hint-box="true"
                  className="rounded-2xl border border-yellow-400/60 bg-gradient-to-b from-[#2A2614] to-[#17191A] p-4 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-yellow-400 text-slate-950 flex items-center justify-center shrink-0">
                      <Lightbulb className="w-5 h-5" />
                    </span>
                    <span className="text-sm font-semibold text-yellow-300 tabular-nums">
                      {activeHint.label}
                    </span>
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed">{activeHint.text}</p>
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      Articles opened: {activeHint.progress}
                    </div>
                    <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-yellow-400 rounded-full transition-all duration-300"
                        style={{ width: `${activeHint.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bookmarklet / External Browser Script Card */}
            <div
              data-r2y2-ignore-find="true"
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141222] p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-yellow-500" />
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {language === 'bn'
                    ? 'বাইরের ব্রাউজারে ব্যবহার করুন'
                    : 'Use on External Websites'}
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {language === 'bn'
                  ? 'Lemur Browser বা Chrome-এ যেকোনো সাইটের বুকমার্ক URL হিসেবে নিচের স্ক্রিপ্টটি সেভ করলে Hint X/Y বক্সের লেখা স্বয়ংক্রিয়ভাবে কপি হয়ে হলুদ আন্ডারলাইন দেখাবে।'
                  : 'Copy this bookmarklet and save it as a bookmark URL in Lemur Browser or Chrome to auto-detect Hint X/Y, copy quotes, and underline matches in yellow on any site.'}
              </p>
              <button
                type="button"
                onClick={handleCopyBookmarklet}
                className="w-full h-10 rounded-xl border border-yellow-400/50 bg-yellow-400/10 hover:bg-yellow-400/20 text-xs font-semibold text-slate-900 dark:text-yellow-300 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {copiedScript ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>
                  {copiedScript
                    ? language === 'bn'
                      ? 'Bookmarklet কপি হয়েছে'
                      : 'Bookmarklet Copied'
                    : language === 'bn'
                      ? 'Auto-Hint স্ক্রিপ্ট কপি করুন'
                      : 'Copy Auto-Hint Bookmarklet'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
