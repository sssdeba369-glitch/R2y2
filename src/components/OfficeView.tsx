import React, { useEffect, useState } from 'react';
import {
  Download,
  FileText,
  Plus,
  Receipt,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Language, LedgerEntry, OfficeDoc } from '../types/workspace';
import { copy } from '../lib/i18n';

interface OfficeViewProps {
  language: Language;
  docs: OfficeDoc[];
  ledger: LedgerEntry[];
  onCreateDoc: (title: string, folder: OfficeDoc['folder'], content?: string) => Promise<string | void>;
  onUpdateDoc: (docId: string, patch: Partial<OfficeDoc>) => Promise<void>;
  onDeleteDoc: (docId: string) => Promise<void>;
  onAddLedger: (entry: Omit<LedgerEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteLedger: (entryId: string) => Promise<void>;
  disabledWrites: boolean;
}

export const OfficeView: React.FC<OfficeViewProps> = ({
  language,
  docs,
  ledger,
  onCreateDoc,
  onUpdateDoc,
  onDeleteDoc,
  onAddLedger,
  onDeleteLedger,
  disabledWrites,
}) => {
  const t = copy[language];
  const [subTab, setSubTab] = useState<'docs' | 'ledger'>('docs');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(docs[0]?.id ?? null);
  const [docTitle, setDocTitle] = useState('');
  const [docFolder, setDocFolder] = useState<OfficeDoc['folder']>('notes');
  const [docContent, setDocContent] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  // Ledger state
  const [entryTitle, setEntryTitle] = useState('');
  const [entryKind, setEntryKind] = useState<'income' | 'expense'>('income');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryCurrency, setEntryCurrency] = useState('USD');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));

  const activeDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0] ?? null;

  useEffect(() => {
    if (activeDoc) {
      setDocTitle(activeDoc.title);
      setDocFolder(activeDoc.folder);
      setDocContent(activeDoc.content);
    }
  }, [activeDoc?.id]);

  const wordCount = docContent.trim() ? docContent.trim().split(/\s+/).length : 0;

  const handleNewDoc = async () => {
    if (disabledWrites) return;
    const id = await onCreateDoc(
      language === 'bn' ? 'নতুন অফিস নোট' : 'Untitled Document',
      'notes',
      '',
    );
    if (id) setSelectedDocId(id);
  };

  const handleSaveDoc = async () => {
    if (!activeDoc || disabledWrites || savingDoc) return;
    setSavingDoc(true);
    setDocError(null);
    try {
      await onUpdateDoc(activeDoc.id, {
        title: docTitle.trim() || 'Untitled Document',
        folder: docFolder,
        content: docContent.slice(0, 20000),
        wordCount,
      });
    } finally {
      setSavingDoc(false);
    }
  };

  const handleDocAssist = async (action: 'polish' | 'summarize' | 'expand' | 'translate') => {
    if (!docContent.trim() || aiBusy) return;
    setAiBusy(action);
    setDocError(null);
    try {
      const resp = await fetch('/api/ai/doc-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: docTitle,
          content: docContent,
          action,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'AI assist failed');
      if (data.result) setDocContent(String(data.result).slice(0, 20000));
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'AI assist failed');
    } finally {
      setAiBusy(null);
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(entryAmount);
    if (!entryTitle.trim() || Number.isNaN(numeric) || numeric < 0 || disabledWrites) return;
    await onAddLedger({
      title: entryTitle.trim(),
      kind: entryKind,
      amount: numeric,
      currency: entryCurrency,
      entryDate,
    });
    setEntryTitle('');
    setEntryAmount('');
  };

  const exportLedgerCsv = () => {
    const header = 'Date,Title,Type,Amount,Currency\n';
    const rows = ledger
      .map(
        (r) =>
          `${r.entryDate},"${r.title.replace(/"/g, '""')}",${r.kind},${r.amount},${r.currency}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `r2y2-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalIncome = ledger
    .filter((l) => l.kind === 'income')
    .reduce((sum, l) => sum + l.amount, 0);
  const totalExpense = ledger
    .filter((l) => l.kind === 'expense')
    .reduce((sum, l) => sum + l.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.officeHeader}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.officeSub}</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('docs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'docs'
                ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'ডকুমেন্ট' : 'Docs & Notes'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ledger')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'ledger'
                ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'হিসাব খাতা' : 'Ledger'}</span>
          </button>
        </div>
      </div>

      {subTab === 'docs' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Document List */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Documents ({docs.length})
              </span>
              <button
                type="button"
                disabled={disabledWrites}
                onClick={handleNewDoc}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </div>
            {docs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Create your first office document to start writing.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {docs.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => setSelectedDocId(d.id)}
                    className={`p-3.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      activeDoc?.id === d.id
                        ? 'bg-violet-50/80 dark:bg-violet-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {d.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span className="capitalize">{d.folder}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{d.wordCount} words</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDoc(d.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Document Editor */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 space-y-4">
            {activeDoc ? (
              <>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={docTitle}
                    maxLength={120}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] font-display text-base font-semibold text-slate-900 dark:text-white"
                  />
                  <select
                    value={docFolder}
                    onChange={(e) => setDocFolder(e.target.value as OfficeDoc['folder'])}
                    className="h-11 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <option value="notes">Notes</option>
                    <option value="proposals">Proposals</option>
                    <option value="scripts">Scripts</option>
                    <option value="reports">Reports</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleSaveDoc}
                    disabled={savingDoc || disabledWrites}
                    className="h-11 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingDoc ? 'Saving...' : 'Save'}</span>
                  </button>
                </div>

                {/* AI Assist toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-y border-slate-100 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-300 mr-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI Assist</span>
                    </span>
                    {(['polish', 'summarize', 'expand', 'translate'] as const).map((act) => (
                      <button
                        key={act}
                        type="button"
                        disabled={Boolean(aiBusy) || !docContent.trim()}
                        onClick={() => handleDocAssist(act)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-violet-500/50 capitalize disabled:opacity-40"
                      >
                        {aiBusy === act ? 'Working...' : act}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {wordCount} words
                  </span>
                </div>

                {docError && (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                    {docError}
                  </div>
                )}

                <textarea
                  rows={14}
                  value={docContent}
                  maxLength={20000}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Write your notes, proposals, or scripts here..."
                  className="w-full p-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                />
              </>
            ) : (
              <div className="py-16 text-center space-y-3">
                <FileText className="w-8 h-8 text-violet-500 mx-auto" />
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Select a document or create a new one.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Ledger Sheet */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Income</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                +{totalIncome.toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Expense</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                -{totalExpense.toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Net Balance</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {(totalIncome - totalExpense).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={exportLedgerCsv}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddEntry}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <input
              type="text"
              value={entryTitle}
              onChange={(e) => setEntryTitle(e.target.value)}
              placeholder="Client invoice, hosting, software..."
              maxLength={100}
              className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
            />
            <select
              value={entryKind}
              onChange={(e) => setEntryKind(e.target.value as 'income' | 'expense')}
              className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs text-slate-900 dark:text-white"
            >
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              value={entryAmount}
              onChange={(e) => setEntryAmount(e.target.value)}
              placeholder="Amount"
              className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
            />
            <select
              value={entryCurrency}
              onChange={(e) => setEntryCurrency(e.target.value)}
              className="sm:col-span-1 h-10 px-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
            >
              <option value="USD">USD</option>
              <option value="BDT">BDT</option>
              <option value="INR">INR</option>
            </select>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="sm:col-span-2 h-10 px-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-xs font-mono text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={disabledWrites || !entryTitle.trim() || !entryAmount}
              className="sm:col-span-1 h-10 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              Add
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Description</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-sm">
                {ledger.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No ledger entries yet. Add your first income or expense above.
                    </td>
                  </tr>
                ) : (
                  ledger.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {row.entryDate}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                        {row.title}
                      </td>
                      <td className="py-2.5 px-4 text-xs capitalize text-slate-600 dark:text-slate-300">
                        {row.kind}
                      </td>
                      <td
                        className={`py-2.5 px-4 font-mono text-right tabular-nums font-medium ${
                          row.kind === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {row.kind === 'income' ? '+' : '-'}
                        {row.amount.toLocaleString()} {row.currency}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteLedger(row.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
