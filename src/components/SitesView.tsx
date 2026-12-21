import React, { useEffect, useState } from 'react';
import {
  Download,
  Eye,
  Globe,
  Monitor,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Language, SiteItem } from '../types/workspace';
import { copy } from '../lib/i18n';
import { sanitizeSlug } from '../lib/firebase';

interface SitesViewProps {
  language: Language;
  sites: SiteItem[];
  onCreateSite: (site: Omit<SiteItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string | void>;
  onUpdateSite: (siteId: string, patch: Partial<SiteItem>) => Promise<void>;
  onDeleteSite: (siteId: string) => Promise<void>;
  onIncrementVisit: (site: SiteItem) => Promise<void>;
  disabledWrites: boolean;
}

export const SitesView: React.FC<SitesViewProps> = ({
  language,
  sites,
  onCreateSite,
  onUpdateSite,
  onDeleteSite,
  onIncrementVisit,
  disabledWrites,
}) => {
  const t = copy[language];
  const [selectedId, setSelectedId] = useState<string | null>(sites[0]?.id ?? null);
  const [ideaPrompt, setIdeaPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);

  const selectedSite = sites.find((s) => s.id === selectedId) ?? sites[0] ?? null;

  const [form, setForm] = useState({
    name: '',
    slug: '',
    tagline: '',
    heroTitle: '',
    heroSubtitle: '',
    ctaText: 'Get Started',
    accentColor: '#7c3aed',
    status: 'draft' as 'draft' | 'published',
  });

  useEffect(() => {
    if (selectedSite) {
      setForm({
        name: selectedSite.name,
        slug: selectedSite.slug,
        tagline: selectedSite.tagline || '',
        heroTitle: selectedSite.heroTitle,
        heroSubtitle: selectedSite.heroSubtitle || '',
        ctaText: selectedSite.ctaText,
        accentColor: selectedSite.accentColor,
        status: selectedSite.status,
      });
    }
  }, [selectedSite?.id]);

  const handleQuickCreate = async () => {
    if (disabledWrites) return;
    setSaving(true);
    try {
      const newId = await onCreateSite({
        name: 'New R2Y2 Site',
        slug: `site-${Date.now().toString(36).slice(-4)}`,
        tagline: 'BUILT WITH R2Y2',
        heroTitle: 'A fast digital home for your next idea.',
        heroSubtitle: 'Launch a clean, responsive page and iterate every day.',
        ctaText: 'Get Started',
        accentColor: '#7c3aed',
        status: 'draft',
        visits: 0,
      });
      if (newId) setSelectedId(newId);
    } finally {
      setSaving(false);
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaPrompt.trim() || aiGenerating || disabledWrites) return;
    setAiGenerating(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/ai/generate-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea: ideaPrompt.trim(), language }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate site');
      }
      const newId = await onCreateSite({
        name: String(data.name || 'AI Starter Site').slice(0, 80),
        slug: sanitizeSlug(String(data.slug || 'ai-site')),
        tagline: String(data.tagline || 'POWERED BY R2Y2').slice(0, 180),
        heroTitle: String(data.heroTitle || 'Welcome to our site').slice(0, 120),
        heroSubtitle: String(data.heroSubtitle || '').slice(0, 300),
        ctaText: String(data.ctaText || 'Get Started').slice(0, 40),
        accentColor: /^#[0-9a-fA-F]{6}$/.test(String(data.accentColor))
          ? String(data.accentColor)
          : '#7c3aed',
        status: 'draft',
        visits: 0,
      });
      if (newId) setSelectedId(newId);
      setIdeaPrompt('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Generation error');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSite || disabledWrites || saving) return;
    setSaving(true);
    try {
      await onUpdateSite(selectedSite.id, {
        name: form.name.trim() || 'Untitled Site',
        slug: sanitizeSlug(form.slug || form.name),
        tagline: form.tagline.trim(),
        heroTitle: form.heroTitle.trim() || 'Welcome',
        heroSubtitle: form.heroSubtitle.trim(),
        ctaText: form.ctaText.trim() || 'Learn more',
        accentColor: /^#[0-9a-fA-F]{6}$/.test(form.accentColor) ? form.accentColor : '#7c3aed',
        status: form.status,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportHtml = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${form.name}</title>
<style>
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#090812; color:#f8fafc; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:32px; }
  .card { max-width:760px; width:100%; border:1px solid rgba(255,255,255,0.12); border-radius:24px; padding:48px; background:linear-gradient(145deg,#130d26,#0b0a14); }
  .tag { font-size:12px; letter-spacing:0.18em; text-transform:uppercase; color:${form.accentColor}; font-weight:700; }
  h1 { font-size:clamp(2rem,4vw,3.2rem); line-height:1.1; margin:14px 0; }
  p { color:#cbd5e1; font-size:1.05rem; line-height:1.6; max-width:58ch; }
  .btn { display:inline-block; margin-top:24px; background:${form.accentColor}; color:#fff; padding:14px 28px; border-radius:12px; text-decoration:none; font-weight:600; }
</style>
</head>
<body>
  <main class="card">
    <div class="tag">${form.tagline}</div>
    <h1>${form.heroTitle}</h1>
    <p>${form.heroSubtitle}</p>
    <a class="btn" href="#contact">${form.ctaText}</a>
  </main>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeSlug(form.slug || form.name)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.sitesHeader}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.sitesSub}</p>
        </div>
        <button
          type="button"
          disabled={disabledWrites || saving}
          onClick={handleQuickCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{language === 'bn' ? 'নতুন সাইট' : 'New blank site'}</span>
        </button>
      </div>

      {/* AI Site Generator Bar */}
      <form
        onSubmit={handleAiGenerate}
        className="rounded-2xl border border-violet-300/60 dark:border-violet-500/25 bg-violet-50/70 dark:bg-[#140E28] p-4 sm:p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
      >
        <div className="flex items-center gap-2.5 text-violet-700 dark:text-violet-300 shrink-0">
          <Sparkles className="w-4 h-4" />
          <span className="text-xs font-semibold whitespace-nowrap">
            {language === 'bn' ? 'AI সাইট বিল্ডার' : 'AI Site Starter'}
          </span>
        </div>
        <input
          type="text"
          value={ideaPrompt}
          onChange={(e) => setIdeaPrompt(e.target.value)}
          placeholder={
            language === 'bn'
              ? 'আপনার ব্যবসার আইডিয়া লিখুন (যেমন: অনলাইন কফি শপ)...'
              : 'Describe your site idea (e.g. boutique architectural studio in Dhaka)...'
          }
          disabled={disabledWrites}
          className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#080710] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
        />
        <button
          type="submit"
          disabled={aiGenerating || !ideaPrompt.trim() || disabledWrites}
          className="h-10 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {aiGenerating ? 'Generating...' : language === 'bn' ? 'AI দিয়ে তৈরি করুন' : 'Generate site'}
        </button>
      </form>

      {aiError && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
          {aiError}
        </div>
      )}

      {sites.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-12 text-center space-y-3">
          <Globe className="w-8 h-8 text-violet-500 mx-auto" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {language === 'bn' ? 'এখনো কোনো সাইট নেই' : 'No sites created yet'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {language === 'bn'
              ? 'উপরে AI সাইট বিল্ডারে আইডিয়া লিখুন অথবা "নতুন সাইট" বাটনে ক্লিক করুন।'
              : 'Describe an idea in the AI Site Starter above or click New blank site to launch your first page.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sites Sidebar + Editor */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] divide-y divide-slate-100 dark:divide-white/5">
              {sites.map((site) => (
                <div
                  key={site.id}
                  className={`p-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    selectedSite?.id === site.id
                      ? 'bg-violet-50/80 dark:bg-violet-950/35'
                      : 'hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                  onClick={() => setSelectedId(site.id)}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {site.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono truncate">/{site.slug}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{site.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{site.visits} visits</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSite(site.id);
                    }}
                    aria-label="Delete site"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {selectedSite && (
              <form
                onSubmit={handleSave}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Site Settings
                  </h3>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as 'draft' | 'published' }))
                    }
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Site Name
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      maxLength={80}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      URL Slug
                    </label>
                    <input
                      type="text"
                      value={form.slug}
                      maxLength={80}
                      onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Eyebrow Tagline
                  </label>
                  <input
                    type="text"
                    value={form.tagline}
                    maxLength={180}
                    onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Hero Headline
                  </label>
                  <input
                    type="text"
                    value={form.heroTitle}
                    maxLength={120}
                    onChange={(e) => setForm((f) => ({ ...f, heroTitle: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Hero Subtitle
                  </label>
                  <textarea
                    rows={3}
                    value={form.heroSubtitle}
                    maxLength={300}
                    onChange={(e) => setForm((f) => ({ ...f, heroSubtitle: e.target.value }))}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      CTA Button
                    </label>
                    <input
                      type="text"
                      value={form.ctaText}
                      maxLength={40}
                      onChange={(e) => setForm((f) => ({ ...f, ctaText: e.target.value }))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.accentColor}
                        onChange={(e) => setForm((f) => ({ ...f, accentColor: e.target.value }))}
                        className="h-10 w-12 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent cursor-pointer"
                      />
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {form.accentColor}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={saving || disabledWrites}
                    className="flex-1 h-10 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save changes'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportHtml}
                    className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export HTML</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Live Preview Pane */}
          {selectedSite && (
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  https://{form.slug || 'site'}.r2y2.site
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={disabledWrites}
                    onClick={() => onIncrementVisit(selectedSite)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 hover:border-violet-500/40"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span className="tabular-nums">{selectedSite.visits}</span>
                  </button>
                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/5">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('desktop')}
                      aria-label="Desktop preview"
                      className={`p-1.5 rounded-md ${
                        previewDevice === 'desktop'
                          ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('mobile')}
                      aria-label="Mobile preview"
                      className={`p-1.5 rounded-md ${
                        previewDevice === 'mobile'
                          ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-slate-100 dark:bg-[#080710] flex justify-center">
                <div
                  className={`transition-all duration-200 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#0B0917] text-white p-8 sm:p-10 ${
                    previewDevice === 'mobile' ? 'w-[340px]' : 'w-full'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-300 pb-6 border-b border-white/10">
                    <span className="font-display font-bold tracking-tight text-white">
                      {form.name || 'Site Name'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {form.status === 'published' ? 'Live' : 'Preview'}
                    </span>
                  </div>

                  <div className="py-8 space-y-4">
                    <p
                      className="text-[11px] font-semibold tracking-[0.16em] uppercase"
                      style={{ color: form.accentColor }}
                    >
                      {form.tagline || 'TAGLINE'}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
                      {form.heroTitle || 'Your Headline Here'}
                    </h2>
                    <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
                      {form.heroSubtitle}
                    </p>
                    <div className="pt-2">
                      <span
                        className="inline-flex items-center px-5 py-2.5 rounded-xl text-xs font-semibold text-white"
                        style={{ backgroundColor: form.accentColor }}
                      >
                        {form.ctaText || 'Get Started'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
