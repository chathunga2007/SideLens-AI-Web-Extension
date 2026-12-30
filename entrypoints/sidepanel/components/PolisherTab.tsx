import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  History,
  KeyRound,
  Languages,
  Loader2,
  MessageSquare,
  Reply,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  GeminiError,
  generateSmartReply,
  polishToEnglish,
  translateText,
} from '../../../utils/gemini';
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
  type LanguageOption,
  type PolishTone,
  type ReplyIntent,
  type StudioHistoryItem,
  type StudioMode,
  type TranslationStyle,
} from '../../../utils/types';
import { CopyButton } from './CopyButton';
import { SkeletonCard } from './SkeletonCard';
import { VoiceMicButton } from './VoiceMicButton';

interface PolisherTabProps {
  hasApiKey: boolean;
  settings: AppSettings;
  prefillText: string | null;
  history: StudioHistoryItem[];
  onConsumePrefill: () => void;
  onAddHistory: (item: StudioHistoryItem) => void;
  onClearHistory: () => void;
  onSendToChat: (text: string) => void;
  onGoToSettings: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const STUDIO_MODES: ReadonlyArray<{
  id: StudioMode;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'translate', label: 'Translate', Icon: Languages },
  { id: 'polish', label: 'Polish EN', Icon: Wand2 },
  { id: 'reply', label: 'Reply', Icon: Reply },
];

const POLISH_TONES: ReadonlyArray<{ id: PolishTone; desc: string }> = [
  { id: 'Professional', desc: 'Workplace-ready' },
  { id: 'Friendly/Casual', desc: 'Warm & relaxed' },
  { id: 'Formal Email', desc: 'Polite & formal' },
  { id: 'Short & Punchy', desc: 'Direct for chats' },
  { id: 'Confident', desc: 'Clear & assertive' },
  { id: 'Grammar Fix Only', desc: 'Keep your voice' },
];

const TRANSLATION_STYLES: TranslationStyle[] = ['Natural', 'Formal', 'Casual'];

const REPLY_INTENTS: ReplyIntent[] = [
  'Accept / Agree',
  'Polite Decline',
  'Ask for Details',
  'Quick Acknowledge',
  'Follow Up',
  'Custom',
];

const QUICK_PAIRS: ReadonlyArray<{
  label: string;
  from: LanguageOption | 'Auto';
  to: LanguageOption;
}> = [
  { label: 'EN → සිංහල', from: 'English', to: 'Sinhala' },
  { label: 'EN → Singlish', from: 'English', to: 'Singlish' },
  { label: 'සිංහල → EN', from: 'Sinhala', to: 'English' },
  { label: 'Singlish → EN', from: 'Singlish', to: 'English' },
];

const POLISH_EXAMPLES = [
  {
    label: 'Casual Singlish',
    text: 'machan mata heta enna wenne na podi wadak watuna, monday set wemu neda?',
  },
  {
    label: 'Work Update',
    text: 'boss mama e report eka poddak check karala ada hawasata ewannam, thawa podi issue ekak thiyenawa fix karanna',
  },
  {
    label: 'Sinhala Unicode',
    text: 'කරුණාකර හෙට රැස්වීම පැයකින් කල් දාන්න පුළුවන්ද කියලා බලන්න.',
  },
] as const;

const TRANSLATE_EXAMPLES: ReadonlyArray<{
  label: string;
  text: string;
  from: LanguageOption | 'Auto';
  to: LanguageOption;
}> = [
  {
    label: 'EN → සිංහල',
    text: 'Please let me know if you are available for a quick sync tomorrow afternoon.',
    from: 'English',
    to: 'Sinhala',
  },
  {
    label: 'EN → Singlish',
    text: "Don't worry about the delay, we can review the final draft together on Monday.",
    from: 'English',
    to: 'Singlish',
  },
  {
    label: 'සිංහල → EN',
    text: 'මේ ව්‍යාපෘතියේ මූලික වැඩ කටයුතු අද සවස වන විට අවසන් කළ හැක.',
    from: 'Sinhala',
    to: 'English',
  },
];

const ALL_LANGS: LanguageOption[] = ['English', 'Sinhala', 'Singlish'];

const STUDIO_SPEECH_ID = 'studio-result-voice';

export const PolisherTab: React.FC<PolisherTabProps> = ({
  hasApiKey,
  settings,
  prefillText,
  history,
  onConsumePrefill,
  onAddHistory,
  onClearHistory,
  onSendToChat,
  onGoToSettings,
  onNotify,
}) => {
  const [mode, setMode] = useState<StudioMode>('translate');
  const [input, setInput] = useState('');
  const [interimText, setInterimText] = useState('');
  const [output, setOutput] = useState('');
  const [outputMeta, setOutputMeta] = useState('');
  const [outputLang, setOutputLang] = useState<LanguageOption>('Sinhala');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [speech, setSpeech] = useState<SpeechSnapshot>({
    status: 'idle',
    activeId: null,
    label: '',
    rate: 1.0,
    voiceLabel: '',
  });

  // Translate state
  const [fromLang, setFromLang] = useState<LanguageOption | 'Auto'>('Auto');
  const [toLang, setToLang] = useState<LanguageOption>('Sinhala');
  const [transStyle, setTransStyle] = useState<TranslationStyle>('Natural');

  // Polish state
  const [tone, setTone] = useState<PolishTone>('Professional');

  // Smart Reply state
  const [replyIntent, setReplyIntent] = useState<ReplyIntent>('Accept / Agree');
  const [replyNote, setReplyNote] = useState('');
  const [replyLang, setReplyLang] = useState<LanguageOption>(settings.language);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return subscribeSpeechState(setSpeech);
  }, []);

  useEffect(() => {
    setReplyLang(settings.language);
  }, [settings.language]);

  useEffect(() => {
    if (prefillText) {
      setMode('translate');
      setInput(prefillText);
      setOutput('');
      setErrorMsg('');
      onConsumePrefill();
    }
  }, [onConsumePrefill, prefillText]);

  const wordCount = input.trim() ? input.trim().split(/\s+/).length : 0;
  const isSpeakingOutput =
    speech.activeId === STUDIO_SPEECH_ID && speech.status !== 'idle';

  const handleSwapLanguages = () => {
    const nextFrom: LanguageOption | 'Auto' = toLang;
    const nextTo: LanguageOption =
      fromLang === 'Auto'
        ? toLang === 'English'
          ? 'Sinhala'
          : 'English'
        : fromLang;

    setFromLang(nextFrom);
    setToLang(nextTo);

    if (output) {
      setInput(output);
      setOutput('');
      setOutputMeta('');
    }
  };

  const executeRefine = async (
    task: () => Promise<{ text: string; meta: string; lang: LanguageOption }>,
  ) => {
    if (isLoading) return;
    if (!hasApiKey) {
      onNotify('error', 'Please add your Gemini API key in Settings first.');
      onGoToSettings();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    stopSpeaking();
    setIsLoading(true);
    setErrorMsg('');

    try {
      const { text, meta, lang } = await task();
      setOutput(text);
      setOutputMeta(meta);
      setOutputLang(lang);

      onAddHistory({
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode,
        meta,
        input: input.trim() || output,
        output: text,
        timestamp: Date.now(),
      });

      if (settings.autoSpeak) {
        void speakWithOptions({
          id: STUDIO_SPEECH_ID,
          text,
          language: lang,
          preferredVoiceName: settings.voiceName,
          rate: settings.speechRate,
          label: 'Studio Result',
          onFallbackWarning: (w) => onNotify('info', w),
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const message =
        err instanceof GeminiError || err instanceof Error
          ? err.message
          : 'Request failed. Please try again.';
      setErrorMsg(message);
      onNotify('error', message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRun = () => {
    const sourceText = input.trim();
    if (!sourceText) return;
    setOutput('');

    void executeRefine(async () => {
      const signal = abortRef.current?.signal;
      if (mode === 'translate') {
        const text = await translateText({
          input: sourceText,
          from: fromLang,
          to: toLang,
          style: transStyle,
          signal,
        });
        return {
          text,
          meta: `${fromLang === 'Auto' ? 'Auto' : fromLang} → ${LANGUAGE_LABELS[toLang]} • ${transStyle}`,
          lang: toLang,
        };
      }
      if (mode === 'polish') {
        const text = await polishToEnglish({
          input: sourceText,
          tone,
          signal,
        });
        return { text, meta: `Polished • ${tone}`, lang: 'English' };
      }
      const text = await generateSmartReply({
        incomingMessage: sourceText,
        intent: replyIntent,
        customNote: replyNote,
        tone,
        language: replyLang,
        signal,
      });
      return {
        text,
        meta: `Reply • ${replyIntent} • ${replyLang}`,
        lang: replyLang,
      };
    });
  };

  const handleQuickRefine = (
    kind: 'shorter' | 'formal' | 'casual' | 'sinhala' | 'singlish',
  ) => {
    if (!output.trim()) return;
    const baseText = output.trim();

    void executeRefine(async () => {
      const signal = abortRef.current?.signal;
      if (kind === 'sinhala') {
        const text = await translateText({
          input: baseText,
          from: 'Auto',
          to: 'Sinhala',
          style: 'Natural',
          signal,
        });
        return { text, meta: 'Refined → සිංහල', lang: 'Sinhala' };
      }
      if (kind === 'singlish') {
        const text = await translateText({
          input: baseText,
          from: 'Auto',
          to: 'Singlish',
          style: 'Natural',
          signal,
        });
        return { text, meta: 'Refined → Singlish', lang: 'Singlish' };
      }
      const refinedTone: PolishTone =
        kind === 'shorter'
          ? 'Short & Punchy'
          : kind === 'formal'
            ? 'Formal Email'
            : 'Friendly/Casual';
      const text = await polishToEnglish({
        input: baseText,
        tone: refinedTone,
        signal,
      });
      return {
        text,
        meta: `Refined • ${refinedTone}`,
        lang: 'English',
      };
    });
  };

  const handleToggleSpeak = () => {
    if (!output) return;
    if (isSpeakingOutput) {
      stopSpeaking();
      return;
    }
    void speakWithOptions({
      id: STUDIO_SPEECH_ID,
      text: output,
      language: outputLang,
      preferredVoiceName: settings.voiceName,
      rate: settings.speechRate,
      label: 'Studio Result',
      onFallbackWarning: (w) => onNotify('info', w),
    }).then((ok) => {
      if (!ok) onNotify('info', 'Text-to-speech is not available on this device.');
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleRun();
    }
  };

  const primaryBtnLabel =
    mode === 'translate'
      ? `Translate to ${toLang === 'Sinhala' ? 'සිංහල' : toLang}`
      : mode === 'polish'
        ? 'Polish to English'
        : 'Generate Smart Reply';

  const loadingLabel =
    mode === 'translate'
      ? `Translating into ${LANGUAGE_LABELS[toLang]}...`
      : mode === 'polish'
        ? `Polishing in ${tone} tone...`
        : `Drafting ${replyLang} reply...`;

  return (
    <div className="slim-scroll flex h-full flex-col gap-3 overflow-y-auto px-3 py-3">
      {!hasApiKey && (
        <button
          type="button"
          onClick={onGoToSettings}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-left text-[11.5px] text-amber-200 transition-colors hover:bg-amber-500/15"
        >
          <span className="flex items-center gap-2">
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>Add your Gemini API key to use the Studio.</span>
          </span>
          <span className="shrink-0 font-semibold text-amber-300 underline">
            Setup
          </span>
        </button>
      )}

      {/* 3-Mode Studio Switcher */}
      <div className="glass-rail grid grid-cols-3 gap-1 rounded-2xl p-1">
        {STUDIO_MODES.map(({ id, label, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setErrorMsg('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all ${
                active
                  ? 'accent-pill-active border'
                  : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'accent-text' : ''}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Translate Controls */}
      {mode === 'translate' && (
        <div className="glass-card space-y-2 rounded-xl p-2.5 animate-fade-up">
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Source language"
              value={fromLang}
              onChange={(e) => setFromLang(e.target.value as LanguageOption | 'Auto')}
              className="glass-input min-w-0 flex-1 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold text-slate-100"
            >
              <option value="Auto" className="bg-[#131A2A]">
                Auto Detect
              </option>
              {ALL_LANGS.map((l) => (
                <option key={l} value={l} className="bg-[#131A2A]">
                  {LANGUAGE_LABELS[l]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSwapLanguages}
              title="Swap languages"
              className="accent-pill-active flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-lg border transition-transform hover:rotate-180"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 accent-text" />
            </button>

            <select
              aria-label="Target language"
              value={toLang}
              onChange={(e) => setToLang(e.target.value as LanguageOption)}
              className="glass-input min-w-0 flex-1 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold text-slate-100"
            >
              {ALL_LANGS.map((l) => (
                <option key={l} value={l} className="bg-[#131A2A]">
                  {LANGUAGE_LABELS[l]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1">
            {QUICK_PAIRS.map((pair) => {
              const active = fromLang === pair.from && toLang === pair.to;
              return (
                <button
                  key={pair.label}
                  type="button"
                  onClick={() => {
                    setFromLang(pair.from);
                    setToLang(pair.to);
                  }}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-all ${
                    active
                      ? 'accent-pill-active'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25 hover:text-slate-100'
                  }`}
                >
                  {pair.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
            <span className="text-[10.5px] text-slate-400">Style</span>
            <div className="flex gap-1">
              {TRANSLATION_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setTransStyle(style)}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                    transStyle === style
                      ? 'accent-pill-active border'
                      : 'border border-transparent bg-white/[0.04] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Input with Voice Dictation */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="studio-input"
            className="text-[11px] font-medium text-slate-300"
          >
            {mode === 'translate'
              ? 'Text to Translate'
              : mode === 'polish'
                ? 'Your Draft (Singlish / Sinhala / Rough EN)'
                : 'Message You Received'}
          </label>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] tabular-nums text-slate-500">
              {wordCount}w • {input.length}c
            </span>
            <VoiceMicButton
              size="sm"
              language={
                mode === 'translate' && fromLang === 'Sinhala'
                  ? 'si-LK'
                  : settings.micLanguage
              }
              onTranscript={(text) =>
                setInput((prev) => (prev ? `${prev} ${text}` : text))
              }
              onInterim={setInterimText}
              onError={(msg) => onNotify('error', msg)}
            />
            {input && (
              <button
                type="button"
                onClick={() => {
                  setInput('');
                  setOutput('');
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-0.5 text-[10.5px] text-slate-400 transition-colors hover:text-rose-300"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {interimText && (
          <div className="truncate rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 text-[11px] italic text-rose-200 animate-fade-up">
            Listening: {interimText}...
          </div>
        )}

        <textarea
          id="studio-input"
          rows={4}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            mode === 'translate'
              ? 'Type, paste, or dictate English, Sinhala (සිංහල), or Singlish...'
              : mode === 'polish'
                ? "Type in Singlish, Sinhala, or rough English (e.g., 'machan mata heta enna wenne na podi wadak watuna')..."
                : 'Paste the email, WhatsApp, or Slack message you want to reply to...'
          }
          className="glass-input slim-scroll min-h-[104px] w-full resize-y rounded-xl px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-100 placeholder:text-slate-500"
        />

        {!input && mode === 'polish' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Try:
            </span>
            {POLISH_EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => setInput(ex.text)}
                className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-300 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
              >
                {ex.label}
              </button>
            ))}
          </div>
        )}

        {!input && mode === 'translate' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Try:
            </span>
            {TRANSLATE_EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setFromLang(ex.from);
                  setToLang(ex.to);
                  setInput(ex.text);
                }}
                className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-300 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
              >
                {ex.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Smart Reply Intent + Note */}
      {mode === 'reply' && (
        <div className="space-y-2 animate-fade-up">
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-slate-300">
              Reply Intent
            </span>
            <div className="flex flex-wrap gap-1.5">
              {REPLY_INTENTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setReplyIntent(item)}
                  className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-all ${
                    replyIntent === item
                      ? 'accent-pill-active'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={replyNote}
            onChange={(e) => setReplyNote(e.target.value)}
            placeholder="Optional detail (e.g., 'mata friday free kiyanna')..."
            className="glass-input w-full rounded-xl px-3 py-2 text-[12px] text-slate-100 placeholder:text-slate-500"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-300">
              Reply Language
            </span>
            <div className="flex gap-1">
              {ALL_LANGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setReplyLang(l)}
                  className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-all ${
                    replyLang === l
                      ? 'accent-pill-active'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {l === 'Sinhala' ? 'සිංහල' : l}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tone Selector Pills */}
      {(mode === 'polish' || mode === 'reply') && (
        <div className="space-y-1.5 animate-fade-up">
          <span className="block text-[11px] font-medium text-slate-300">
            Select Tone
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {POLISH_TONES.map((item) => {
              const active = tone === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTone(item.id)}
                  className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                    active
                      ? 'accent-pill-active'
                      : 'border-white/[0.08] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                  }`}
                >
                  <div
                    className={`text-[11px] font-semibold ${
                      active ? 'accent-text' : 'text-slate-200'
                    }`}
                  >
                    {item.id}
                  </div>
                  <div className="text-[9.5px] text-slate-400">{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary Action */}
      <button
        type="button"
        disabled={!input.trim() || isLoading}
        onClick={handleRun}
        className="accent-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Working...</span>
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            <span>{primaryBtnLabel}</span>
            <span className="ml-1 rounded bg-black/15 px-1.5 py-0.5 text-[9.5px] font-semibold">
              Ctrl+↵
            </span>
          </>
        )}
      </button>

      {isLoading && <SkeletonCard label={loadingLabel} />}

      {errorMsg && !isLoading && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-100 animate-fade-up">
          {errorMsg}
        </div>
      )}

      {/* Result Card with Quick Refine Chips */}
      {output && !isLoading && (
        <div className="glass-card accent-ring space-y-2.5 rounded-xl p-3 animate-fade-up">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span className="truncate text-[10.5px] font-semibold text-slate-200">
                {outputMeta || 'Result'}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              {canSpeak() && (
                <button
                  type="button"
                  onClick={handleToggleSpeak}
                  title={isSpeakingOutput ? 'Stop reading' : 'Listen aloud'}
                  className={`rounded-md p-1 transition-colors ${
                    isSpeakingOutput
                      ? 'bg-white/15 accent-text'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isSpeakingOutput ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleRun}
                title="Regenerate"
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="select-text whitespace-pre-wrap break-words text-[13.5px] leading-[1.68] text-slate-50">
            {output}
          </p>

          {/* Instant 1-Click Refine Chips */}
          <div className="flex flex-wrap gap-1 border-t border-white/[0.06] pt-2">
            {(
              [
                { id: 'shorter', label: 'Shorter' },
                { id: 'formal', label: 'More Formal' },
                { id: 'casual', label: 'More Casual' },
                { id: 'sinhala', label: '→ සිංහල' },
                { id: 'singlish', label: '→ Singlish' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleQuickRefine(chip.id)}
                className="rounded-full border border-white/10 bg-white/[0.035] px-2 py-0.5 text-[10px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:bg-white/[0.09] hover:text-white"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            <CopyButton
              text={output}
              label="One-Click Copy"
              copiedLabel="Copied!"
              variant="prominent"
              className="flex-1"
            />
            <button
              type="button"
              onClick={() => onSendToChat(output)}
              title="Ask Chat about this result"
              className="glass-chip inline-flex items-center justify-center rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-100"
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </button>
            {mode === 'translate' && (
              <button
                type="button"
                onClick={handleSwapLanguages}
                title="Send output back to input & swap"
                className="glass-chip inline-flex items-center justify-center rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-100"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Collapsible Recent Studio History */}
      {history.length > 0 && (
        <div className="glass-card overflow-hidden rounded-xl">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300 transition-colors hover:bg-white/[0.04]"
          >
            <span className="flex items-center gap-1.5">
              <History className="h-3.5 w-3.5 accent-text" />
              <span>Recent History ({history.length})</span>
            </span>
            {showHistory ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {showHistory && (
            <div className="space-y-1.5 border-t border-white/[0.06] p-2">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-2 transition-colors hover:border-white/15"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="truncate text-[9.5px] font-semibold uppercase tracking-wide accent-text">
                      {item.meta}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMode(item.mode);
                          setInput(item.input);
                          setOutput(item.output);
                          setOutputMeta(item.meta);
                        }}
                        className="text-[10px] font-medium text-slate-400 hover:text-white"
                      >
                        Load
                      </button>
                      <CopyButton text={item.output} label="Copy" />
                    </div>
                  </div>
                  <p className="line-clamp-2 text-[11.5px] leading-snug text-slate-200">
                    {item.output}
                  </p>
                </div>
              ))}
              <button
                type="button"
                onClick={onClearHistory}
                className="flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-medium text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear History</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
