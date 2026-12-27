import React, { useRef, useState } from 'react';
import {
  KeyRound,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { GeminiError, polishToEnglish } from '../../../utils/gemini';
import type { PolishTone } from '../../../utils/types';
import { CopyButton } from './CopyButton';
import { SkeletonCard } from './SkeletonCard';

interface PolisherTabProps {
  hasApiKey: boolean;
  onGoToSettings: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const TONES: ReadonlyArray<{ id: PolishTone; desc: string }> = [
  { id: 'Professional', desc: 'Clear & workplace-ready' },
  { id: 'Friendly/Casual', desc: 'Warm & relaxed' },
  { id: 'Formal Email', desc: 'Polite & structured' },
  { id: 'Grammar Fix Only', desc: 'Clean fix, same voice' },
];

const EXAMPLES = [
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

export const PolisherTab: React.FC<PolisherTabProps> = ({
  hasApiKey,
  onGoToSettings,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [tone, setTone] = useState<PolishTone>('Professional');
  const [output, setOutput] = useState('');
  const [lastTone, setLastTone] = useState<PolishTone | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const handlePolish = async (overrideInput?: string, overrideTone?: PolishTone) => {
    const sourceText = (overrideInput ?? input).trim();
    const targetTone = overrideTone ?? tone;

    if (!sourceText || isLoading) return;
    if (!hasApiKey) {
      onNotify('error', 'Please add your Gemini API key in Settings first.');
      onGoToSettings();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMsg('');
    setOutput('');

    try {
      const polished = await polishToEnglish({
        input: sourceText,
        tone: targetTone,
        signal: controller.signal,
      });
      setOutput(polished);
      setLastTone(targetTone);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const message =
        err instanceof GeminiError || err instanceof Error
          ? err.message
          : 'Failed to polish text.';
      setErrorMsg(message);
      onNotify('error', message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void handlePolish();
    }
  };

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
            <span>Add your Gemini API key to polish text.</span>
          </span>
          <span className="shrink-0 font-semibold text-amber-300 underline">
            Setup
          </span>
        </button>
      )}

      {/* Header mini-card */}
      <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500/20 to-indigo-500/25 text-cyan-300">
          <Wand2 className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-slate-100">
            Singlish / Sinhala → English Polisher
          </h2>
          <p className="text-[10.5px] text-slate-400">
            Instant, natural English tailored to your tone.
          </p>
        </div>
      </div>

      {/* Input textarea */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="polisher-input"
            className="text-[11px] font-medium text-slate-300"
          >
            Your Message
          </label>
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] tabular-nums text-slate-500">
              {input.length} chars
            </span>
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
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
        <textarea
          id="polisher-input"
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type in Singlish, Sinhala, or rough English (e.g., 'machan mata heta enna wenne na podi wadak watuna')..."
          className="glass-input slim-scroll w-full resize-y min-h-[112px] rounded-xl px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-100 placeholder:text-slate-500"
        />
        {!input && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Try:
            </span>
            {EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => setInput(example.text)}
                className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10.5px] text-slate-300 transition-colors hover:border-cyan-400/35 hover:bg-cyan-500/10 hover:text-cyan-200"
              >
                {example.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tone selector pills */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-slate-300">
          Select Tone
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {TONES.map((item) => {
            const active = tone === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTone(item.id)}
                className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                  active
                    ? 'border-cyan-400/55 bg-gradient-to-br from-cyan-500/20 to-indigo-500/18 shadow-[0_0_16px_rgba(34,211,238,0.12)]'
                    : 'border-white/[0.08] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                }`}
              >
                <div
                  className={`text-[11.5px] font-semibold ${
                    active ? 'text-cyan-100' : 'text-slate-200'
                  }`}
                >
                  {item.id}
                </div>
                <div className="text-[10px] text-slate-400">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action button */}
      <button
        type="button"
        disabled={!input.trim() || isLoading}
        onClick={() => void handlePolish()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.22)] transition-all hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Polishing...</span>
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            <span>Polish to English</span>
            <span className="ml-1 rounded bg-slate-950/15 px-1.5 py-0.5 text-[9.5px] font-semibold">
              Ctrl+↵
            </span>
          </>
        )}
      </button>

      {/* Output area */}
      {isLoading && <SkeletonCard label={`Rewriting in ${tone} tone...`} />}

      {errorMsg && !isLoading && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-100 animate-fade-up">
          {errorMsg}
        </div>
      )}

      {output && !isLoading && (
        <div className="glass-card space-y-2.5 rounded-xl border-cyan-400/25 p-3 shadow-[0_0_24px_rgba(34,211,238,0.08)] animate-fade-up">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] font-semibold text-slate-200">
                Polished Result
              </span>
              {lastTone && (
                <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[9.5px] font-semibold text-indigo-200">
                  {lastTone}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handlePolish()}
              title="Regenerate with selected tone"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Retry</span>
            </button>
          </div>

          <p className="select-text whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-50">
            {output}
          </p>

          <CopyButton
            text={output}
            label="One-Click Copy"
            copiedLabel="Copied!"
            variant="prominent"
            className="w-full"
          />
        </div>
      )}
    </div>
  );
};
