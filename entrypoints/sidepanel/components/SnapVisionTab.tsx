import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Crop,
  Download,
  ImageIcon,
  KeyRound,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  captureVisibleActiveTab,
  startAreaCaptureOnActiveTab,
} from '../../../utils/chrome';
import { analyzeScreenshot, GeminiError } from '../../../utils/gemini';
import { getImageDimensions } from '../../../utils/image';
import {
  canSpeak,
  speakWithOptions,
  stopSpeaking,
  subscribeSpeechState,
  type SpeechSnapshot,
} from '../../../utils/speech';
import type { AppSettings, CapturedImage } from '../../../utils/types';
import { CopyButton } from './CopyButton';
import { MarkdownContent } from './MarkdownContent';
import { SkeletonCard } from './SkeletonCard';

interface SnapVisionTabProps {
  capturedImage: CapturedImage | null;
  isSelectingArea: boolean;
  visionResult: string;
  hasApiKey: boolean;
  settings: AppSettings;
  onImageCaptured: (image: CapturedImage) => void;
  onClearImage: () => void;
  onSelectingChange: (selecting: boolean) => void;
  onResultChange: (result: string) => void;
  onContinueInChat: (image: CapturedImage, prompt: string, result: string) => void;
  onVisionSuccess: () => void;
  onGoToSettings: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const DEFAULT_VISION_PROMPT =
  'Explain what is shown in this image clearly and concisely.';

const VISION_CHIPS = [
  {
    label: 'Extract Text (OCR)',
    prompt: 'Extract all visible text accurately from this image, preserving structure.',
  },
  {
    label: 'Debug Code',
    prompt: 'Identify the code, bug, or error message shown and provide a clear fix.',
  },
  {
    label: 'Explain Diagram',
    prompt: 'Explain this chart, diagram, or interface clearly step by step.',
  },
  {
    label: '→ සිංහල',
    prompt: 'Read and translate all visible text in this image into natural Sinhala (සිංහල).',
  },
  {
    label: '→ English',
    prompt: 'Read and translate all visible text in this image into natural, accurate English.',
  },
  {
    label: 'UI/UX Critique',
    prompt: 'Review this UI screenshot briefly and suggest 4 high-impact design or usability improvements.',
  },
] as const;

export const SnapVisionTab: React.FC<SnapVisionTabProps> = ({
  capturedImage,
  isSelectingArea,
  visionResult,
  hasApiKey,
  settings,
  onImageCaptured,
  onClearImage,
  onSelectingChange,
  onResultChange,
  onContinueInChat,
  onVisionSuccess,
  onGoToSettings,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState('');
  const [lastUsedPrompt, setLastUsedPrompt] = useState(DEFAULT_VISION_PROMPT);
  const [isCapturingFull, setIsCapturingFull] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [speech, setSpeech] = useState<SpeechSnapshot>({
    status: 'idle',
    activeId: null,
    label: '',
    rate: 1.0,
    voiceLabel: '',
  });
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeSpeechState(setSpeech);
  }, []);

  const isSpeakingResult =
    speech.activeId === 'vision-result-voice' && speech.status !== 'idle';

  const handleToggleSpeak = () => {
    if (!visionResult) return;
    if (isSpeakingResult) {
      stopSpeaking();
      return;
    }
    void speakWithOptions({
      id: 'vision-result-voice',
      text: visionResult,
      language: settings.language,
      preferredVoiceName: settings.voiceName,
      rate: settings.speechRate,
      label: 'Vision Analysis',
      onFallbackWarning: (w) => onNotify('info', w),
    });
  };

  const ingestImageFile = useCallback(
    async (file: File, label = 'Uploaded image') => {
      if (!file.type.startsWith('image/')) {
        onNotify('error', 'Please select a PNG, JPG, or WebP image file.');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        try {
          const { width, height } = await getImageDimensions(dataUrl);
          onImageCaptured({
            dataUrl,
            width,
            height,
            mode: 'upload',
            sourceTitle: label,
            timestamp: Date.now(),
          });
          onResultChange('');
          setErrorMsg('');
          onNotify('success', `${label} loaded (${width} × ${height} px)`);
        } catch {
          onNotify('error', 'Could not read that image.');
        }
      };
      reader.readAsDataURL(file);
    },
    [onImageCaptured, onNotify, onResultChange],
  );

  // Support Ctrl+V pasting screenshots (e.g. Win+Shift+S!) directly into Snap Vision.
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void ingestImageFile(file, 'Pasted image');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [ingestImageFile]);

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

    const finalPrompt = (promptOverride ?? prompt).trim() || DEFAULT_VISION_PROMPT;
    setLastUsedPrompt(finalPrompt);
    setIsAnalyzing(true);
    setErrorMsg('');
    onResultChange('');

    try {
      const result = await analyzeScreenshot({
        imageDataUrl: capturedImage.dataUrl,
        prompt: finalPrompt,
        signal: controller.signal,
      });
      onResultChange(result);
      onVisionSuccess();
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

  const handleDownloadImage = () => {
    if (!capturedImage) return;
    const a = document.createElement('a');
    a.href = capturedImage.dataUrl;
    a.download = `sidelens-snap-${Date.now()}.png`;
    a.click();
    onNotify('success', 'Screenshot saved as PNG.');
  };

  const handleCopyImage = async () => {
    if (!capturedImage) return;
    try {
      const res = await fetch(capturedImage.dataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type || 'image/png']: blob }),
      ]);
      setCopiedImg(true);
      window.setTimeout(() => setCopiedImg(false), 1600);
      onNotify('success', 'Image copied to clipboard.');
    } catch {
      onNotify('error', 'Clipboard image copy is not supported in this context.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void ingestImageFile(file, file.name);
    }
  };

  const handleClearAll = () => {
    abortRef.current?.abort();
    setIsAnalyzing(false);
    setErrorMsg('');
    setPrompt('');
    setLightboxOpen(false);
    onClearImage();
    onResultChange('');
  };

  const modeBadgeLabel =
    capturedImage?.mode === 'area'
      ? 'Area Crop'
      : capturedImage?.mode === 'full'
        ? 'Full Tab'
        : 'Upload / Paste';

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDrop}
      className="slim-scroll relative flex h-full flex-col gap-3 overflow-y-auto px-3 py-3"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void ingestImageFile(file, file.name);
          e.target.value = '';
        }}
      />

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

      {/* 3 capture / upload actions */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => void handleSnapArea()}
          disabled={isCapturingFull || isSelectingArea}
          className="glass-card glass-card-interactive flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center disabled:opacity-60"
        >
          <div className="accent-pill-active flex h-7 w-7 items-center justify-center rounded-lg border">
            <Crop className="h-3.5 w-3.5 accent-text" />
          </div>
          <span className="text-[11px] font-semibold text-slate-100">Snap Area</span>
          <span className="text-[9.5px] text-slate-300/70">Drag crop</span>
        </button>

        <button
          type="button"
          onClick={() => void handleSnapFull()}
          disabled={isCapturingFull || isSelectingArea}
          className="glass-card glass-card-interactive flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center disabled:opacity-60"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-indigo-300/40 bg-indigo-400/20 text-indigo-200">
            {isCapturingFull ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
          </div>
          <span className="text-[11px] font-semibold text-slate-100">Full Tab</span>
          <span className="text-[9.5px] text-slate-300/70">Viewport</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isCapturingFull || isSelectingArea}
          className="glass-card glass-card-interactive flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center disabled:opacity-60"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300/40 bg-emerald-400/18 text-emerald-200">
            <Upload className="h-3.5 w-3.5" />
          </div>
          <span className="text-[11px] font-semibold text-slate-100">Upload</span>
          <span className="text-[9.5px] text-slate-300/70">or Ctrl+V</span>
        </button>
      </div>

      {/* Active area selection banner */}
      {isSelectingArea && (
        <div className="accent-pill-active flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs animate-fade-up">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-300 animate-ping" />
            <span>Drag on the webpage to select... (Esc cancels)</span>
          </div>
          <button
            type="button"
            onClick={() => onSelectingChange(false)}
            className="rounded p-0.5 text-slate-200/80 hover:bg-white/10 hover:text-white"
            title="Dismiss waiting state"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Drop highlight or Preview */}
      {capturedImage ? (
        <div className="glass-card overflow-hidden rounded-xl animate-fade-up">
          <div className="flex items-center justify-between gap-1 border-b border-white/[0.07] px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="accent-pill-active inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[9.5px] font-semibold">
                {modeBadgeLabel}
              </span>
              <span className="truncate text-[10px] font-medium tabular-nums text-slate-400">
                {capturedImage.width} × {capturedImage.height}
              </span>
            </div>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => void handleCopyImage()}
                title="Copy image to clipboard"
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
              >
                {copiedImg ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadImage}
                title="Download PNG"
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  void (capturedImage.mode === 'area'
                    ? handleSnapArea()
                    : capturedImage.mode === 'full'
                      ? handleSnapFull()
                      : fileInputRef.current?.click())
                }
                title="Retake / Replace"
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                title="Clear image"
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="group relative flex max-h-52 w-full items-center justify-center bg-[#060911] p-2"
            title="Click to zoom"
          >
            <img
              src={capturedImage.dataUrl}
              alt="Captured screenshot preview"
              className="max-h-48 w-auto max-w-full rounded-lg border border-white/10 object-contain shadow-lg"
            />
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/70 px-2 py-1 text-[10px] font-medium text-slate-200 opacity-0 transition-opacity group-hover:opacity-100">
              <Maximize2 className="h-3 w-3" />
              Zoom
            </span>
          </button>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`glass-card flex flex-col items-center justify-center rounded-xl border-dashed px-4 py-7 text-center transition-all ${
            isDraggingFile
              ? 'accent-ring bg-white/[0.06] scale-[0.99]'
              : 'border-white/15 hover:border-white/25'
          }`}
        >
          <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400">
            <ImageIcon className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold text-slate-200">
            {isDraggingFile
              ? 'Drop image here!'
              : 'Snap, Upload, or Paste (Ctrl+V)'}
          </p>
          <p className="mt-1 max-w-[245px] text-[11px] leading-relaxed text-slate-400">
            Capture any error, chart, code snippet, or screenshot with{' '}
            <kbd className="rounded bg-white/[0.08] px-1 py-0.5 font-mono text-[10px] text-slate-200">
              Win+Shift+S
            </kbd>{' '}
            and paste it directly here.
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
                className="rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-1 text-[10.5px] font-medium text-slate-300 transition-all hover:border-white/25 hover:bg-white/[0.08] hover:text-white disabled:opacity-50"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={isAnalyzing}
            className="accent-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing Image...</span>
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

      {isAnalyzing && <SkeletonCard label="Analyzing image with Gemini Vision..." />}

      {errorMsg && !isAnalyzing && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-100 animate-fade-up">
          {errorMsg}
        </div>
      )}

      {visionResult && !isAnalyzing && capturedImage && (
        <div className="glass-card space-y-2.5 rounded-2xl p-3 animate-fade-up">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.1] pb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold accent-text">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Vision Analysis</span>
            </div>
            <div className="flex items-center gap-0.5">
              <CopyButton text={visionResult} />
              {canSpeak() && (
                <button
                  type="button"
                  onClick={handleToggleSpeak}
                  title={isSpeakingResult ? 'Stop reading' : 'Listen aloud'}
                  className={`rounded-md p-1 transition-colors ${
                    isSpeakingResult
                      ? 'bg-white/15 accent-text'
                      : 'text-slate-300/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isSpeakingResult ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
          <MarkdownContent content={visionResult} />
          <button
            type="button"
            onClick={() =>
              onContinueInChat(capturedImage, lastUsedPrompt, visionResult)
            }
            className="glass-chip flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-semibold text-slate-100"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 accent-text" />
            <span>Continue Follow-up in Chat</span>
          </button>
        </div>
      )}

      {/* Lightbox modal */}
      {lightboxOpen && capturedImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
          className="glass-modal-backdrop fixed inset-0 z-50 flex flex-col items-center justify-center p-4 animate-fade-up"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-3 right-3 rounded-full border border-white/15 bg-white/10 p-1.5 text-white hover:bg-white/20"
            aria-label="Close zoom view"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={capturedImage.dataUrl}
            alt="Full size preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-xl border border-white/15 object-contain shadow-2xl"
          />
          <span className="mt-2.5 text-[11px] tabular-nums text-slate-400">
            {capturedImage.width} × {capturedImage.height} px • Click anywhere to close
          </span>
        </div>
      )}
    </div>
  );
};
