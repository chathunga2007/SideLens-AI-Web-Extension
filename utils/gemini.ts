import { getSettings } from './storage';
import type {
  ContextMenuAction,
  GeminiModelId,
  LanguageOption,
  PageContext,
  PolishTone,
  ReplyIntent,
  TranslationStyle,
} from './types';

/**
 * Gemini API transport configuration.
 * To swap to a backend proxy later, set `proxyUrl` (e.g. "https://api.example.com/gemini")
 * and leave UI components completely untouched.
 */
const GEMINI_CONFIG = {
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
  proxyUrl: null as string | null,
} as const;

interface GeminiTextPart {
  text: string;
  thought?: boolean;
}

interface GeminiInlineDataPart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

type GeminiPart = GeminiTextPart | GeminiInlineDataPart;

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

interface GeminiRequestBody {
  systemInstruction?: {
    parts: GeminiTextPart[];
  };
  contents: GeminiContent[];
  generationConfig?: {
    temperature?: number;
    maxOutputTokens?: number;
  };
}

interface GeminiCandidate {
  content?: {
    parts?: GeminiTextPart[];
  };
  finishReason?: string;
}

interface GeminiResponseBody {
  candidates?: GeminiCandidate[];
  promptFeedback?: {
    blockReason?: string;
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export class GeminiError extends Error {
  public readonly code:
    | 'MISSING_API_KEY'
    | 'INVALID_API_KEY'
    | 'RATE_LIMIT'
    | 'NETWORK'
    | 'BLOCKED'
    | 'API_ERROR'
    | 'EMPTY_RESPONSE';

  constructor(code: GeminiError['code'], message: string) {
    super(message);
    this.name = 'GeminiError';
    this.code = code;
  }
}

export interface GenerateOptions {
  prompt: string;
  systemInstruction?: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
  imageDataUrl?: string;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
  apiKeyOverride?: string;
  modelOverride?: GeminiModelId;
}

export function buildLanguageInstruction(language: LanguageOption): string {
  switch (language) {
    case 'Sinhala':
      return 'Respond in natural, clear Sinhala script (සිංහල). Keep technical terms, code snippets, or proper nouns in English where helpful for clarity.';
    case 'Singlish':
      return 'Respond in clear, natural Sri Lankan Singlish (Sinhala written in English letters, friendly and easy to understand). Keep code snippets and technical terms intact.';
    case 'English':
    default:
      return 'Respond in clear, concise, easy-to-understand English.';
  }
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = /^data:([^;,]+);base64,(.+)$/s.exec(dataUrl.trim());
  const mimeType = match?.[1];
  const data = match?.[2];
  if (!mimeType || !data) {
    throw new GeminiError(
      'API_ERROR',
      'Invalid image data format. Please recapture or re-upload the image.',
    );
  }
  return { mimeType, data };
}

function buildEndpoint(model: GeminiModelId): string {
  if (GEMINI_CONFIG.proxyUrl) {
    return GEMINI_CONFIG.proxyUrl;
  }
  return `${GEMINI_CONFIG.baseUrl}/${model}:generateContent`;
}

function extractText(data: GeminiResponseBody): string {
  const blockReason = data.promptFeedback?.blockReason;
  if (blockReason) {
    throw new GeminiError(
      'BLOCKED',
      `Response was blocked by safety filters (${blockReason}). Try rephrasing your request.`,
    );
  }

  const candidate = data.candidates?.[0];
  if (!candidate) {
    throw new GeminiError(
      'EMPTY_RESPONSE',
      'Gemini returned no response. Please try again.',
    );
  }

  if (candidate.finishReason === 'SAFETY') {
    throw new GeminiError(
      'BLOCKED',
      'This content could not be processed due to safety filters.',
    );
  }

  const parts = candidate.content?.parts ?? [];
  const text = parts
    .filter(
      (part): part is GeminiTextPart =>
        typeof part.text === 'string' && !part.thought,
    )
    .map((part) => part.text)
    .join('')
    .trim();

  if (!text) {
    throw new GeminiError(
      'EMPTY_RESPONSE',
      'Gemini returned an empty response. Please try again.',
    );
  }

  return text;
}

function mapHttpError(status: number, rawMessage?: string): GeminiError {
  if (status === 401 || status === 403) {
    return new GeminiError(
      'INVALID_API_KEY',
      'Your Gemini API key was rejected. Please verify it in Settings.',
    );
  }
  if (status === 400 && rawMessage?.toLowerCase().includes('api key')) {
    return new GeminiError(
      'INVALID_API_KEY',
      'Invalid Gemini API key. Please check your key in Settings.',
    );
  }
  if (status === 429) {
    return new GeminiError(
      'RATE_LIMIT',
      'Rate limit reached for Gemini API. Wait a few seconds or switch to Flash-Lite in Settings.',
    );
  }
  if (status === 404) {
    return new GeminiError(
      'API_ERROR',
      rawMessage || 'Selected model is unavailable. Try switching models in Settings.',
    );
  }
  return new GeminiError(
    'API_ERROR',
    rawMessage || `Gemini API request failed (HTTP ${status}).`,
  );
}

export async function generateContent(options: GenerateOptions): Promise<{
  text: string;
  language: LanguageOption;
  model: GeminiModelId;
}> {
  const settings = await getSettings();
  const apiKey = (options.apiKeyOverride ?? settings.apiKey).trim();
  const model = options.modelOverride ?? settings.model;

  if (!GEMINI_CONFIG.proxyUrl && !apiKey) {
    throw new GeminiError(
      'MISSING_API_KEY',
      'Gemini API key not configured. Open the Settings tab to add your key.',
    );
  }

  const contents: GeminiContent[] = [];

  if (options.history?.length) {
    for (const item of options.history) {
      contents.push({
        role: item.role,
        parts: [{ text: item.text }],
      });
    }
  }

  const userParts: GeminiPart[] = [];
  if (options.imageDataUrl) {
    const { mimeType, data } = parseDataUrl(options.imageDataUrl);
    userParts.push({ inlineData: { mimeType, data } });
  }
  userParts.push({ text: options.prompt });

  contents.push({
    role: 'user',
    parts: userParts,
  });

  const body: GeminiRequestBody = {
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.5,
      maxOutputTokens: options.maxOutputTokens ?? 4096,
    },
  };

  if (options.systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (!GEMINI_CONFIG.proxyUrl && apiKey) {
    headers['x-goog-api-key'] = apiKey;
  }

  let response: Response;
  try {
    response = await fetch(buildEndpoint(model), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new GeminiError(
      'NETWORK',
      'Network error while contacting Gemini API. Check your internet connection.',
    );
  }

  let parsed: GeminiResponseBody = {};
  try {
    parsed = (await response.json()) as GeminiResponseBody;
  } catch {
    if (!response.ok) {
      throw mapHttpError(response.status);
    }
    throw new GeminiError('API_ERROR', 'Failed to parse Gemini API response.');
  }

  if (!response.ok) {
    throw mapHttpError(response.status, parsed.error?.message);
  }

  return {
    text: extractText(parsed),
    language: settings.language,
    model,
  };
}

export async function askChatWithContext(params: {
  prompt: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  pageContext?: PageContext | null;
  languageOverride?: LanguageOption;
  signal?: AbortSignal;
}): Promise<string> {
  const settings = await getSettings();
  const language = params.languageOverride ?? settings.language;

  const systemParts = [
    'You are SideLens AI, a sharp, accurate, and helpful browser side-panel assistant.',
    buildLanguageInstruction(language),
    'Use clean, compact Markdown (short headings, bullet points, or code blocks with language tags) optimized for a narrow side panel.',
  ];

  if (params.pageContext) {
    systemParts.push(
      `The user has attached the following webpage as context. Ground your answers in it when relevant, and say clearly if something is not mentioned on the page.\n\n` +
        `Page Title: ${params.pageContext.title}\n` +
        `Page URL: ${params.pageContext.url}\n` +
        `--- PAGE CONTENT ---\n${params.pageContext.text}\n--- END PAGE CONTENT ---`,
    );
  }

  const { text } = await generateContent({
    prompt: params.prompt,
    systemInstruction: systemParts.join('\n\n'),
    history: params.history.slice(-12),
    temperature: 0.5,
    signal: params.signal,
  });

  return text;
}

export async function runContextMenuAction(params: {
  action: ContextMenuAction;
  selectedText: string;
  pageTitle?: string;
  pageUrl?: string;
  signal?: AbortSignal;
}): Promise<{ text: string; language: LanguageOption }> {
  const settings = await getSettings();
  const sourceLine =
    params.pageTitle || params.pageUrl
      ? `\n\nSource: ${params.pageTitle ?? 'Webpage'}${params.pageUrl ? ` (${params.pageUrl})` : ''}`
      : '';

  let systemInstruction: string;
  let prompt: string;
  let temperature = 0.35;

  switch (params.action) {
    case 'translate-sinhala':
      systemInstruction =
        'You are an expert English/Singlish-to-Sinhala translator. Translate the user text accurately into natural, fluent Sinhala Unicode (සිංහල). Preserve code blocks, URLs, and technical names in English when appropriate. Return the clean translation first; add a brief 1-line note only if an idiom needs clarification.';
      prompt = `Translate this text into natural Sinhala (සිංහල):\n\n"""\n${params.selectedText}\n"""`;
      temperature = 0.25;
      break;
    case 'translate-singlish':
      systemInstruction =
        'You are an expert English/Sinhala-to-Sri-Lankan-Singlish translator. Translate into natural, readable Singlish (Sinhala written in Latin letters) that sounds like how Sri Lankans actually speak and text. Preserve code and technical names. Keep it clean and concise.';
      prompt = `Translate this text into natural Singlish:\n\n"""\n${params.selectedText}\n"""`;
      temperature = 0.3;
      break;
    case 'polish-english':
      systemInstruction =
        'You are an expert Sri Lankan Singlish/Sinhala-to-English writing assistant. Convert the text into clear, natural, polished professional English. Return ONLY the polished text without extra chatter.';
      prompt = params.selectedText;
      temperature = 0.25;
      break;
    case 'summarize':
      systemInstruction = [
        'You are SideLens AI, a concise summarizer.',
        buildLanguageInstruction(settings.language),
        'Summarize using crisp bullet points highlighting only the key facts.',
      ].join('\n\n');
      prompt = `Summarize this text concisely:\n\n"""\n${params.selectedText}\n"""${sourceLine}`;
      break;
    case 'fix-grammar':
      systemInstruction =
        'You are an expert editor. Fix grammar, spelling, punctuation, and clarity while keeping the original language and meaning. Return the corrected version clearly, followed by a brief bullet list of major fixes if there were notable issues.';
      prompt = `Fix grammar and spelling:\n\n"""\n${params.selectedText}\n"""`;
      temperature = 0.2;
      break;
    case 'explain':
    default:
      systemInstruction = [
        'You are SideLens AI, a helpful browser assistant specializing in explaining selected web text clearly and concisely.',
        buildLanguageInstruction(settings.language),
        'Give a crisp explanation, define difficult jargon or concepts, and include a quick example or bullet points only when helpful.',
      ].join('\n\n');
      prompt = `Explain the following selected text clearly:\n\n"""\n${params.selectedText}\n"""${sourceLine}`;
      temperature = 0.4;
      break;
  }

  const { text, language } = await generateContent({
    prompt,
    systemInstruction,
    temperature,
    signal: params.signal,
  });

  return { text, language };
}

export async function analyzeScreenshot(params: {
  imageDataUrl: string;
  prompt?: string;
  signal?: AbortSignal;
}): Promise<string> {
  const settings = await getSettings();
  const userPrompt =
    params.prompt?.trim() ||
    'Explain what is shown in this image clearly and concisely.';

  const systemInstruction = [
    'You are SideLens AI Vision, an expert visual analysis assistant inside a browser side panel.',
    buildLanguageInstruction(settings.language),
    'Be accurate with visible text, UI elements, code, diagrams, errors, or math. Format responses with compact Markdown (including language-tagged code blocks) for easy reading in a narrow panel.',
  ].join('\n\n');

  const { text } = await generateContent({
    prompt: userPrompt,
    imageDataUrl: params.imageDataUrl,
    systemInstruction,
    temperature: 0.35,
    signal: params.signal,
  });

  return text;
}

const TONE_GUIDANCE: Record<PolishTone, string> = {
  Professional:
    'Polished, confident, workplace-ready English suitable for Slack, Teams, Jira, or client messages. Natural and direct.',
  'Friendly/Casual':
    'Warm, natural, relaxed everyday English suitable for teammates, friends, or casual chats.',
  'Formal Email':
    'Courteous, well-structured formal business English suitable for an executive or external email (include greeting/sign-off only if the input calls for a full email).',
  'Short & Punchy':
    'Ultra-concise, clear, direct English. Strip fluff while preserving the exact meaning — ideal for chat apps.',
  Confident:
    'Assertive, clear, executive-level English that commands respect without sounding rude or arrogant.',
  'Grammar Fix Only':
    'Fix only grammar, spelling, punctuation, and awkward phrasing while preserving the original meaning and voice as closely as possible. If the input is Singlish or Sinhala, translate naturally into clean English with minimal embellishment.',
};

export async function polishToEnglish(params: {
  input: string;
  tone: PolishTone;
  signal?: AbortSignal;
}): Promise<string> {
  const systemInstruction = [
    'You are an expert Sri Lankan Singlish and Sinhala-to-English writing assistant.',
    'The user will provide text written in Singlish (Sinhala written in Latin letters), Sinhala Unicode script (සිංහල), mixed Singlish/English, or rough English.',
    'Understand Sri Lankan colloquial expressions, idioms, particles (e.g., machan, ban, neda, ne, poddak, hariyata, wade, awul, patta, ela, supiri), and context accurately.',
    `Rewrite it into natural, idiomatic English matching this tone: ${params.tone} — ${TONE_GUIDANCE[params.tone]}`,
    'CRITICAL: Return ONLY the final polished English text. Do NOT include introductions, explanations, quotation marks, markdown fences, labels, or extra chatter.',
  ].join('\n\n');

  const { text } = await generateContent({
    prompt: params.input,
    systemInstruction,
    temperature: 0.25,
    maxOutputTokens: 2048,
    signal: params.signal,
  });

  return text.trim();
}

export async function translateText(params: {
  input: string;
  from: LanguageOption | 'Auto';
  to: LanguageOption;
  style: TranslationStyle;
  signal?: AbortSignal;
}): Promise<string> {
  const targetDesc =
    params.to === 'Sinhala'
      ? 'natural, fluent Sinhala Unicode script (සිංහල)'
      : params.to === 'Singlish'
        ? 'natural, readable Sri Lankan Singlish (Sinhala written in Latin/English letters, matching how Sri Lankans naturally speak and text)'
        : 'natural, idiomatic English';

  const styleDesc =
    params.style === 'Formal'
      ? 'Use polite, respectful, formal wording (e.g. ඔබ / ඔබතුමා register in Sinhala).'
      : params.style === 'Casual'
        ? 'Use warm, everyday conversational wording suitable for friends/chats.'
        : 'Use balanced, natural everyday phrasing accurate to the context.';

  const systemInstruction = [
    'You are an elite Sri Lankan trilingual translator specializing in English, Sinhala Unicode (සිංහල), and Singlish.',
    `Translate the user's text from ${params.from === 'Auto' ? 'the detected language' : params.from} into ${targetDesc}.`,
    styleDesc,
    'Preserve formatting, line breaks, emojis, URLs, code snippets, and proper nouns naturally.',
    'CRITICAL: Return ONLY the final translated text. Do NOT include explanations, pronunciation notes, quotation marks, labels, or extra chatter.',
  ].join('\n\n');

  const { text } = await generateContent({
    prompt: params.input,
    systemInstruction,
    temperature: 0.25,
    maxOutputTokens: 3072,
    signal: params.signal,
  });

  return text.trim();
}

export async function generateSmartReply(params: {
  incomingMessage: string;
  intent: ReplyIntent;
  customNote?: string;
  tone: PolishTone;
  language: LanguageOption;
  signal?: AbortSignal;
}): Promise<string> {
  const intentInstruction =
    params.intent === 'Custom' && params.customNote?.trim()
      ? `User's specific reply instructions (may be in Singlish, Sinhala, or English): ${params.customNote.trim()}`
      : `Reply intent: ${params.intent}${params.customNote?.trim() ? ` — Extra details: ${params.customNote.trim()}` : ''}`;

  const langDesc =
    params.language === 'Sinhala'
      ? 'Sinhala Unicode script (සිංහල)'
      : params.language === 'Singlish'
        ? 'natural Sri Lankan Singlish'
        : 'natural, idiomatic English';

  const systemInstruction = [
    'You are SideLens AI, an expert communication assistant.',
    'Draft a crisp, ready-to-send reply to the received message provided by the user.',
    intentInstruction,
    `Tone: ${params.tone} — ${TONE_GUIDANCE[params.tone]}`,
    `Language: Write the reply in ${langDesc}.`,
    'CRITICAL: Return ONLY the ready-to-send reply text without quotes, labels, or commentary.',
  ].join('\n\n');

  const { text } = await generateContent({
    prompt: `Received message:\n"""\n${params.incomingMessage}\n"""`,
    systemInstruction,
    temperature: 0.35,
    maxOutputTokens: 2048,
    signal: params.signal,
  });

  return text.trim();
}

export async function testGeminiConnection(
  apiKey: string,
  model?: GeminiModelId,
): Promise<string> {
  const { text } = await generateContent({
    prompt: 'Reply with exactly: "Connected!"',
    temperature: 0,
    maxOutputTokens: 64,
    apiKeyOverride: apiKey,
    modelOverride: model,
  });
  return text;
}
