import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  Wifi,
} from 'lucide-react';
import { GeminiError, testGeminiConnection } from '../../../utils/gemini';
import { saveSettings } from '../../../utils/storage';
import {
  LANGUAGE_LABELS,
  type AppSettings,
  type LanguageOption,
} from '../../../utils/types';

interface SettingsTabProps {
  settings: AppSettings;
  onSettingsSaved: (next: AppSettings) => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const LANGUAGE_OPTIONS: LanguageOption[] = ['English', 'Sinhala', 'Singlish'];

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  onSettingsSaved,
  onNotify,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState(settings.apiKey);
  const [language, setLanguage] = useState<LanguageOption>(settings.language);
  const [showKey, setShowKey] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testStatus, setTestStatus] = useState<{
    kind: 'ok' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    setApiKeyInput(settings.apiKey);
    setLanguage(settings.language);
  }, [settings.apiKey, settings.language]);

  const isConfigured = settings.apiKey.trim().length > 0;
  const hasUnsavedChanges =
    apiKeyInput.trim() !== settings.apiKey.trim() || language !== settings.language;

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setIsSaving(true);
    setTestStatus(null);
    const next: AppSettings = {
      apiKey: apiKeyInput.trim(),
      language,
    };
    try {
      await saveSettings(next);
      onSettingsSaved(next);
      onNotify(
        'success',
        next.apiKey
          ? 'Settings saved locally.'
          : 'Settings saved (API key cleared).',
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save settings.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleLanguageChange = async (nextLang: LanguageOption) => {
    setLanguage(nextLang);
    const next: AppSettings = {
      apiKey: settings.apiKey,
      language: nextLang,
    };
    try {
      await saveSettings(next);
      onSettingsSaved(next);
      onNotify('success', `Default language: ${LANGUAGE_LABELS[nextLang]}`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to update language.',
      );
    }
  };

  const handleClearKey = async () => {
    setApiKeyInput('');
    setTestStatus(null);
    const next: AppSettings = { apiKey: '', language };
    try {
      await saveSettings(next);
      onSettingsSaved(next);
      onNotify('info', 'API key removed from local storage.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to clear API key.',
      );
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
      await testGeminiConnection(keyToTest);
      setTestStatus({
        kind: 'ok',
        message: 'Connected to Gemini 2.5 Flash successfully!',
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

  return (
    <form
      onSubmit={handleSave}
      className="slim-scroll flex h-full flex-col gap-3 overflow-y-auto px-3 py-3"
    >
      {/* Status Indicator */}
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
              {isConfigured ? 'API Key Configured' : 'API Key Not Configured'}
            </div>
            <div className="text-[10.5px] text-slate-400">
              Model: <span className="font-mono text-slate-300">gemini-2.5-flash</span>
            </div>
          </div>
        </div>
        {isConfigured && (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
        )}
      </div>

      {/* API Key card */}
      <div className="glass-card space-y-2.5 rounded-xl p-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="gemini-api-key"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-100"
          >
            <KeyRound className="h-3.5 w-3.5 text-cyan-300" />
            <span>Gemini API Key</span>
          </label>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10.5px] font-medium text-cyan-300 hover:text-cyan-200 hover:underline"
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
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-3 py-2 text-xs font-bold text-slate-950 transition-all hover:brightness-110 disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{hasUnsavedChanges ? 'Save Changes' : 'Save API Key'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={isTesting || !apiKeyInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/40 hover:bg-cyan-500/10 hover:text-cyan-100 disabled:opacity-45"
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
              onClick={() => void handleClearKey()}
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
      </div>

      {/* Language preference card */}
      <div className="glass-card space-y-2 rounded-xl p-3">
        <label
          htmlFor="default-language"
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-100"
        >
          <Globe2 className="h-3.5 w-3.5 text-indigo-300" />
          <span>Default Explanation Language</span>
        </label>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Used for Chat replies, Highlight-to-Explain, and Snap Vision analysis.
        </p>
        <select
          id="default-language"
          value={language}
          onChange={(e) => void handleLanguageChange(e.target.value as LanguageOption)}
          className="glass-input w-full rounded-xl px-3 py-2.5 text-[12.5px] font-medium text-slate-100"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt} value={opt} className="bg-[#131A2A] text-slate-100">
              {LANGUAGE_LABELS[opt]}
            </option>
          ))}
        </select>
      </div>

      {/* Privacy notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
        <div className="space-y-1 text-[11px] leading-relaxed text-slate-400">
          <p className="font-semibold text-slate-200">Stored Locally & Private</p>
          <p>
            Your API key is saved only inside{' '}
            <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[10.5px] text-cyan-200">
              chrome.storage.local
            </code>{' '}
            on this device and is never sent to any third-party server other than
            the official Google Gemini API.
          </p>
        </div>
      </div>

      {/* Brand footer */}
      <div className="mt-auto pt-2 text-center text-[10.5px] text-slate-500">
        SideLens AI v1.0.0 • See, Understand & Polish Anything on the Web.
      </div>
    </form>
  );
};
