import React, { useState } from 'react';
import { FilePlus2, Send, Sparkles, Trash2 } from 'lucide-react';
import { AiThread, Language, OfficeDoc } from '../types/workspace';
import { copy } from '../lib/i18n';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

interface AiPartnerViewProps {
  language: Language;
  threads: AiThread[];
  onSaveThread: (
    mode: AiThread['mode'],
    promptPreview: string,
    lastResponse: string,
  ) => Promise<void>;
  onDeleteThread: (id: string) => Promise<void>;
  onSendToDoc: (title: string, folder: OfficeDoc['folder'], content: string) => Promise<void>;
  disabledWrites: boolean;
}

export const AiPartnerView: React.FC<AiPartnerViewProps> = ({
  language,
  threads,
  onSaveThread,
  onDeleteThread,
  onSendToDoc,
  disabledWrites,
}) => {
  const t = copy[language];
  const [mode, setMode] = useState<AiThread['mode']>('partner');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const starterPrompts =
    language === 'bn'
      ? [
          'আমার নতুন অনলাইন ব্যবসার জন্য আজকের ৩টি কাজের পরিকল্পনা তৈরি করে দাও।',
          'একটি হাই-কনভার্টিং ল্যান্ডিং পেজের হিরো হেডলাইন ও বাটন টেক্সট লিখে দাও।',
          'Translate this to crisp business English: আমাদের সার্ভিস ২৪/৭ দ্রুত সাপোর্ট দেয়।',
        ]
      : [
          'Break down 3 concrete steps to grow my website traffic this week.',
          'Write a crisp SaaS hero headline, subtitle, and CTA for a booking app.',
          'Translate to natural Bengali: Launch fast, measure daily, improve one thing.',
        ];

  const handleSend = async (promptOverride?: string) => {
    const prompt = (promptOverride ?? input).trim();
    if (!prompt || streaming) return;

    setErrorMsg(null);
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: prompt }];
    setMessages([...nextHistory, { role: 'model', text: '' }]);
    if (!promptOverride) setInput('');
    setStreaming(true);

    let fullResponse = '';
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory,
          mode,
          language,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Streaming unavailable');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = JSON.parse(line.slice(6));
          if (payload.error) throw new Error(payload.error);
          if (payload.text) {
            fullResponse += payload.text;
            setMessages((prev) => {
              const copyArr = [...prev];
              copyArr[copyArr.length - 1] = { role: 'model', text: fullResponse };
              return copyArr;
            });
          }
        }
      }

      if (fullResponse && !disabledWrites) {
        await onSaveThread(mode, prompt.slice(0, 150), fullResponse.slice(0, 7500));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI connection error';
      setErrorMsg(msg);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.aiHeader}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.aiSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 self-start sm:self-auto">
          {(
            [
              { id: 'partner', label: 'Partner' },
              { id: 'sites', label: 'Site Copy' },
              { id: 'code', label: 'Engineering' },
              { id: 'translate', label: 'EN ↔ BN' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === m.id
                  ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved history sidebar */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Saved Insights ({threads.length})
            </span>
            <button
              type="button"
              onClick={() => setMessages([])}
              className="text-xs font-medium text-violet-600 dark:text-violet-300 hover:underline"
            >
              New chat
            </button>
          </div>
          {threads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Your recent AI Partner sessions will automatically sync here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5 max-h-[460px] overflow-y-auto">
              {threads.map((th) => (
                <div
                  key={th.id}
                  onClick={() =>
                    setMessages([
                      { role: 'user', text: th.promptPreview },
                      { role: 'model', text: th.lastResponse },
                    ])
                  }
                  className="p-3.5 flex items-start justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-white line-clamp-2">
                      {th.promptPreview}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                      {th.mode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteThread(th.id);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chat Stream Pane */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#110F1D] flex flex-col min-h-[520px]">
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[520px]">
            {messages.length === 0 ? (
              <div className="h-full py-10 flex flex-col items-center justify-center text-center space-y-5">
                <div className="w-12 h-12 rounded-2xl bg-violet-600/15 text-violet-600 dark:text-violet-300 flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {language === 'bn' ? 'আমি কীভাবে সাহায্য করতে পারি?' : 'What are we building today?'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'bn'
                      ? 'নিচের একটি দ্রুত প্রম্পট বেছে নিন অথবা নিজে লিখুন।'
                      : 'Choose a quick prompt below or ask anything about your sites, office, or code.'}
                  </p>
                </div>
                <div className="w-full max-w-lg space-y-2">
                  {starterPrompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSend(p)}
                      className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 dark:border-white/10 hover:border-violet-500/40 text-xs text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-violet-600 text-white'
                        : 'border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#080710] text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {m.text || (streaming ? '...' : '')}
                  </div>
                  {m.role === 'model' && m.text && !disabledWrites && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendToDoc(
                          `AI Note · ${new Date().toLocaleDateString()}`,
                          'notes',
                          m.text,
                        )
                      }
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-violet-600 dark:text-violet-300 hover:underline"
                    >
                      <FilePlus2 className="w-3 h-3" />
                      <span>Save to Office Docs</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {errorMsg && (
            <div className="mx-5 mb-3 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-4 border-t border-slate-100 dark:border-white/10 flex gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'bn'
                  ? 'আপনার প্রশ্ন বা কাজের নির্দেশনা লিখুন...'
                  : 'Ask your AI partner...'
              }
              className="flex-1 h-11 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#080710] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="h-11 px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{streaming ? 'Streaming...' : 'Send'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
