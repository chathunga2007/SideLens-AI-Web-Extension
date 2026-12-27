export type LanguageOption = 'English' | 'Sinhala' | 'Singlish';

export type TabId = 'chat' | 'vision' | 'polisher' | 'settings';

export type PolishTone =
  | 'Professional'
  | 'Friendly/Casual'
  | 'Formal Email'
  | 'Grammar Fix Only';

export interface PageContext {
  title: string;
  url: string;
  text: string;
  capturedAt: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  /** Optional highlighted snippet quoted with this message */
  quote?: string;
  /** Optional page title context active when sent */
  contextTitle?: string;
  isError?: boolean;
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
  mode: 'area' | 'full';
  sourceTitle?: string;
  sourceUrl?: string;
  timestamp: number;
}

export interface AppSettings {
  apiKey: string;
  language: LanguageOption;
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

export const STORAGE_KEYS = {
  API_KEY: 'gemini_api_key',
  LANGUAGE: 'default_language',
  PENDING_EXPLAIN: 'sidelens_pending_explain',
  PENDING_CAPTURE: 'sidelens_pending_capture',
} as const;
