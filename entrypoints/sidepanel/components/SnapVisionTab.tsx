import React, { useRef, useState } from 'react';
import {
  Camera,
  Crop,
  ImageIcon,
  KeyRound,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  captureVisibleActiveTab,
  startAreaCaptureOnActiveTab,
} from '../../../utils/chrome';
import { analyzeScreenshot, GeminiError } from '../../../utils/gemini';
import { getImageDimensions } from '../../../utils/image';
import type { CapturedImage } from '../../../utils/types';
import { CopyButton } from './CopyButton';
import { MarkdownContent } from './MarkdownContent';
import { SkeletonCard } from './SkeletonCard';

interface SnapVisionTabProps {
  capturedImage: CapturedImage | null;
  isSelectingArea: boolean;
  visionResult: string;
  hasApiKey: boolean;
  onImageCaptured: (image: CapturedImage) => void;
  onClearImage: () => void;
  onSelectingChange: (selecting: boolean) => void;
  onResultChange: (result: string) => void;
  onGoToSettings: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const DEFAULT_VISION_PROMPT =
  'Explain what is shown in this image clearly and concisely.';

const VISION_CHIPS = [
  { label: 'Extract Text', prompt: 'Extract all visible text accurately from this image.' },
  { label: 'Debug / Code', prompt: 'Analyze the code or error shown and suggest a clear fix.' },
  { label: 'Explain Diagram', prompt: 'Explain this chart, diagram, or UI step by step.' },
  { label: 'Translate (සිංහල)', prompt: 'Translate all visible text in this image into natural Sinhala (සිංහල).' },
] as const;

export const SnapVisionTab: React.FC<SnapVisionTabProps> = ({
  capturedImage,
  isSelectingArea,
  visionResult,
  hasApiKey,
  onImageCaptured,
  onClearImage,
  onSelectingChange,
  onResultChange,
  onGoToSettings,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState('');
  const [isCapturingFull, setIsCapturingFull] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const handleSnapArea = async () => {
    setErrorMsg('');
    try {
      await startAreaCaptureOnActiveTab();
      onSelectingChange(true);
      onNotify('info', 'Drag on the page to crop an area. Press Esc to cancel.');
    } catch (err) {
      onSelectingChange(false);
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Could not start area capture.',
      );
    }
  };

  const handleSnapFull = async () => {
    setErrorMsg('');
    setIsCapturingFull(true);
    try {
      const { dataUrl, tab } = await captureVisibleActiveTab();
      const { width, height } = await getImageDimensions(dataUrl);
      onImageCaptured({
        dataUrl,
        width,
        height,
        mode: 'full',
        sourceTitle: tab.title,
        sourceUrl: tab.url,
        timestamp: Date.now(),
      });
      onResultChange('');
      onNotify('success', 'Full visible tab captured.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to capture visible tab.',
      );
    } finally {
      setIsCapturingFull(false);
    }
  };

  const handleAnalyze = async (promptOverride?: string) => {
    if (!capturedImage || isAnalyzing) return;
    if (!hasApiKey) {
      onNotify('error', 'Please add your Gemini API key in Settings first.');
      onGoToSettings();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsAnalyzing(true);
    setErrorMsg('');
    onResultChange('');

    const finalPrompt = (promptOverride ?? prompt).trim() || DEFAULT_VISION_PROMPT;
    try {
      const result = await analyzeScreenshot({
        imageDataUrl: capturedImage.dataUrl,
        prompt: finalPrompt,
        signal: controller.signal,
      });
      onResultChange(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const message =
        err instanceof GeminiError || err instanceof Error
          ? err.message
          : 'Failed to analyze screenshot.';
      setErrorMsg(message);
      onNotify('error', message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClearAll = () => {
    abortRef.current?.abort();
    setIsAnalyzing(false);
    setErrorMsg('');
    setPrompt('');
    onClearImage();
    onResultChange('');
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
            <span>API key needed for Vision analysis.</span>
          </span>
          <span className="shrink-0 font-semibold text-amber-300 underline">
            Setup
          </span>
        </button>
      )}

      {/* Capture controls */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void handleSnapArea()}
          disabled={isCapturingFull || isSelectingArea}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/15 to-cyan-500/5 px-3 py-3 text-center transition-all hover:border-cyan-300/55 hover:from-cyan-500/25 disabled:opacity-60"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300">
            <Crop className="h-4 w-4" />
          </div>
          <span className="text-xs font-semibold text-slate-100">
            Snap Area (Crop)
          </span>
          <span className="text-[10px] text-slate-400">Drag any region</span>
        </button>

        <button
          type="button"
          onClick={() => void handleSnapFull()}
          disabled={isCapturingFull || isSelectingArea}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-indigo-400/30 bg-gradient-to-br from-indigo-500/15 to-indigo-500/5 px-3 py-3 text-center transition-all hover:border-indigo-300/55 hover:from-indigo-500/25 disabled:opacity-60"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
            {isCapturingFull ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
          </div>
          <span className="text-xs font-semibold text-slate-100">
            Snap Full Tab
          </span>
          <span className="text-[10px] text-slate-400">Visible viewport</span>
        </button>
      </div>

      {/* Active area selection banner */}
      {isSelectingArea && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/12 px-3 py-2.5 text-xs text-cyan-100 animate-fade-up">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
            <span>Drag on the webpage to select... (Esc cancels)</span>
          </div>
          <button
            type="button"
            onClick={() => onSelectingChange(false)}
            className="rounded p-0.5 text-cyan-200/80 hover:bg-white/10 hover:text-white"
            title="Dismiss waiting state"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Preview thumbnail or empty state */}
      {capturedImage ? (
        <div className="glass-card overflow-hidden rounded-xl animate-fade-up">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-2.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex shrink-0 items-center rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                {capturedImage.mode === 'area' ? 'Area Crop' : 'Full Tab'}
              </span>
              <span className="truncate text-[10.5px] font-medium tabular-nums text-slate-400">
                {capturedImage.width} × {capturedImage.height} px
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  void (capturedImage.mode === 'area'
                    ? handleSnapArea()
                    : handleSnapFull())
                }
                title="Retake screenshot"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                title="Clear screenshot"
                className="inline-flex items-center rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex max-h-56 items-center justify-center bg-[#060911] p-2">
            <img
              src={capturedImage.dataUrl}
              alt="Captured screenshot preview"
              className="max-h-52 w-auto max-w-full rounded-lg border border-white/10 object-contain shadow-lg"
            />
          </div>
        </div>
      ) : (
        <div className="glass-card flex flex-col items-center justify-center rounded-xl border-dashed border-white/15 px-4 py-8 text-center">
          <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400">
            <ImageIcon className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold text-slate-200">
            No screenshot captured yet
          </p>
          <p className="mt-1 max-w-[240px] text-[11px] leading-relaxed text-slate-400">
            Snap an error message, chart, code block, or UI snippet to analyze it
            with Gemini Vision.
          </p>
        </div>
      )}

      {/* Prompt & Analyze controls */}
      {capturedImage && (
        <div className="space-y-2.5 animate-fade-up">
          <div className="space-y-1.5">
            <label
              htmlFor="vision-prompt"
              className="block text-[11px] font-medium text-slate-300"
            >
              Custom Prompt <span className="text-slate-500">(optional)</span>
            </label>
            <textarea
              id="vision-prompt"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={DEFAULT_VISION_PROMPT}
              className="glass-input slim-scroll w-full resize-none rounded-xl px-3 py-2 text-[12px] text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {VISION_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={isAnalyzing}
                onClick={() => {
                  setPrompt(chip.prompt);
                  void handleAnalyze(chip.prompt);
                }}
                className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10.5px] font-medium text-slate-300 transition-all hover:border-cyan-400/40 hover:bg-cyan-500/10 hover:text-cyan-200 disabled:opacity-50"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={isAnalyzing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.22)] transition-all hover:brightness-110 disabled:opacity-60"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing Screenshot...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Analyze with AI</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Result / Error / Skeleton */}
      {isAnalyzing && <SkeletonCard label="Analyzing image with Gemini Vision..." />}

      {errorMsg && !isAnalyzing && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-100 animate-fade-up">
          {errorMsg}
        </div>
      )}

      {visionResult && !isAnalyzing && (
        <div className="glass-card space-y-2 rounded-xl p-3 animate-fade-up">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              <span>Vision Analysis</span>
            </div>
            <CopyButton text={visionResult} />
          </div>
          <MarkdownContent content={visionResult} />
        </div>
      )}
    </div>
  );
};
