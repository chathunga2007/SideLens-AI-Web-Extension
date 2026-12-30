import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Keyboard,
  Loader2,
  Mic,
  Palette,
  Play,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  Wifi,
} from 'lucide-react';
import { GeminiError, testGeminiConnection } from '../../../utils/gemini';
import {
  canSpeak,
  loadAvailableVoices,
  speakWithOptions,
} from '../../../utils/speech';
import {
  canUseVoiceInput,
  getMicPermissionState,
  openMicPermissionPage,
  type MicPermissionState,
} from '../../../utils/voiceInput';
import {
  LANGUAGE_LABELS,
  MODEL_OPTIONS,
  SPEECH_RATES,
  type AppSettings,
  type GeminiModelId,
  type GlassStyle,
  type LanguageOption,
  type MicLanguage,
  type TextDensity,
  type ThemeAccent,
  type UsageStats,
} from '../../../utils/types';

interface SettingsTabProps {
  settings: AppSettings;
  stats: UsageStats;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onClearHistoryAndStats: () => Promise<void>;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const LANGUAGE_OPTIONS: LanguageOption[] = ['English', 'Sinhala', 'Singlish'];

const ACCENT_OPTIONS: ReadonlyArray<{
  id: ThemeAccent;
  label: string;
  swatch: string;
}> = [
  { id: 'cyan', label: 'Neon Cyan', swatch: 'from-cyan-400 to-indigo-500' },
  { id: 'emerald', label: 'Cyber Mint', swatch: 'from-emerald-400 to-cyan-500' },
  { id: 'violet', label: 'Aurora', swatch: 'from-violet-400 to-pink-500' },
];

const DENSITY_OPTIONS: ReadonlyArray<{ id: TextDensity; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'comfortable', label: 'Normal' },
  { id: 'spacious', label: 'Large' },
];

const GLASS_OPTIONS: ReadonlyArray<{
  id: GlassStyle;
  label: string;
  desc: string;
}> = [
  { id: 'frosted', label: 'Frosted', desc: 'Balanced' },
  { id: 'crystal', label: 'Crystal', desc: 'Ultra Glass' },
  { id: 'obsidian', label: 'Obsidian', desc: 'Smoked' },
];

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  stats,
  onSaveSettings,
  onClearHistoryAndStats,
  onNotify,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState(settings.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [micPerm, setMicPerm] = useState<MicPermissionState>('unknown');
  const [testStatus, setTestStatus] = useState<{
    kind: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    setApiKeyInput(settings.apiKey);
  }, [settings.apiKey]);

  useEffect(() => {
    let active = true;
    loadAvailableVoices().then((loaded) => {
      if (!active) return;
      // Sort Sinhala & English voices to the top for convenience.
      const sorted = [...loaded].sort((a, b) => {
        const rank = (v: SpeechSynthesisVoice) => {
          const lang = v.lang.toLowerCase();
          if (lang.startsWith('si')) return 0;
          if (lang === 'en-us' || lang === 'en-gb') return 1;
          if (lang.startsWith('en')) return 2;
          return 3;
        };
        const diff = rank(a) - rank(b);
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      });
      setVoices(sorted);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getMicPermissionState().then((state) => {
        if (active) setMicPerm(state);
      });
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const isConfigured = settings.apiKey.trim().length > 0;
  const hasUnsavedKey = apiKeyInput.trim() !== settings.apiKey.trim();
  const hasSinhalaVoice = voices.some((v) =>
    v.lang.toLowerCase().startsWith('si'),
  );

  const applyPartial = async (patch: Partial<AppSettings>, toastText?: string) => {
    const next: AppSettings = { ...settings, ...patch };
    try {
      await onSaveSettings(next);
      if (toastText) onNotify('success', toastText);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to update settings.',
      );
    }
  };

  const handleSaveKey = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setIsSaving(true);
    setTestStatus(null);
    const cleaned = apiKeyInput.trim();
    try {
      await onSaveSettings({ ...settings, apiKey: cleaned });
      onNotify('success', cleaned ? 'API key saved locally.' : 'API key cleared.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save API key.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = async () => {
    const keyToTest = apiKeyInput.trim();
    if (!keyToTest) {
      setTestStatus({
        kind: 'err',
        message: 'Enter a Gemini API key first to test the connection.',
      });
      return;
    }

    setIsTesting(true);
    setTestStatus(null);
    try {
      await testGeminiConnection(keyToTest, settings.model);
      setTestStatus({
        kind: 'ok',
        message: `Connected to ${settings.model} successfully!`,
      });
      onNotify('success', 'Gemini API connection verified!');
    } catch (err) {
      const msg =
        err instanceof GeminiError || err instanceof Error
          ? err.message
          : 'Connection test failed.';
      setTestStatus({ kind: 'err', message: msg });
      onNotify('error', msg);
    } finally {
      setIsTesting(false);
    }
  };

  const handleTestVoice = () => {
    const sampleText =
      settings.language === 'Sinhala' && hasSinhalaVoice
        ? 'ආයුබෝවන්! SideLens AI හඬ සැකසීම සාර්ථකයි.'
        : 'Hello! Your SideLens AI voice settings are working great.';
    void speakWithOptions({
      id: 'settings-voice-test',
      text: sampleText,
      language:
        settings.language === 'Sinhala' && hasSinhalaVoice
          ? 'Sinhala'
          : 'English',
      preferredVoiceName: settings.voiceName,
      rate: settings.speechRate,
      label: 'Voice Preview',
      onFallbackWarning: (msg) => onNotify('info', msg),
    }).then((ok) => {
      if (!ok) onNotify('error', 'Voice preview failed on this device.');
    });
  };

  const openChromeShortcuts = () => {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }).catch(() => {
      onNotify('info', 'Open chrome://extensions/shortcuts to customize hotkeys.');
    });
  };

  const totalActions = stats.chats + stats.snaps + stats.studio;

  return (
    <div className="slim-scroll flex h-full flex-col gap-3 overflow-y-auto px-3 py-3">
      {/* Live API Status */}
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
          isConfigured
            ? 'border-emerald-400/30 bg-emerald-500/10'
            : 'border-amber-400/30 bg-amber-500/10'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                isConfigured ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'
              }`}
            />
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                isConfigured ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </span>
          <div>
            <div
              className={`text-xs font-semibold ${
                isConfigured ? 'text-emerald-200' : 'text-amber-200'
              }`}
            >
              {isConfigured ? 'Gemini Connected' : 'API Key Not Configured'}
            </div>
            <div className="text-[10.5px] text-slate-400">
              Active model:{' '}
              <span className="font-mono text-slate-200">{settings.model}</span>
            </div>
          </div>
        </div>
        {isConfigured && (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
        )}
      </div>

      {/* API Key form */}
      <form onSubmit={handleSaveKey} className="glass-card space-y-2.5 rounded-xl p-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="gemini-api-key"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-100"
          >
            <KeyRound className="h-3.5 w-3.5 accent-text" />
            <span>Gemini API Key</span>
          </label>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="accent-text inline-flex items-center gap-1 text-[10.5px] font-medium hover:underline"
          >
            <span>Get key</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>

        <div className="relative flex items-center">
          <input
            id="gemini-api-key"
            type={showKey ? 'text' : 'password'}
            value={apiKeyInput}
            onChange={(e) => {
              setApiKeyInput(e.target.value);
              setTestStatus(null);
            }}
            placeholder="AIzaSy..."
            autoComplete="off"
            spellCheck={false}
            className="glass-input w-full rounded-xl py-2.5 pl-3 pr-10 font-mono text-[12px] text-slate-100 placeholder:font-sans placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
            className="absolute right-2 rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={isSaving}
            className="accent-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{hasUnsavedKey ? 'Save Key' : 'Saved'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={isTesting || !apiKeyInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.1] disabled:opacity-45"
          >
            {isTesting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wifi className="h-3.5 w-3.5" />
            )}
            <span>Test</span>
          </button>

          {isConfigured && (
            <button
              type="button"
              onClick={() => {
                setApiKeyInput('');
                setTestStatus(null);
                void applyPartial({ apiKey: '' }, 'API key removed.');
              }}
              title="Remove saved API key"
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {testStatus && (
          <div
            className={`rounded-lg border px-2.5 py-2 text-[11px] leading-snug animate-fade-up ${
              testStatus.kind === 'ok'
                ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
            }`}
          >
            {testStatus.message}
          </div>
        )}
      </form>

      {/* Voice & Audio Suite */}
      {canSpeak() && (
        <div className="glass-card space-y-2.5 rounded-xl p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
              <Volume2 className="h-3.5 w-3.5 accent-text" />
              <span>Voice & Dictation</span>
            </div>
            <button
              type="button"
              onClick={handleTestVoice}
              className="accent-pill-active inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
            >
              <Play className="h-2.5 w-2.5 fill-current" />
              <span>Test Voice</span>
            </button>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="voice-picker"
              className="block text-[10.5px] font-medium text-slate-400"
            >
              Preferred Speaker Voice
            </label>
            <select
              id="voice-picker"
              value={settings.voiceName}
              onChange={(e) =>
                void applyPartial({ voiceName: e.target.value }, 'Voice updated.')
              }
              className="glass-input w-full rounded-xl px-2.5 py-2 text-[11.5px] text-slate-100"
            >
              <option value="" className="bg-[#131A2A]">
                Auto (Smart English / Sinhala)
              </option>
              {voices.map((v) => (
                <option
                  key={v.voiceURI}
                  value={v.voiceURI}
                  className="bg-[#131A2A]"
                >
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            {!hasSinhalaVoice && (
              <p className="text-[10px] leading-snug text-amber-200/80">
                No Sinhala OS voice detected — English voices work out of the box.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-slate-400">Playback Speed</span>
              <span className="font-mono font-semibold text-slate-200">
                {settings.speechRate}x
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {SPEECH_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => void applyPartial({ speechRate: rate })}
                  className={`rounded-md border py-1 text-[10px] font-semibold tabular-nums transition-all ${
                    settings.speechRate === rate
                      ? 'accent-pill-active'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <Mic className="h-3.5 w-3.5 text-slate-400" />
              <span>Mic Dictation Language</span>
            </div>
            <div className="flex gap-1">
              {(
                [
                  { id: 'en-US', label: 'EN' },
                  { id: 'si-LK', label: 'සිංහල' },
                ] as ReadonlyArray<{ id: MicLanguage; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    void applyPartial(
                      { micLanguage: item.id },
                      `Mic set to ${item.label}`,
                    )
                  }
                  className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition-all ${
                    settings.micLanguage === item.id
                      ? 'accent-pill-active'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {canUseVoiceInput() && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-2.5 py-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-200">
                  Microphone Permission
                </div>
                <div className="text-[9.5px] text-slate-400">
                  {micPerm === 'granted'
                    ? 'Allowed — voice dictation ready'
                    : micPerm === 'denied'
                      ? 'Blocked — click Enable to grant access'
                      : 'Required before using the mic button'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void openMicPermissionPage()}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                  micPerm === 'granted'
                    ? 'border-emerald-300/35 bg-emerald-400/15 text-emerald-100'
                    : 'accent-pill-active'
                }`}
              >
                {micPerm === 'granted' ? 'Allowed' : 'Enable Mic'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              void applyPartial(
                { autoSpeak: !settings.autoSpeak },
                !settings.autoSpeak ? 'Auto-read enabled.' : 'Auto-read disabled.',
              )
            }
            className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.025] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.05]"
          >
            <div>
              <div className="text-[11px] font-semibold text-slate-200">
                Auto-Read AI Replies
              </div>
              <div className="text-[9.5px] text-slate-400">
                Speak every new Chat & Studio response automatically
              </div>
            </div>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                settings.autoSpeak
                  ? 'accent-pill-active border'
                  : 'border-white/15 bg-white/10'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  settings.autoSpeak ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>
        </div>
      )}

      {/* AI Model Selector */}
      <div className="glass-card space-y-2 rounded-xl p-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
          <Cpu className="h-3.5 w-3.5 accent-text" />
          <span>Gemini Model</span>
        </div>
        <div className="space-y-1.5">
          {MODEL_OPTIONS.map((m) => {
            const active = settings.model === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  void applyPartial(
                    { model: m.id as GeminiModelId },
                    `Switched to ${m.label}`,
                  )
                }
                className={`w-full rounded-xl border px-3 py-2 text-left transition-all ${
                  active
                    ? 'accent-pill-active'
                    : 'border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-slate-100">
                    {m.label}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    {m.badge}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">{m.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Default Explanation Language */}
      <div className="glass-card space-y-2 rounded-xl p-3">
        <label
          htmlFor="default-language"
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-100"
        >
          <Globe2 className="h-3.5 w-3.5 text-indigo-300" />
          <span>Default Explanation Language</span>
        </label>
        <select
          id="default-language"
          value={settings.language}
          onChange={(e) => {
            const lang = e.target.value as LanguageOption;
            void applyPartial(
              { language: lang },
              `Language: ${LANGUAGE_LABELS[lang]}`,
            );
          }}
          className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px] font-medium text-slate-100"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt} value={opt} className="bg-[#131A2A] text-slate-100">
              {LANGUAGE_LABELS[opt]}
            </option>
          ))}
        </select>
      </div>

      {/* Appearance */}
      <div className="glass-card space-y-3 rounded-xl p-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Palette className="h-3.5 w-3.5 accent-text" />
            <span>Theme Accent</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {ACCENT_OPTIONS.map((opt) => {
              const active = settings.accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void applyPartial({ accent: opt.id })}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2 transition-all ${
                    active
                      ? 'accent-pill-active'
                      : 'border-white/[0.08] bg-white/[0.03] hover:border-white/20'
                  }`}
                >
                  <span
                    className={`h-4 w-full rounded-full bg-gradient-to-r ${opt.swatch}`}
                  />
                  <span className="text-[10px] font-semibold text-slate-200">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-white/[0.08] pt-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Sparkles className="h-3.5 w-3.5 accent-text" />
            <span>Glass Finish</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {GLASS_OPTIONS.map((opt) => {
              const active = settings.glassStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    void applyPartial(
                      { glassStyle: opt.id },
                      `Glass finish: ${opt.label}`,
                    )
                  }
                  className={`rounded-xl border px-2 py-2 text-center transition-all ${
                    active
                      ? 'accent-pill-active'
                      : 'glass-chip text-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-100">
                    {opt.label}
                  </div>
                  <div className="text-[9px] text-slate-300/75">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-white/[0.08] pt-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Type className="h-3.5 w-3.5 accent-text" />
            <span>Reading Text Size</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {DENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => void applyPartial({ density: opt.id })}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-all ${
                  settings.density === opt.id
                    ? 'accent-pill-active'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Shortcut + Stats */}
      <div className="glass-card space-y-2.5 rounded-xl p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Keyboard className="h-3.5 w-3.5 accent-text" />
            <span>Quick Shortcut</span>
          </div>
          <button
            type="button"
            onClick={openChromeShortcuts}
            className="accent-text text-[10.5px] font-medium hover:underline"
          >
            Customize
          </button>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 py-2 text-[11px]">
          <span className="text-slate-300">Toggle SideLens AI</span>
          <kbd className="rounded border border-white/15 bg-black/40 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-100">
            Alt+Shift+S
          </kbd>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] py-2">
            <div className="text-sm font-bold tabular-nums text-slate-100">
              {stats.chats}
            </div>
            <div className="text-[9.5px] text-slate-400">Chats</div>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] py-2">
            <div className="text-sm font-bold tabular-nums text-slate-100">
              {stats.snaps}
            </div>
            <div className="text-[9.5px] text-slate-400">Snaps</div>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] py-2">
            <div className="text-sm font-bold tabular-nums text-slate-100">
              {stats.studio}
            </div>
            <div className="text-[9.5px] text-slate-400">Studio</div>
          </div>
        </div>

        {totalActions > 0 && (
          <button
            type="button"
            onClick={() => void onClearHistoryAndStats()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] py-1.5 text-[10.5px] font-medium text-slate-400 transition-colors hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear Chat, History & Stats</span>
          </button>
        )}
      </div>

      {/* Privacy footer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 accent-text" />
        <p className="text-[10.5px] leading-relaxed text-slate-400">
          Your API key, chat history, prompts, and preferences stay strictly inside{' '}
          <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[10px] accent-text">
            chrome.storage.local
          </code>{' '}
          on this device. Requests go directly to the official Google Gemini API.
        </p>
      </div>

      <div className="pb-1 text-center text-[10px] text-slate-500">
        SideLens AI v1.0.0 • See, Understand, Translate & Polish
      </div>
    </div>
  );
};
