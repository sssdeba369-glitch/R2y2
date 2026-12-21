import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Languages, LogOut, Moon, Sun, User as UserIcon } from 'lucide-react';
import { User } from 'firebase/auth';
import { Language, ThemeMode } from '../types/workspace';
import { copy, R2Y2_LOGIN_URL } from '../lib/i18n';

interface PortalViewProps {
  user: User;
  language: Language;
  theme: ThemeMode;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSaveProfileName: (name: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const PortalView: React.FC<PortalViewProps> = ({
  user,
  language,
  theme,
  onToggleLanguage,
  onToggleTheme,
  onSaveProfileName,
  onSignOut,
}) => {
  const t = copy[language];
  const [name, setName] = useState(user.displayName || user.email?.split('@')[0] || 'R2Y2 Member');
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setSavedOk(false);
    try {
      await onSaveProfileName(name.trim());
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.portalHeader}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.portalSub}</p>
      </div>

      {/* Direct R2Y2 Portal Bridge */}
      <div className="rounded-2xl border border-violet-300/60 dark:border-violet-500/25 bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-[#1A0D35] dark:to-[#110F1D] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Official R2Y2 Login Link
            </h2>
            <p className="text-xs font-mono text-violet-700 dark:text-violet-300">
              {R2Y2_LOGIN_URL}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(R2Y2_LOGIN_URL);
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 1500);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#080710] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'Copied' : 'Copy link'}</span>
            </button>
            <a
              href={R2Y2_LOGIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>Open r2y2.com/login</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Account Settings */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-6 space-y-5">
        <div className="flex items-center gap-4">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Account avatar'}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-white/15"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-violet-600/15 text-violet-600 dark:text-violet-300 flex items-center justify-center">
              <UserIcon className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
              {user.displayName || user.email}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span>{user.emailVerified ? 'Verified' : 'Unverified'}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="h-11 px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : savedOk ? 'Saved' : 'Update Name'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <Languages className="w-3.5 h-3.5 text-violet-500" />
              <span>{t.langLabel}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-violet-600" />
              )}
              <span>{t.toggleTheme}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/10"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
