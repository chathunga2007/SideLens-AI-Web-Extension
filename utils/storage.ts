import {
  STORAGE_KEYS,
  type AppSettings,
  type LanguageOption,
  type PendingCapturePayload,
  type PendingExplainPayload,
} from './types';

const VALID_LANGUAGES: ReadonlySet<LanguageOption> = new Set([
  'English',
  'Sinhala',
  'Singlish',
]);

function normalizeLanguage(value: unknown): LanguageOption {
  if (typeof value === 'string' && VALID_LANGUAGES.has(value as LanguageOption)) {
    return value as LanguageOption;
  }
  return 'English';
}

export async function getApiKey(): Promise<string> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.API_KEY);
  const raw = result[STORAGE_KEYS.API_KEY];
  return typeof raw === 'string' ? raw.trim() : '';
}

export async function setApiKey(apiKey: string): Promise<void> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    await chrome.storage.local.remove(STORAGE_KEYS.API_KEY);
    return;
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.API_KEY]: cleaned });
}

export async function getDefaultLanguage(): Promise<LanguageOption> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.LANGUAGE);
  return normalizeLanguage(result[STORAGE_KEYS.LANGUAGE]);
}

export async function setDefaultLanguage(language: LanguageOption): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.LANGUAGE]: language });
}

export async function getSettings(): Promise<AppSettings> {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.API_KEY,
    STORAGE_KEYS.LANGUAGE,
  ]);
  const rawKey = result[STORAGE_KEYS.API_KEY];
  return {
    apiKey: typeof rawKey === 'string' ? rawKey.trim() : '',
    language: normalizeLanguage(result[STORAGE_KEYS.LANGUAGE]),
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const cleanedKey = settings.apiKey.trim();
  await chrome.storage.local.set({
    [STORAGE_KEYS.LANGUAGE]: settings.language,
  });
  if (cleanedKey) {
    await chrome.storage.local.set({ [STORAGE_KEYS.API_KEY]: cleanedKey });
  } else {
    await chrome.storage.local.remove(STORAGE_KEYS.API_KEY);
  }
}

export async function getPendingExplain(): Promise<PendingExplainPayload | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.PENDING_EXPLAIN);
  const payload = result[STORAGE_KEYS.PENDING_EXPLAIN];
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Partial<PendingExplainPayload>;
  if (typeof candidate.id !== 'string' || typeof candidate.text !== 'string') {
    return null;
  }
  return candidate as PendingExplainPayload;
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
    if (Object.keys(update).length > 0) {
      callback(update);
    }
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
