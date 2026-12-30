import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Camera,
  Download,
  FileText,
  Globe,
  KeyRound,
  Languages,
  Loader2,
  Quote,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { fetchActivePageContent } from '../../../utils/chrome';
import {
  canSpeak,
  speakWithOptions,
  stopSpeaking,
  subscribeSpeechState,
  type SpeechSnapshot,
} from '../../../utils/speech';
import {
  LANGUAGE_LABELS,
  type AppSettings,
  type ChatMessage,
  type PageContext,
  type PromptTemplate,
} from '../../../utils/types';
import { CopyButton } from './CopyButton';
import { MarkdownContent } from './MarkdownContent';
import { PromptLibraryDrawer } from './PromptLibraryDrawer';
import { SkeletonCard } from './SkeletonCard';
import { VoiceMicButton } from './VoiceMicButton';

interface ChatTabProps {
  messages: ChatMessage[];
  pageContext: PageContext | null;
  isLoading: boolean;
  hasApiKey: boolean;
  settings: AppSettings;
  customPrompts: PromptTemplate[];
  onAttachContext: (context: PageContext) => void;
  onClearContext: () => void;
  onSendMessage: (prompt: string, contextOverride?: PageContext) => void;
  onRegenerateLast: () => void;
  onStopGeneration: () => void;
  onClearChat: () => void;
  onAddCustomPrompt: (title: string, prompt: string) => void;
  onDeleteCustomPrompt: (id: string) => void;
  onSendToStudio: (text: string) => void;
  onJumpToVision: () => void;
  onJumpToStudio: () => void;
  onGoToSettings: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const QUICK_ACTIONS = [
  {
    label: 'Summarize',
    prompt: 'Summarize this page clearly in a few concise bullet points.',
  },
  {
    label: 'Key Takeaways',
    prompt: 'List the most important key takeaways and core insights from this page.',
  },
  {
    label: 'Explain Simply',
    prompt: 'Explain the main topic of this page simply, as if to a beginner.',
  },
  {
    label: '→ සිංහල',
    prompt: 'Summarize and explain the main points of this page in clear, natural Sinhala (සිංහල).',
  },
  {
    label: 'Action Items',
    prompt: 'Extract concrete action items, deadlines, or next steps from this page.',
  },
  {
    label: 'Quiz Me',
    prompt: 'Create a quick 5-question comprehension quiz based on this page with answers hidden at the bottom.',
  },
] as const;

function estimateReadingMeta(text: string): { words: number; minutes: number } {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const minutes = Math.max(1, Math.round(words / 220));
  return { words, minutes };
}

export const ChatTab: React.FC<ChatTabProps> = ({
  messages,
  pageContext,
  isLoading,
  hasApiKey,
  settings,
  customPrompts,
  onAttachContext,
  onClearContext,
  onSendMessage,
  onRegenerateLast,
  onStopGeneration,
  onClearChat,
  onAddCustomPrompt,
  onDeleteCustomPrompt,
  onSendToStudio,
  onJumpToVision,
  onJumpToStudio,
  onGoToSettings,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isCapturingPage, setIsCapturingPage] = useState(false);
  const [showPrompts, setShowPrompts] = useState(false);
  const [speech, setSpeech] = useState<SpeechSnapshot>({
    status: 'idle',
    activeId: null,
    label: '',
    rate: 1.0,
    voiceLabel: '',
  });
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    return subscribeSpeechState(setSpeech);
  }, []);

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
      const { words } = estimateReadingMeta(page.text);
      onAttachContext({
        title: page.title,
        url: page.url,
        text: page.text,
        wordCount: words,
        capturedAt: Date.now(),
      });
      onNotify('success', `Attached: ${page.title.slice(0, 38)} (~${words} words)`);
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
    setInterimText('');
    onSendMessage(trimmed);
  };

  const handleQuickAction = async (prompt: string) => {
    if (isLoading) return;
    if (!pageContext) {
      setIsCapturingPage(true);
      try {
        const page = await fetchActivePageContent();
        if (page.text) {
          const { words } = estimateReadingMeta(page.text);
          const ctx: PageContext = {
            title: page.title,
            url: page.url,
            text: page.text,
            wordCount: words,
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

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (speech.activeId === msg.id && speech.status !== 'idle') {
      stopSpeaking();
      return;
    }
    void speakWithOptions({
      id: msg.id,
      text: msg.content,
      language: settings.language,
      preferredVoiceName: settings.voiceName,
      rate: settings.speechRate,
      label: 'Chat Reply',
      onFallbackWarning: (warning) => onNotify('info', warning),
    }).then((ok) => {
      if (!ok) {
        onNotify('info', 'Text-to-speech is not available on this device.');
      }
    });
  };

  const handleExportMarkdown = () => {
    if (!messages.length) return;
    const lines = [
      '# SideLens AI Chat Export',
      pageContext ? `> Context: ${pageContext.title} (${pageContext.url})` : '',
      `> Exported: ${new Date().toLocaleString()}`,
      '',
      ...messages.map((m) => {
        const speaker = m.role === 'user' ? '## You' : '## SideLens AI';
        const quote = m.quote ? `\n> ${m.quote.replace(/\n/g, '\n> ')}\n` : '';
        return `${speaker}${quote}\n\n${m.content}\n`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sidelens-chat-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'Chat exported as Markdown.');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const readingMeta = pageContext
    ? {
        words: pageContext.wordCount ?? estimateReadingMeta(pageContext.text).words,
        minutes: estimateReadingMeta(pageContext.text).minutes,
      }
    : null;

  const lastAssistantId = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant')?.id;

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

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleAnalyzePage()}
            disabled={isCapturingPage}
            className="accent-pill-active flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all hover:brightness-110 disabled:opacity-60"
          >
            {isCapturingPage ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin accent-text" />
                <span>Reading page...</span>
              </>
            ) : pageContext ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 accent-text" />
                <span>Refresh Context</span>
              </>
            ) : (
              <>
                <FileText className="h-3.5 w-3.5 accent-text" />
                <span>Analyze Current Page</span>
              </>
            )}
          </button>

          {messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportMarkdown}
                title="Export chat as Markdown"
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onClearChat();
                }}
                title="Clear conversation"
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>

        {pageContext && readingMeta && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] animate-fade-up">
            <div className="flex min-w-0 items-center gap-1.5">
              <Globe className="h-3 w-3 shrink-0 accent-text" />
              <span className="truncate font-medium text-slate-100">
                {pageContext.title}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] font-medium tabular-nums text-slate-300">
                ~{readingMeta.words.toLocaleString()}w • {readingMeta.minutes}m
              </span>
              <button
                type="button"
                onClick={onClearContext}
                title="Remove page context"
                className="rounded p-0.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        <div className="slim-scroll flex gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              disabled={isLoading || isCapturingPage}
              onClick={() => void handleQuickAction(action.prompt)}
              className="glass-chip shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-medium text-slate-200 disabled:opacity-50"
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chat message area */}
      <div className="slim-scroll flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {messages.length === 0 && !isLoading ? (
          <div className="flex h-full min-h-[230px] flex-col items-center justify-center px-1 text-center">
            <div className="glass-card accent-ring mb-3 flex h-14 w-14 items-center justify-center rounded-[20px]">
              <Sparkles className="h-6 w-6 accent-text drop-shadow-[0_0_12px_rgba(var(--accent-a-rgb),0.7)]" />
            </div>
            <h2 className="accent-title-gradient text-[15px] font-bold tracking-tight">
              Your Glass AI Companion
            </h2>
            <p className="mt-1 max-w-[260px] text-[11.5px] leading-relaxed text-slate-300/80">
              Press <kbd className="rounded border border-white/15 bg-white/10 px-1 py-0.5 font-mono text-[10px] text-white">Ctrl+K</kbd> for quick commands, speak with the mic, or tap a starter:
            </p>

            <div className="mt-4 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isCapturingPage || isLoading}
                onClick={() =>
                  void handleQuickAction(
                    'Summarize this page clearly in a few concise bullet points.',
                  )
                }
                className="glass-card glass-card-interactive flex flex-col items-start gap-1 rounded-2xl p-2.5 text-left"
              >
                <FileText className="h-4 w-4 accent-text" />
                <span className="text-[11.5px] font-semibold text-white">
                  Summarize Page
                </span>
                <span className="text-[9.5px] text-slate-300/75">
                  Instant key bullets
                </span>
              </button>

              <button
                type="button"
                disabled={isCapturingPage || isLoading}
                onClick={() =>
                  void handleQuickAction(
                    'Explain the main points of this page clearly in natural Sinhala (සිංහල).',
                  )
                }
                className="glass-card glass-card-interactive flex flex-col items-start gap-1 rounded-2xl p-2.5 text-left"
              >
                <Languages className="h-4 w-4 text-indigo-300" />
                <span className="text-[11.5px] font-semibold text-white">
                  Explain → සිංහල
                </span>
                <span className="text-[9.5px] text-slate-300/75">
                  Read tab in Sinhala
                </span>
              </button>

              <button
                type="button"
                onClick={onJumpToVision}
                className="glass-card glass-card-interactive flex flex-col items-start gap-1 rounded-2xl p-2.5 text-left"
              >
                <Camera className="h-4 w-4 text-emerald-300" />
                <span className="text-[11.5px] font-semibold text-white">
                  Snap & Analyze
                </span>
                <span className="text-[9.5px] text-slate-300/75">
                  Crop or Ctrl+V image
                </span>
              </button>

              <button
                type="button"
                onClick={onJumpToStudio}
                className="glass-card glass-card-interactive flex flex-col items-start gap-1 rounded-2xl p-2.5 text-left"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span className="text-[11.5px] font-semibold text-white">
                  Writing Studio
                </span>
                <span className="text-[9.5px] text-slate-300/75">
                  Translate & Polish
                </span>
              </button>
            </div>

            <div className="glass-chip mt-3.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b7]" />
              <span>Replying in {LANGUAGE_LABELS[settings.language]}</span>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isMsgSpeaking =
              speech.activeId === msg.id && speech.status !== 'idle';

            return msg.role === 'user' ? (
              <div
                key={msg.id}
                className="flex flex-col items-end space-y-1.5 animate-fade-up"
              >
                {msg.quote && (
                  <div className="w-full max-w-[96%] rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-2.5">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
                        <Quote className="h-3 w-3" />
                        <span>Selection</span>
                      </span>
                      {msg.actionLabel && (
                        <span className="rounded-full border border-indigo-400/35 bg-indigo-500/20 px-2 py-0.5 text-[9.5px] font-semibold text-indigo-200">
                          {msg.actionLabel}
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-5 border-l-2 border-indigo-400/60 pl-2 text-[12px] italic leading-relaxed text-slate-200">
                      {msg.quote}
                    </p>
                  </div>
                )}

                {msg.imagePreviewUrl && (
                  <img
                    src={msg.imagePreviewUrl}
                    alt="Attached screenshot"
                    className="max-h-28 max-w-[72%] rounded-xl border border-white/15 object-cover shadow-md"
                  />
                )}

                <div className="accent-pill-active max-w-[90%] rounded-2xl rounded-br-sm border px-3 py-2 text-[12.5px] leading-relaxed shadow-sm">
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
                          msg.isError ? 'text-rose-300' : 'accent-text'
                        }`}
                      />
                      <span
                        className={`text-[10.5px] font-semibold ${
                          msg.isError ? 'text-rose-200' : 'accent-text'
                        }`}
                      >
                        {msg.isError ? 'Notice' : 'SideLens AI'}
                      </span>
                    </div>

                    {!msg.isError && (
                      <div className="flex items-center gap-0.5">
                        <CopyButton text={msg.content} />
                        {canSpeak() && (
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(msg)}
                            title={isMsgSpeaking ? 'Stop reading' : 'Listen aloud'}
                            className={`rounded-md p-1 transition-colors ${
                              isMsgSpeaking
                                ? 'bg-white/15 accent-text'
                                : 'text-slate-400 hover:bg-white/10 hover:text-slate-100'
                            }`}
                          >
                            {isMsgSpeaking ? (
                              <VolumeX className="h-3 w-3" />
                            ) : (
                              <Volume2 className="h-3 w-3" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSendToStudio(msg.content)}
                          title="Send to Writing Studio"
                          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        {msg.id === lastAssistantId && !isLoading && (
                          <button
                            type="button"
                            onClick={onRegenerateLast}
                            title="Regenerate response"
                            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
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
            );
          })
        )}

        {isLoading && <SkeletonCard label="SideLens AI is thinking..." />}
        <div ref={bottomRef} />
      </div>

      {/* Prompt Library Drawer */}
      {showPrompts && (
        <PromptLibraryDrawer
          customPrompts={customPrompts}
          onPickPrompt={(promptText) => {
            setInput(promptText);
            textareaRef.current?.focus();
          }}
          onAddCustomPrompt={onAddCustomPrompt}
          onDeleteCustomPrompt={onDeleteCustomPrompt}
          onClose={() => setShowPrompts(false)}
        />
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="glass-dock shrink-0 p-2.5">
        {interimText && (
          <div className="mb-1.5 truncate rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 text-[11px] italic text-rose-200 animate-fade-up">
            Listening: {interimText}...
          </div>
        )}
        <div className="flex items-end gap-1.5">
          <button
            type="button"
            onClick={() => setShowPrompts((prev) => !prev)}
            title="Prompt Library"
            className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
              showPrompts
                ? 'accent-pill-active'
                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/[0.09] hover:text-white'
            }`}
          >
            <Bookmark className="h-4 w-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              pageContext
                ? 'Ask or speak about this page...'
                : 'Ask or speak anything...'
            }
            className="glass-input slim-scroll max-h-28 flex-1 resize-none rounded-xl px-3 py-2 text-[12.5px] text-slate-100 placeholder:text-slate-500"
          />

          <VoiceMicButton
            language={settings.micLanguage}
            onTranscript={(text) =>
              setInput((prev) => (prev ? `${prev} ${text}` : text))
            }
            onInterim={setInterimText}
            onError={(msg) => onNotify('error', msg)}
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
              className="accent-btn flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
