import {
  STORAGE_KEYS,
  type AppSettings,
  type ChatMessage,
  type ContextMenuAction,
  type GeminiModelId,
  type GlassStyle,
  type LanguageOption,
  type MicLanguage,
  type PendingCapturePayload,
  type PendingExplainPayload,
  type PromptTemplate,
  type StudioHistoryItem,
  type TextDensity,
  type ThemeAccent,
  type UsageStats,
} from './types';

const VALID_LANGUAGES: ReadonlySet<LanguageOption> = new Set([
  'English',
  'Sinhala',
  'Singlish',
]);

const VALID_MODELS: ReadonlySet<GeminiModelId> = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
]);

const VALID_ACCENTS: ReadonlySet<ThemeAccent> = new Set([
  'cyan',
  'emerald',
  'violet',
]);

const VALID_GLASS_STYLES: ReadonlySet<GlassStyle> = new Set([
  'obsidian',
  'frosted',
  'crystal',
]);

const VALID_DENSITIES: ReadonlySet<TextDensity> = new Set([
  'compact',
  'comfortable',
  'spacious',
]);

const VALID_MIC_LANGS: ReadonlySet<MicLanguage> = new Set(['en-US', 'si-LK']);

const VALID_CONTEXT_ACTIONS: ReadonlySet<ContextMenuAction> = new Set([
  'explain',
  'translate-sinhala',
  'translate-singlish',
  'polish-english',
  'summarize',
  'fix-grammar',
]);

const MAX_CHAT_HISTORY = 40;
const MAX_STUDIO_HISTORY = 12;

function normalizeLanguage(value: unknown): LanguageOption {
  if (typeof value === 'string' && VALID_LANGUAGES.has(value as LanguageOption)) {
    return value as LanguageOption;
  }
  return 'English';
}

function normalizeModel(value: unknown): GeminiModelId {
  if (typeof value === 'string' && VALID_MODELS.has(value as GeminiModelId)) {
    return value as GeminiModelId;
  }
  return 'gemini-2.5-flash';
}

function normalizeAccent(value: unknown): ThemeAccent {
  if (typeof value === 'string' && VALID_ACCENTS.has(value as ThemeAccent)) {
    return value as ThemeAccent;
  }
  return 'cyan';
}

function normalizeGlassStyle(value: unknown): GlassStyle {
  if (typeof value === 'string' && VALID_GLASS_STYLES.has(value as GlassStyle)) {
    return value as GlassStyle;
  }
  return 'frosted';
}

function normalizeDensity(value: unknown): TextDensity {
  if (typeof value === 'string' && VALID_DENSITIES.has(value as TextDensity)) {
    return value as TextDensity;
  }
  return 'comfortable';
}

function normalizeSpeechRate(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(2.0, Math.max(0.75, value));
  }
  return 1.0;
}

function normalizeMicLang(value: unknown): MicLanguage {
  if (typeof value === 'string' && VALID_MIC_LANGS.has(value as MicLanguage)) {
    return value as MicLanguage;
  }
  return 'en-US';
}

function normalizeContextAction(value: unknown): ContextMenuAction {
  if (
    typeof value === 'string' &&
    VALID_CONTEXT_ACTIONS.has(value as ContextMenuAction)
  ) {
    return value as ContextMenuAction;
  }
  return 'explain';
}

export async function getSettings(): Promise<AppSettings> {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.API_KEY,
    STORAGE_KEYS.LANGUAGE,
    STORAGE_KEYS.MODEL,
    STORAGE_KEYS.ACCENT,
    STORAGE_KEYS.GLASS_STYLE,
    STORAGE_KEYS.DENSITY,
    STORAGE_KEYS.VOICE_NAME,
    STORAGE_KEYS.SPEECH_RATE,
    STORAGE_KEYS.AUTO_SPEAK,
    STORAGE_KEYS.MIC_LANGUAGE,
  ]);
  const rawKey = result[STORAGE_KEYS.API_KEY];
  const rawVoice = result[STORAGE_KEYS.VOICE_NAME];
  return {
    apiKey: typeof rawKey === 'string' ? rawKey.trim() : '',
    language: normalizeLanguage(result[STORAGE_KEYS.LANGUAGE]),
    model: normalizeModel(result[STORAGE_KEYS.MODEL]),
    accent: normalizeAccent(result[STORAGE_KEYS.ACCENT]),
    glassStyle: normalizeGlassStyle(result[STORAGE_KEYS.GLASS_STYLE]),
    density: normalizeDensity(result[STORAGE_KEYS.DENSITY]),
    voiceName: typeof rawVoice === 'string' ? rawVoice : '',
    speechRate: normalizeSpeechRate(result[STORAGE_KEYS.SPEECH_RATE]),
    autoSpeak: Boolean(result[STORAGE_KEYS.AUTO_SPEAK]),
    micLanguage: normalizeMicLang(result[STORAGE_KEYS.MIC_LANGUAGE]),
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const cleanedKey = settings.apiKey.trim();
  await chrome.storage.local.set({
    [STORAGE_KEYS.LANGUAGE]: settings.language,
    [STORAGE_KEYS.MODEL]: settings.model,
    [STORAGE_KEYS.ACCENT]: settings.accent,
    [STORAGE_KEYS.GLASS_STYLE]: settings.glassStyle,
    [STORAGE_KEYS.DENSITY]: settings.density,
    [STORAGE_KEYS.VOICE_NAME]: settings.voiceName,
    [STORAGE_KEYS.SPEECH_RATE]: normalizeSpeechRate(settings.speechRate),
    [STORAGE_KEYS.AUTO_SPEAK]: settings.autoSpeak,
    [STORAGE_KEYS.MIC_LANGUAGE]: settings.micLanguage,
  });
  if (cleanedKey) {
    await chrome.storage.local.set({ [STORAGE_KEYS.API_KEY]: cleanedKey });
  } else {
    await chrome.storage.local.remove(STORAGE_KEYS.API_KEY);
  }
}

export async function getChatHistory(): Promise<ChatMessage[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.CHAT_HISTORY);
  const raw = result[STORAGE_KEYS.CHAT_HISTORY];
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is ChatMessage =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as ChatMessage).id === 'string' &&
      ((item as ChatMessage).role === 'user' ||
        (item as ChatMessage).role === 'assistant') &&
      typeof (item as ChatMessage).content === 'string',
  );
}

export async function saveChatHistory(messages: ChatMessage[]): Promise<void> {
  const pruned = messages.slice(-MAX_CHAT_HISTORY).map((msg) => {
    if (!msg.imagePreviewUrl) return msg;
    const { imagePreviewUrl: _omit, ...rest } = msg;
    return rest;
  });
  await chrome.storage.local.set({ [STORAGE_KEYS.CHAT_HISTORY]: pruned });
}

export async function clearChatHistory(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.CHAT_HISTORY);
}

export async function getStudioHistory(): Promise<StudioHistoryItem[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.STUDIO_HISTORY);
  const raw = result[STORAGE_KEYS.STUDIO_HISTORY];
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is StudioHistoryItem =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as StudioHistoryItem).id === 'string' &&
      typeof (item as StudioHistoryItem).output === 'string',
  );
}

export async function addStudioHistoryItem(
  item: StudioHistoryItem,
): Promise<StudioHistoryItem[]> {
  const current = await getStudioHistory();
  const next = [item, ...current.filter((entry) => entry.id !== item.id)].slice(
    0,
    MAX_STUDIO_HISTORY,
  );
  await chrome.storage.local.set({ [STORAGE_KEYS.STUDIO_HISTORY]: next });
  return next;
}

export async function clearStudioHistory(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.STUDIO_HISTORY);
}

export async function getCustomPrompts(): Promise<PromptTemplate[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.CUSTOM_PROMPTS);
  const raw = result[STORAGE_KEYS.CUSTOM_PROMPTS];
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is PromptTemplate =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as PromptTemplate).id === 'string' &&
      typeof (item as PromptTemplate).title === 'string' &&
      typeof (item as PromptTemplate).prompt === 'string',
  );
}

export async function saveCustomPrompts(
  prompts: PromptTemplate[],
): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.CUSTOM_PROMPTS]: prompts });
}

export async function getUsageStats(): Promise<UsageStats> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.USAGE_STATS);
  const raw = result[STORAGE_KEYS.USAGE_STATS] as Partial<UsageStats> | undefined;
  return {
    chats: typeof raw?.chats === 'number' ? raw.chats : 0,
    snaps: typeof raw?.snaps === 'number' ? raw.snaps : 0,
    studio: typeof raw?.studio === 'number' ? raw.studio : 0,
  };
}

export async function incrementUsageStat(
  key: keyof UsageStats,
): Promise<UsageStats> {
  const current = await getUsageStats();
  const next: UsageStats = { ...current, [key]: current[key] + 1 };
  await chrome.storage.local.set({ [STORAGE_KEYS.USAGE_STATS]: next });
  return next;
}

export async function clearHistoryAndStats(): Promise<void> {
  await chrome.storage.local.remove([
    STORAGE_KEYS.CHAT_HISTORY,
    STORAGE_KEYS.STUDIO_HISTORY,
    STORAGE_KEYS.USAGE_STATS,
  ]);
}

export async function getPendingExplain(): Promise<PendingExplainPayload | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.PENDING_EXPLAIN);
  const payload = result[STORAGE_KEYS.PENDING_EXPLAIN];
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Partial<PendingExplainPayload>;
  if (typeof candidate.id !== 'string' || typeof candidate.text !== 'string') {
    return null;
  }
  return {
    id: candidate.id,
    text: candidate.text,
    action: normalizeContextAction(candidate.action),
    url: candidate.url,
    title: candidate.title,
    timestamp:
      typeof candidate.timestamp === 'number' ? candidate.timestamp : Date.now(),
  };
}

export async function clearPendingExplain(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.PENDING_EXPLAIN);
}

export async function getPendingCapture(): Promise<PendingCapturePayload | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.PENDING_CAPTURE);
  const payload = result[STORAGE_KEYS.PENDING_CAPTURE];
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Partial<PendingCapturePayload>;
  if (
    typeof candidate.id !== 'string' ||
    typeof candidate.dataUrl !== 'string' ||
    !candidate.selection
  ) {
    return null;
  }
  return candidate as PendingCapturePayload;
}

export async function clearPendingCapture(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.PENDING_CAPTURE);
}

export function subscribeToSettings(
  callback: (settings: Partial<AppSettings>) => void,
): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ): void => {
    if (areaName !== 'local') return;
    const update: Partial<AppSettings> = {};
    if (STORAGE_KEYS.API_KEY in changes) {
      const next = changes[STORAGE_KEYS.API_KEY]?.newValue;
      update.apiKey = typeof next === 'string' ? next.trim() : '';
    }
    if (STORAGE_KEYS.LANGUAGE in changes) {
      update.language = normalizeLanguage(changes[STORAGE_KEYS.LANGUAGE]?.newValue);
    }
    if (STORAGE_KEYS.MODEL in changes) {
      update.model = normalizeModel(changes[STORAGE_KEYS.MODEL]?.newValue);
    }
    if (STORAGE_KEYS.ACCENT in changes) {
      update.accent = normalizeAccent(changes[STORAGE_KEYS.ACCENT]?.newValue);
    }
    if (STORAGE_KEYS.GLASS_STYLE in changes) {
      update.glassStyle = normalizeGlassStyle(changes[STORAGE_KEYS.GLASS_STYLE]?.newValue);
    }
    if (STORAGE_KEYS.DENSITY in changes) {
      update.density = normalizeDensity(changes[STORAGE_KEYS.DENSITY]?.newValue);
    }
    if (STORAGE_KEYS.VOICE_NAME in changes) {
      const next = changes[STORAGE_KEYS.VOICE_NAME]?.newValue;
      update.voiceName = typeof next === 'string' ? next : '';
    }
    if (STORAGE_KEYS.SPEECH_RATE in changes) {
      update.speechRate = normalizeSpeechRate(changes[STORAGE_KEYS.SPEECH_RATE]?.newValue);
    }
    if (STORAGE_KEYS.AUTO_SPEAK in changes) {
      update.autoSpeak = Boolean(changes[STORAGE_KEYS.AUTO_SPEAK]?.newValue);
    }
    if (STORAGE_KEYS.MIC_LANGUAGE in changes) {
      update.micLanguage = normalizeMicLang(changes[STORAGE_KEYS.MIC_LANGUAGE]?.newValue);
    }
    if (Object.keys(update).length > 0) {
      callback(update);
    }
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
