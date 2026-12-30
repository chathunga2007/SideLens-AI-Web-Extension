export type LanguageOption = 'English' | 'Sinhala' | 'Singlish';

export type GeminiModelId =
  | 'gemini-2.5-flash'
  | 'gemini-2.5-flash-lite'
  | 'gemini-2.5-pro';

export type ThemeAccent = 'cyan' | 'emerald' | 'violet';

export type GlassStyle = 'obsidian' | 'frosted' | 'crystal';

export type TextDensity = 'compact' | 'comfortable' | 'spacious';

export type MicLanguage = 'en-US' | 'si-LK';

export type TabId = 'chat' | 'vision' | 'polisher' | 'settings';

export type StudioMode = 'translate' | 'polish' | 'reply';

export type TranslationStyle = 'Natural' | 'Formal' | 'Casual';

export type PolishTone =
  | 'Professional'
  | 'Friendly/Casual'
  | 'Formal Email'
  | 'Short & Punchy'
  | 'Confident'
  | 'Grammar Fix Only';

export type ReplyIntent =
  | 'Accept / Agree'
  | 'Polite Decline'
  | 'Ask for Details'
  | 'Quick Acknowledge'
  | 'Follow Up'
  | 'Custom';

export type ContextMenuAction =
  | 'explain'
  | 'translate-sinhala'
  | 'translate-singlish'
  | 'polish-english'
  | 'summarize'
  | 'fix-grammar';

export interface PageContext {
  title: string;
  url: string;
  text: string;
  wordCount?: number;
  capturedAt: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  /** Optional highlighted snippet quoted with this message */
  quote?: string;
  /** Optional action badge (e.g. Translate → Sinhala) */
  actionLabel?: string;
  /** Optional page title context active when sent */
  contextTitle?: string;
  /** Optional image thumbnail preview when sent from Snap Vision */
  imagePreviewUrl?: string;
  isError?: boolean;
}

export interface StudioHistoryItem {
  id: string;
  mode: StudioMode;
  meta: string;
  input: string;
  output: string;
  timestamp: number;
}

export interface PromptTemplate {
  id: string;
  title: string;
  prompt: string;
  category: 'Page' | 'Code' | 'Writing' | 'Custom';
  isCustom?: boolean;
}

export interface UsageStats {
  chats: number;
  snaps: number;
  studio: number;
}

export interface CropSelection {
  x: number;
  y: number;
  width: number;
  height: number;
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface PendingExplainPayload {
  id: string;
  action: ContextMenuAction;
  text: string;
  url?: string;
  title?: string;
  timestamp: number;
}

export interface PendingCapturePayload {
  id: string;
  dataUrl: string;
  selection: CropSelection;
  url?: string;
  title?: string;
  timestamp: number;
}

export interface CapturedImage {
  dataUrl: string;
  width: number;
  height: number;
  mode: 'area' | 'full' | 'upload';
  sourceTitle?: string;
  sourceUrl?: string;
  timestamp: number;
}

export interface AppSettings {
  apiKey: string;
  language: LanguageOption;
  model: GeminiModelId;
  accent: ThemeAccent;
  glassStyle: GlassStyle;
  density: TextDensity;
  /** Preferred speechSynthesis voice URI / name (empty = auto) */
  voiceName: string;
  /** Playback rate between 0.75 and 2.0 */
  speechRate: number;
  /** Automatically read new AI replies aloud */
  autoSpeak: boolean;
  /** Default speech recognition language for mic button */
  micLanguage: MicLanguage;
}

/** Messages sent from Side Panel / Background to Content Script */
export type ContentScriptMessage =
  | { type: 'GET_PAGE_CONTENT' }
  | { type: 'START_AREA_CAPTURE' }
  | { type: 'CANCEL_AREA_CAPTURE' };

/** Messages sent to Background Script */
export type BackgroundMessage =
  | { type: 'CAPTURE_VISIBLE_TAB'; windowId?: number }
  | { type: 'AREA_CAPTURE_SELECTED'; selection: CropSelection }
  | { type: 'AREA_CAPTURE_CANCELLED' };

/** Messages broadcast to Side Panel */
export type SidePanelEventMessage =
  | { type: 'EXPLAIN_SELECTION'; payload: PendingExplainPayload }
  | { type: 'AREA_CAPTURE_READY'; payload: PendingCapturePayload }
  | { type: 'AREA_CAPTURE_CANCELLED' };

export interface PageContentResponse {
  ok: true;
  title: string;
  url: string;
  text: string;
}

export interface CaptureVisibleTabResponse {
  ok: boolean;
  dataUrl?: string;
  error?: string;
}

export interface SimpleOkResponse {
  ok: boolean;
  error?: string;
}

export const LANGUAGE_LABELS: Record<LanguageOption, string> = {
  English: 'English',
  Sinhala: 'Sinhala (සිංහල)',
  Singlish: 'Singlish',
};

export const LANGUAGE_SHORT_LABELS: Record<LanguageOption, string> = {
  English: 'EN',
  Sinhala: 'සිං',
  Singlish: 'SL',
};

export const SPEECH_RATES: ReadonlyArray<number> = [
  0.75, 1.0, 1.25, 1.5, 1.75, 2.0,
];

export const MODEL_OPTIONS: ReadonlyArray<{
  id: GeminiModelId;
  label: string;
  badge: string;
  desc: string;
}> = [
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    badge: 'Recommended',
    desc: 'Best balance of speed, Sinhala accuracy & reasoning.',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash-Lite',
    badge: 'Fastest',
    desc: 'Ultra-low latency for quick translations & polish.',
  },
  {
    id: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    badge: 'Deep Think',
    desc: 'Maximum intelligence for complex code & long pages.',
  },
];

export const CONTEXT_ACTION_META: Record<
  ContextMenuAction,
  { menuTitle: string; badge: string; userPrompt: string }
> = {
  explain: {
    menuTitle: 'Explain Selection',
    badge: 'Explain',
    userPrompt: 'Explain this highlighted text clearly.',
  },
  'translate-sinhala': {
    menuTitle: 'Translate to Sinhala (සිංහල)',
    badge: '→ සිංහල',
    userPrompt: 'Translate this text into natural Sinhala (සිංහල).',
  },
  'translate-singlish': {
    menuTitle: 'Translate to Singlish',
    badge: '→ Singlish',
    userPrompt: 'Translate this text into clear, natural Singlish.',
  },
  'polish-english': {
    menuTitle: 'Polish to English',
    badge: '→ English',
    userPrompt: 'Convert and polish this into natural, professional English.',
  },
  summarize: {
    menuTitle: 'Summarize Selection',
    badge: 'Summarize',
    userPrompt: 'Summarize the key points of this highlighted text.',
  },
  'fix-grammar': {
    menuTitle: 'Fix Grammar & Spelling',
    badge: 'Grammar Fix',
    userPrompt: 'Fix grammar, spelling, and clarity without changing meaning.',
  },
};

export const BUILT_IN_PROMPTS: ReadonlyArray<PromptTemplate> = [
  {
    id: 'builtin-eli5-si',
    title: 'ELI5 in සිංහල',
    category: 'Page',
    prompt:
      'Explain this page or topic like I am 10 years old, using clear, simple Sinhala (සිංහල) and a relatable example.',
  },
  {
    id: 'builtin-bugs',
    title: 'Find Bugs & Optimize',
    category: 'Code',
    prompt:
      'Review the code on this page for potential bugs, edge cases, security issues, and performance improvements. Give fixed code snippets.',
  },
  {
    id: 'builtin-line-by-line',
    title: 'Explain Code Step-by-Step',
    category: 'Code',
    prompt:
      'Explain the code shown on this page step by step clearly so I can understand every important line.',
  },
  {
    id: 'builtin-linkedin',
    title: 'Turn into LinkedIn Post',
    category: 'Writing',
    prompt:
      'Turn the main insight from this page into an engaging, authentic LinkedIn post with a strong hook and clean spacing.',
  },
  {
    id: 'builtin-json',
    title: 'Extract Key Data as JSON',
    category: 'Code',
    prompt:
      'Extract the structured facts, items, or table data from this page into clean, valid JSON.',
  },
  {
    id: 'builtin-tldr-en',
    title: '3-Bullet TL;DR',
    category: 'Page',
    prompt: 'Give me an ultra-crisp 3-bullet TL;DR of this page — nothing extra.',
  },
];

export const STORAGE_KEYS = {
  API_KEY: 'gemini_api_key',
  LANGUAGE: 'default_language',
  MODEL: 'gemini_model',
  ACCENT: 'ui_accent',
  GLASS_STYLE: 'ui_glass_style',
  DENSITY: 'ui_density',
  VOICE_NAME: 'voice_name',
  SPEECH_RATE: 'speech_rate',
  AUTO_SPEAK: 'auto_speak',
  MIC_LANGUAGE: 'mic_language',
  CHAT_HISTORY: 'sidelens_chat_history',
  STUDIO_HISTORY: 'sidelens_studio_history',
  CUSTOM_PROMPTS: 'sidelens_custom_prompts',
  USAGE_STATS: 'sidelens_usage_stats',
  PENDING_EXPLAIN: 'sidelens_pending_explain',
  PENDING_CAPTURE: 'sidelens_pending_capture',
} as const;
