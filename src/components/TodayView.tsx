import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  Language,
  LedgerEntry,
  OfficeDoc,
  SiteItem,
  TaskItem,
  WorkspaceTab,
} from '../types/workspace';
import { copy, R2Y2_LOGIN_URL } from '../lib/i18n';

interface TodayViewProps {
  language: Language;
  tasks: TaskItem[];
  sites: SiteItem[];
  docs: OfficeDoc[];
  ledger: LedgerEntry[];
  onAddTask: (title: string, category: TaskItem['category'], priority: TaskItem['priority']) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onNavigate: (tab: WorkspaceTab) => void;
  disabledWrites: boolean;
}

export const TodayView: React.FC<TodayViewProps> = ({
  language,
  tasks,
  sites,
  docs,
  ledger,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onNavigate,
  disabledWrites,
}) => {
  const t = copy[language];
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskItem['category']>('general');
  const [priority, setPriority] = useState<TaskItem['priority']>('medium');
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const [saving, setSaving] = useState(false);

  // Focus sprint timer
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!timerRunning) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          try {
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, ctx.currentTime);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.45);
          } catch {
            // Audio optional
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [timerRunning]);

  const handleSelectPreset = (mins: number) => {
    setTimerRunning(false);
    setPresetMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving || disabledWrites) return;
    setSaving(true);
    try {
      await onAddTask(title.trim(), category, priority);
      setTitle('');
    } finally {
      setSaving(false);
    }
  };

  const filteredTasks = tasks.filter((item) => {
    if (filter === 'open') return !item.completed;
    if (filter === 'done') return item.completed;
    return true;
  });

  const completedCount = tasks.filter((x) => x.completed).length;
  const publishedSites = sites.filter((s) => s.status === 'published').length;
  const netBalance = ledger.reduce(
    (sum, item) => sum + (item.kind === 'income' ? item.amount : -item.amount),
    0,
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.todayHeader}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.todaySub}</p>
        </div>
        <a
          href={R2Y2_LOGIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-violet-500/40 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>r2y2.com/login</span>
          <ExternalLink className="w-3.5 h-3.5 text-violet-500" />
        </a>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('sites')}
          className="text-left rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 hover:border-violet-500/40 transition-colors"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'bn' ? 'সক্রিয় সাইট' : 'Active Sites'}
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {sites.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {publishedSites} {language === 'bn' ? 'পাবলিশড' : 'published'}
          </div>
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'bn' ? 'আজকের ধাপ' : 'Today Steps'}
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {completedCount}/{tasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {language === 'bn' ? 'সম্পন্ন হয়েছে' : 'completed'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('office')}
          className="text-left rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 hover:border-violet-500/40 transition-colors"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'bn' ? 'অফিস ডকুমেন্ট' : 'Office Docs'}
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {docs.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {netBalance >= 0 ? '+' : ''}
            {netBalance.toLocaleString()} {language === 'bn' ? 'নেট ব্যালেন্স' : 'net ledger'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ai')}
          className="text-left rounded-2xl border border-violet-300/60 dark:border-violet-500/30 bg-violet-50/70 dark:bg-violet-950/30 p-5 hover:border-violet-500 transition-colors"
        >
          <div className="text-xs text-violet-700 dark:text-violet-300 font-medium">
            {language === 'bn' ? 'AI পার্টনার' : 'AI Partner'}
          </div>
          <div className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            <span>{language === 'bn' ? 'চ্যাট খুলুন' : 'Open Studio'}</span>
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {language === 'bn' ? 'হাই-স্পিড স্ট্রিমিং' : 'Streaming assistant'}
          </div>
        </button>
      </div>

      {/* Main Split: Daily Steps + Focus Timer & Quick Software */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily Steps List */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {language === 'bn' ? 'দৈনিক কাজের তালিকা' : 'Daily Steps'}
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/5">
              {(['all', 'open', 'done'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors capitalize ${
                    filter === tab
                      ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.addTaskPlaceholder}
              maxLength={160}
              disabled={disabledWrites}
              className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50 disabled:opacity-50"
            />
            <div className="flex items-center gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskItem['category'])}
                className="h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="general">General</option>
                <option value="site">Site</option>
                <option value="office">Office</option>
                <option value="ai">AI</option>
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskItem['priority'])}
                className="h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <button
                type="submit"
                disabled={saving || disabledWrites || !title.trim()}
                className="h-11 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addTaskBtn}</span>
              </button>
            </div>
          </form>

          {filteredTasks.length === 0 ? (
            <div className="py-10 text-center space-y-2 border-t border-slate-100 dark:border-white/5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {language === 'bn' ? 'এখনো কোনো ধাপ যোগ করা হয়নি' : 'No steps match this filter yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'bn'
                  ? 'উপরে আজকের একটি ছোট কাজ লিখে শুরু করুন।'
                  : 'Add one small action above to build momentum for today.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
              {filteredTasks.map((task) => (
                <li
                  key={task.id}
                  className="py-3 flex items-center justify-between gap-3 group"
                >
                  <button
                    type="button"
                    disabled={disabledWrites}
                    onClick={() => onToggleTask(task)}
                    className="flex items-start gap-3 text-left flex-1 min-w-0"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        task.completed
                          ? 'bg-violet-600 border-violet-600 text-white'
                          : 'border-slate-300 dark:border-white/25 hover:border-violet-500'
                      }`}
                    >
                      {task.completed && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium truncate ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="capitalize">{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{task.priority}</span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{task.dueDate}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label="Delete step"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right Column: Focus Sprint Timer + Software Shortcuts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-violet-500" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {language === 'bn' ? 'ফোকাস স্প্রিন্ট টাইমার' : 'Focus Sprint'}
                </h2>
              </div>
              <div className="flex items-center gap-1">
                {[15, 25, 50].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectPreset(m)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors ${
                      presetMinutes === m
                        ? 'bg-violet-600 text-white'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="py-4 text-center">
              <div className="font-mono text-5xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {mins}:{secs}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{timerRunning ? 'Pause' : 'Start Focus'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(presetMinutes * 60);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {language === 'bn' ? 'সফটওয়্যার শর্টকাট' : 'Quick Launch Software'}
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('sites')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-white/10 hover:border-violet-500/40 text-left transition-colors"
              >
                <Globe className="w-4 h-4 text-violet-500 shrink-0" />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {t.navSites}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('office')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-white/10 hover:border-violet-500/40 text-left transition-colors"
              >
                <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {t.navOffice}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-white/10 hover:border-violet-500/40 text-left transition-colors"
              >
                <Sparkles className="w-4 h-4 text-fuchsia-500 shrink-0" />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {t.navAi}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('software')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-white/10 hover:border-violet-500/40 text-left transition-colors"
              >
                <Wrench className="w-4 h-4 text-cyan-500 shrink-0" />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {t.navSoftware}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
