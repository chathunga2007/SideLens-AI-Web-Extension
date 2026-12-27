import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Globe,
  KeyRound,
  Loader2,
  Quote,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { fetchActivePageContent } from '../../../utils/chrome';
import {
  LANGUAGE_LABELS,
  type ChatMessage,
  type LanguageOption,
  type PageContext,
} from '../../../utils/types';
import { CopyButton } from './CopyButton';
import { MarkdownContent } from './MarkdownContent';
import { SkeletonCard } from './SkeletonCard';

interface ChatTabProps {
  messages: ChatMessage[];
  pageContext: PageContext | null;
  isLoading: boolean;
  hasApiKey: boolean;
  language: LanguageOption;
  onAttachContext: (context: PageContext) => void;
  onClearContext: () => void;
  onSendMessage: (prompt: string, contextOverride?: PageContext) => void;
  onStopGeneration: () => void;
  onClearChat: () => void;
  onGoToSettings: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const QUICK_ACTIONS = [
  {
    label: 'Summarize Page',
    prompt: 'Summarize this page clearly in a few concise bullet points.',
  },
  {
    label: 'Key Takeaways',
    prompt: 'List the most important key takeaways and action items from this page.',
  },
  {
    label: 'Explain Simply',
    prompt: 'Explain the main topic of this page simply, as if to a beginner.',
  },
] as const;

export const ChatTab: React.FC<ChatTabProps> = ({
  messages,
  pageContext,
  isLoading,
  hasApiKey,
  language,
  onAttachContext,
  onClearContext,
  onSendMessage,
  onStopGeneration,
  onClearChat,
  onGoToSettings,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [isCapturingPage, setIsCapturingPage] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isLoading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [input]);

  const handleAnalyzePage = async () => {
    setIsCapturingPage(true);
    try {
      const page = await fetchActivePageContent();
      if (!page.text) {
        onNotify('info', 'No readable text found on this page.');
        return;
      }
      onAttachContext({
        title: page.title,
        url: page.url,
        text: page.text,
        capturedAt: Date.now(),
      });
      onNotify('success', `Attached: ${page.title.slice(0, 42)}`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Unable to read this page.',
      );
    } finally {
      setIsCapturingPage(false);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleQuickAction = async (prompt: string) => {
    if (isLoading) return;
    if (!pageContext) {
      setIsCapturingPage(true);
      try {
        const page = await fetchActivePageContent();
        if (page.text) {
          const ctx: PageContext = {
            title: page.title,
            url: page.url,
            text: page.text,
            capturedAt: Date.now(),
          };
          onAttachContext(ctx);
          onSendMessage(prompt, ctx);
          return;
        }
        onNotify('info', 'No readable text found on this page.');
      } catch (err) {
        onNotify(
          'error',
          err instanceof Error ? err.message : 'Unable to read this page.',
        );
      } finally {
        setIsCapturingPage(false);
      }
      return;
    }
    onSendMessage(prompt);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Top context bar */}
      <div className="shrink-0 space-y-2 border-b border-white/[0.06] px-3 py-2.5">
        {!hasApiKey && (
          <button
            type="button"
            onClick={onGoToSettings}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-left text-[11.5px] text-amber-200 transition-colors hover:bg-amber-500/15"
          >
            <span className="flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>Add your Gemini API key in Settings to start.</span>
            </span>
            <span className="shrink-0 font-semibold text-amber-300 underline">
              Setup
            </span>
          </button>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleAnalyzePage()}
            disabled={isCapturingPage}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-gradient-to-r from-cyan-500/15 to-indigo-500/15 px-3 py-2 text-xs font-semibold text-cyan-100 transition-all hover:border-cyan-300/50 hover:from-cyan-500/25 hover:to-indigo-500/25 disabled:opacity-60"
          >
            {isCapturingPage ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                <span>Reading page...</span>
              </>
            ) : pageContext ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 text-cyan-300" />
                <span>Refresh Page Context</span>
              </>
            ) : (
              <>
                <FileText className="h-3.5 w-3.5 text-cyan-300" />
                <span>Analyze Current Page</span>
              </>
            )}
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              title="Clear conversation"
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {pageContext && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] animate-fade-up">
            <div className="flex min-w-0 items-center gap-1.5">
              <Globe className="h-3 w-3 shrink-0 text-cyan-300" />
              <span className="truncate font-medium text-cyan-100">
                Context attached: {pageContext.title}
              </span>
            </div>
            <button
              type="button"
              onClick={onClearContext}
              title="Remove page context"
              className="shrink-0 rounded p-0.5 text-cyan-200/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Quick action chips */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              disabled={isLoading || isCapturingPage}
              onClick={() => void handleQuickAction(action.prompt)}
              className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-all hover:border-cyan-400/40 hover:bg-cyan-500/10 hover:text-cyan-200 disabled:opacity-50"
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chat message area */}
      <div className="slim-scroll flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {messages.length === 0 && !isLoading ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-3 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/15 to-indigo-500/20 shadow-[0_0_24px_rgba(34,211,238,0.12)]">
              <Sparkles className="h-5 w-5 text-cyan-300" />
            </div>
            <h2 className="text-sm font-semibold text-slate-100">
              Ask Anything on This Page
            </h2>
            <p className="mt-1.5 max-w-[260px] text-[12px] leading-relaxed text-slate-400">
              Click <span className="text-cyan-300">Analyze Current Page</span> to
              chat with the active tab, or highlight text on any site, right-click,
              and pick <span className="text-indigo-300">Explain with SideLens AI</span>.
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              <span>Replies in {LANGUAGE_LABELS[language]}</span>
            </div>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === 'user' ? (
              <div
                key={msg.id}
                className="flex flex-col items-end space-y-1.5 animate-fade-up"
              >
                {msg.quote && (
                  <div className="w-full max-w-[95%] rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-2.5">
                    <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-indigo-300">
                      <Quote className="h-3 w-3" />
                      <span>Selected Text</span>
                    </div>
                    <p className="line-clamp-5 border-l-2 border-indigo-400/60 pl-2 text-[12px] italic leading-relaxed text-slate-200">
                      {msg.quote}
                    </p>
                  </div>
                )}
                <div className="max-w-[90%] rounded-2xl rounded-br-sm border border-cyan-400/25 bg-gradient-to-br from-cyan-500/20 to-indigo-500/25 px-3 py-2 text-[12.5px] leading-relaxed text-slate-100 shadow-sm">
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex flex-col items-start animate-fade-up">
                <div
                  className={`w-full rounded-2xl rounded-bl-sm p-3 ${
                    msg.isError
                      ? 'border border-rose-400/35 bg-rose-500/10 text-rose-100'
                      : 'glass-card text-slate-100'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles
                        className={`h-3 w-3 ${
                          msg.isError ? 'text-rose-300' : 'text-cyan-300'
                        }`}
                      />
                      <span
                        className={`text-[10.5px] font-semibold ${
                          msg.isError ? 'text-rose-200' : 'text-cyan-200/90'
                        }`}
                      >
                        {msg.isError ? 'Notice' : 'SideLens AI'}
                      </span>
                    </div>
                    {!msg.isError && <CopyButton text={msg.content} />}
                  </div>
                  {msg.isError ? (
                    <p className="text-[12px] leading-relaxed text-rose-100/95">
                      {msg.content}
                    </p>
                  ) : (
                    <MarkdownContent content={msg.content} />
                  )}
                </div>
              </div>
            ),
          )
        )}

        {isLoading && <SkeletonCard label="SideLens AI is thinking..." />}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t border-white/[0.06] bg-[#0B0F19]/85 p-2.5 backdrop-blur-md"
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              pageContext
                ? 'Ask a question about this page...'
                : 'Ask SideLens AI anything...'
            }
            className="glass-input slim-scroll max-h-28 flex-1 resize-none rounded-xl px-3 py-2 text-[12.5px] text-slate-100 placeholder:text-slate-500"
          />
          {isLoading ? (
            <button
              type="button"
              onClick={onStopGeneration}
              title="Stop generating"
              className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/20 text-rose-200 transition-colors hover:bg-rose-500/30"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              title="Send message"
              className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.28)] transition-all hover:brightness-110 disabled:opacity-35 disabled:shadow-none"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
