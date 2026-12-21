import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { Language } from '../types/workspace';
import { extractQuotedPhrases, safeCopyText } from '../lib/hintFinder';

interface FindInPageBarProps {
  open: boolean;
  query: string;
  matchCount: number;
  activeIndex: number;
  autoWatch: boolean;
  lastDetectedLabel: string | null;
  copiedToast: boolean;
  language: Language;
  onQueryChange: (val: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onAutoDetectHint: () => void;
  onToggleAutoWatch: () => void;
  onScreenshotExtracted: (label: string, quotedText: string, fullHint: string) => void;
  onClose: () => void;
}

export const FindInPageBar: React.FC<FindInPageBarProps> = ({
  open,
  query,
  matchCount,
  activeIndex,
  autoWatch,
  lastDetectedLabel,
  copiedToast,
  language,
  onQueryChange,
  onNext,
  onPrev,
  onAutoDetectHint,
  onToggleAutoWatch,
  onScreenshotExtracted,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualCopied, setManualCopied] = useState(false);

  if (!open) return null;

  const handlePasteOrChange = (raw: string) => {
    // If user pastes a sentence containing quotes like `The article title starts with “Gates of Olympus:…”`
    // automatically extract the text between the quotes!
    const quotes = extractQuotedPhrases(raw);
    if (quotes.length > 0 && raw.length > quotes[0].length + 2) {
      onQueryChange(quotes[0]);
      safeCopyText(quotes[0]);
      return;
    }
    onQueryChange(raw);
  };

  const handleCopy = async () => {
    if (!query.trim()) return;
    const ok = await safeCopyText(query.trim());
    if (ok) {
      setManualCopied(true);
      setTimeout(() => setManualCopied(false), 1400);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanning(true);
    setScanError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read image'));
        reader.readAsDataURL(file);
      });

      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const resp = await fetch('/api/ai/extract-hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type || 'image/jpeg' }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to read hint image');

      const extracted = String(data.quotedText || '').trim();
      const label = String(data.hintLabel || 'Hint').trim();
      const fullHint = String(data.fullHintText || '').trim();
      if (!extracted) {
        const fallback = extractQuotedPhrases(fullHint);
        if (fallback.length > 0) {
          onScreenshotExtracted(label, fallback[0], fullHint);
          return;
        }
        throw new Error(
          language === 'bn'
            ? 'ছবির Hint বক্সে কোনো "..." লেখা পাওয়া যায়নি।'
            : 'No quoted text found inside the Hint box in this screenshot.',
        );
      }
      onScreenshotExtracted(label, extracted, fullHint);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div
      data-r2y2-ignore-find="true"
      className="border-b border-yellow-400/50 bg-[#141222] dark:bg-[#110F1D] text-slate-100 px-3 sm:px-4 py-2 shadow-lg"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-2">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px] max-w-md flex items-center">
          <Search className="w-3.5 h-3.5 text-yellow-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => handlePasteOrChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (e.shiftKey) onPrev();
                else onNext();
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder={
              language === 'bn'
                ? 'Hint পেস্ট করুন বা শব্দ লিখুন (হলুদ আন্ডারলাইন)...'
                : 'Find in page or paste Hint text ("...")...'
            }
            className="w-full h-8 pl-8 pr-16 rounded-lg border border-yellow-400/40 bg-[#080710] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-yellow-400/50"
          />
          <span className="absolute right-2.5 font-mono text-[11px] tabular-nums text-yellow-300">
            {query.trim() ? `${matchCount > 0 ? activeIndex + 1 : 0}/${matchCount}` : ''}
          </span>
        </div>

        {/* Prev / Next */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={matchCount === 0}
            aria-label="Previous match"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-200 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={matchCount === 0}
            aria-label="Next match"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-200 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        {/* Copy Extracted Phrase */}
        <button
          type="button"
          onClick={handleCopy}
          disabled={!query.trim()}
          title="Copy matched text"
          className="h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
        >
          {manualCopied || copiedToast ? (
            <Check className="w-3.5 h-3.5 text-yellow-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-slate-300" />
          )}
          <span>{manualCopied || copiedToast ? (language === 'bn' ? 'কপি হয়েছে' : 'Copied') : (language === 'bn' ? 'কপি' : 'Copy')}</span>
        </button>

        {/* Auto Detect Hint from Page */}
        <button
          type="button"
          onClick={onAutoDetectHint}
          className="h-8 px-2.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>{language === 'bn' ? 'Auto Hint খুঁজুন' : 'Auto Hint'}</span>
        </button>

        {/* Auto Watch Toggle */}
        <button
          type="button"
          onClick={onToggleAutoWatch}
          className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
            autoWatch
              ? 'border-yellow-400 text-yellow-300 bg-yellow-400/10'
              : 'border-white/15 text-slate-300 hover:bg-white/10'
          }`}
        >
          {autoWatch
            ? language === 'bn'
              ? 'Auto Watch: চালু'
              : 'Auto Watch: On'
            : language === 'bn'
              ? 'Auto Watch: বন্ধ'
              : 'Auto Watch: Off'}
        </button>

        {/* Screenshot Hint Scanner */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={scanning}
          className="h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
        >
          {scanning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-yellow-400" />
          ) : (
            <ImageIcon className="w-3.5 h-3.5 text-yellow-300" />
          )}
          <span>{scanning ? (language === 'bn' ? 'স্ক্যান হচ্ছে...' : 'Scanning...') : (language === 'bn' ? 'ছবি থেকে Hint' : 'Scan Image')}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {lastDetectedLabel && (
          <span className="text-[11px] text-yellow-300/90 font-medium whitespace-nowrap">
            {lastDetectedLabel}
          </span>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close find bar"
          className="ml-auto w-7 h-7 rounded-md flex items-center justify-center text-slate-300 hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {scanError && (
        <div className="max-w-7xl mx-auto mt-1.5 text-[11px] text-rose-300">
          {scanError}
        </div>
      )}
    </div>
  );
};
