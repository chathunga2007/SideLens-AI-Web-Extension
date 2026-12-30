import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Command,
  Crop,
  Languages,
  MessageSquare,
  Palette,
  Settings as SettingsIcon,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  askChatWithContext,
  GeminiError,
  runContextMenuAction,
} from '../../utils/gemini';
import { cropScreenshot } from '../../utils/image';
import { speakWithOptions, stopSpeaking } from '../../utils/speech';
import {
  addStudioHistoryItem,
  clearChatHistory,
  clearHistoryAndStats,
  clearPendingCapture,
  clearPendingExplain,
  clearStudioHistory,
  getChatHistory,
  getCustomPrompts,
  getPendingCapture,
  getPendingExplain,
  getSettings,
  getStudioHistory,
  getUsageStats,
  incrementUsageStat,
  saveChatHistory,
  saveCustomPrompts,
  saveSettings,
  subscribeToSettings,
} from '../../utils/storage';
import {
  CONTEXT_ACTION_META,
  LANGUAGE_SHORT_LABELS,
  type AppSettings,
  type CapturedImage,
  type ChatMessage,
  type GlassStyle,
  type LanguageOption,
  type PageContext,
  type PendingCapturePayload,
  type PendingExplainPayload,
  type PromptTemplate,
  type SidePanelEventMessage,
  type StudioHistoryItem,
  type TabId,
  type ThemeAccent,
  type UsageStats,
} from '../../utils/types';
import { ChatTab } from './components/ChatTab';
import { CommandPalette, type CommandItem } from './components/CommandPalette';
import { PolisherTab } from './components/PolisherTab';
import { SettingsTab } from './components/SettingsTab';
import { SnapVisionTab } from './components/SnapVisionTab';
import { Toast, type ToastKind, type ToastMessage } from './components/Toast';
import { VoicePlayerBar } from './components/VoicePlayerBar';

const NAV_TABS: ReadonlyArray<{
  id: TabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'chat', label: 'Chat', Icon: MessageSquare },
  { id: 'vision', label: 'Snap Vision', Icon: Camera },
  { id: 'polisher', label: 'Studio', Icon: Languages },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
];

const LANG_CYCLE: LanguageOption[] = ['English', 'Sinhala', 'Singlish'];
const ACCENT_CYCLE: ThemeAccent[] = ['cyan', 'emerald', 'violet'];
const GLASS_CYCLE: GlassStyle[] = ['frosted', 'crystal', 'obsidian'];

const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  language: 'English',
  model: 'gemini-2.5-flash',
  accent: 'cyan',
  glassStyle: 'frosted',
  density: 'comfortable',
  voiceName: '',
  speechRate: 1.0,
  autoSpeak: false,
  micLanguage: 'en-US',
};

function createMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('chat');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [stats, setStats] = useState<UsageStats>({ chats: 0, snaps: 0, studio: 0 });
  const [customPrompts, setCustomPrompts] = useState<PromptTemplate[]>([]);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  settingsRef.current = settings;

  // Chat state (persisted)
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatHydrated, setChatHydrated] = useState(false);
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatAbortRef = useRef<AbortController | null>(null);

  // Vision state
  const [capturedImage, setCapturedImage] = useState<CapturedImage | null>(null);
  const [isSelectingArea, setIsSelectingArea] = useState(false);
  const [visionResult, setVisionResult] = useState('');

  // Studio state (Translator + Polisher + Smart Reply)
  const [studioHistory, setStudioHistory] = useState<StudioHistoryItem[]>([]);
  const [studioPrefill, setStudioPrefill] = useState<string | null>(null);

  // Toast state
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const processedExplainIds = useRef<Set<string>>(new Set());
  const processedCaptureIds = useRef<Set<string>>(new Set());

  const notify = useCallback((kind: ToastKind, text: string) => {
    setToast({ id: Date.now() + Math.random(), kind, text });
  }, []);

  // Apply theme accent, glass material preset, and density live to root
  useEffect(() => {
    document.documentElement.setAttribute('data-accent', settings.accent);
    document.documentElement.setAttribute('data-glass', settings.glassStyle);
    document.documentElement.setAttribute('data-density', settings.density);
  }, [settings.accent, settings.density, settings.glassStyle]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    if (!chatHydrated) return;
    void saveChatHistory(messages);
  }, [chatHydrated, messages]);

  const bumpStat = useCallback((key: keyof UsageStats) => {
    void incrementUsageStat(key).then(setStats).catch(() => {});
  }, []);

  const maybeAutoSpeak = useCallback(
    (id: string, text: string, label: string) => {
      const s = settingsRef.current;
      if (!s.autoSpeak) return;
      void speakWithOptions({
        id,
        text,
        language: s.language,
        preferredVoiceName: s.voiceName,
        rate: s.speechRate,
        label,
        onFallbackWarning: (w) => notify('info', w),
      });
    },
    [notify],
  );

  const handleContextActionPayload = useCallback(
    async (payload: PendingExplainPayload) => {
      if (processedExplainIds.current.has(payload.id)) return;
      processedExplainIds.current.add(payload.id);
      await clearPendingExplain();

      const meta = CONTEXT_ACTION_META[payload.action] ?? CONTEXT_ACTION_META.explain;
      setActiveTab('chat');

      const userMsg: ChatMessage = {
        id: createMessageId('u'),
        role: 'user',
        content: meta.userPrompt,
        quote: payload.text,
        actionLabel: meta.badge,
        contextTitle: payload.title,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);

      chatAbortRef.current?.abort();
      const controller = new AbortController();
      chatAbortRef.current = controller;
      setIsChatLoading(true);

      try {
        const { text } = await runContextMenuAction({
          action: payload.action,
          selectedText: payload.text,
          pageTitle: payload.title,
          pageUrl: payload.url,
          signal: controller.signal,
        });
        const msgId = createMessageId('a');
        setMessages((prev) => [
          ...prev,
          { id: msgId, role: 'assistant', content: text, timestamp: Date.now() },
        ]);
        bumpStat('chats');
        maybeAutoSpeak(msgId, text, meta.badge);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const message =
          err instanceof GeminiError || err instanceof Error
            ? err.message
            : 'Could not process selected text.';
        setMessages((prev) => [
          ...prev,
          {
            id: createMessageId('err'),
            role: 'assistant',
            content: message,
            timestamp: Date.now(),
            isError: true,
          },
        ]);
        notify('error', message);
      } finally {
        setIsChatLoading(false);
      }
    },
    [bumpStat, maybeAutoSpeak, notify],
  );

  const handleCapturePayload = useCallback(
    async (payload: PendingCapturePayload) => {
      if (processedCaptureIds.current.has(payload.id)) return;
      processedCaptureIds.current.add(payload.id);
      await clearPendingCapture();

      setIsSelectingArea(false);
      setActiveTab('vision');

      try {
        const cropped = await cropScreenshot(payload.dataUrl, payload.selection);
        setCapturedImage({
          dataUrl: cropped.dataUrl,
          width: cropped.width,
          height: cropped.height,
          mode: 'area',
          sourceTitle: payload.title,
          sourceUrl: payload.url,
          timestamp: Date.now(),
        });
        setVisionResult('');
        notify('success', `Captured region (${cropped.width} × ${cropped.height} px)`);
      } catch (err) {
        notify(
          'error',
          err instanceof Error ? err.message : 'Failed to crop screenshot.',
        );
      }
    },
    [notify],
  );

  useEffect(() => {
    let active = true;

    Promise.all([
      getSettings(),
      getChatHistory(),
      getStudioHistory(),
      getUsageStats(),
      getCustomPrompts(),
    ])
      .then(
        ([
          loadedSettings,
          loadedChat,
          loadedStudio,
          loadedStats,
          loadedPrompts,
        ]) => {
          if (!active) return;
          setSettings(loadedSettings);
          setSettingsLoaded(true);
          setMessages(loadedChat);
          setChatHydrated(true);
          setStudioHistory(loadedStudio);
          setStats(loadedStats);
          setCustomPrompts(loadedPrompts);
        },
      )
      .catch(() => {
        if (!active) return;
        setSettingsLoaded(true);
        setChatHydrated(true);
      });

    getPendingExplain()
      .then((pending) => {
        if (active && pending) void handleContextActionPayload(pending);
      })
      .catch(() => {});

    getPendingCapture()
      .then((pending) => {
        if (active && pending) void handleCapturePayload(pending);
      })
      .catch(() => {});

    const unsubscribeSettings = subscribeToSettings((update) => {
      setSettings((prev) => ({ ...prev, ...update }));
    });

    const handleRuntimeMessage = (rawMessage: unknown) => {
      const msg = rawMessage as Partial<SidePanelEventMessage> | null;
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'EXPLAIN_SELECTION' && msg.payload) {
        void handleContextActionPayload(msg.payload);
      } else if (msg.type === 'AREA_CAPTURE_READY' && msg.payload) {
        void handleCapturePayload(msg.payload);
      } else if (msg.type === 'AREA_CAPTURE_CANCELLED') {
        setIsSelectingArea(false);
        notify('info', 'Area capture cancelled.');
      }
    };

    chrome.runtime.onMessage.addListener(handleRuntimeMessage);

    return () => {
      active = false;
      unsubscribeSettings();
      chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
      chatAbortRef.current?.abort();
    };
  }, [handleCapturePayload, handleContextActionPayload, notify]);

  const handleSaveSettings = useCallback(async (next: AppSettings) => {
    await saveSettings(next);
    setSettings(next);
  }, []);

  const handleCycleLanguage = useCallback(async () => {
    const current = settingsRef.current;
    const idx = LANG_CYCLE.indexOf(current.language);
    const nextLang = LANG_CYCLE[(idx + 1) % LANG_CYCLE.length] ?? 'English';
    try {
      await handleSaveSettings({ ...current, language: nextLang });
      notify('info', `Reply language: ${nextLang}`);
    } catch {
      notify('error', 'Failed to switch language.');
    }
  }, [handleSaveSettings, notify]);

  const handleClearChat = useCallback(() => {
    chatAbortRef.current?.abort();
    setIsChatLoading(false);
    setMessages([]);
    void clearChatHistory();
  }, []);

  const commandItems = useMemo<CommandItem[]>(
    () => [
      {
        id: 'go-chat',
        label: 'Open Chat',
        subtitle: 'Ask questions & analyze active webpage',
        group: 'Navigate',
        Icon: MessageSquare,
        onSelect: () => setActiveTab('chat'),
      },
      {
        id: 'go-vision',
        label: 'Open Snap Vision',
        subtitle: 'Crop, capture, upload, or paste screenshots',
        group: 'Navigate',
        Icon: Crop,
        onSelect: () => setActiveTab('vision'),
      },
      {
        id: 'go-studio',
        label: 'Open Writing Studio',
        subtitle: 'Translate, Polish EN, and Smart Reply',
        group: 'Navigate',
        Icon: Wand2,
        onSelect: () => setActiveTab('polisher'),
      },
      {
        id: 'go-settings',
        label: 'Open Settings',
        subtitle: 'API key, model, voice & glass theme',
        group: 'Navigate',
        Icon: SettingsIcon,
        onSelect: () => setActiveTab('settings'),
      },
      {
        id: 'cycle-lang',
        label: 'Switch Reply Language',
        subtitle: `Current: ${settings.language} → cycle EN / සිං / SL`,
        group: 'Actions',
        Icon: Languages,
        onSelect: () => void handleCycleLanguage(),
      },
      {
        id: 'cycle-accent',
        label: 'Cycle Accent Glow',
        subtitle: `Current: ${settings.accent} (Neon Cyan / Cyber Mint / Aurora)`,
        group: 'Appearance',
        Icon: Palette,
        onSelect: () => {
          const next =
            ACCENT_CYCLE[(ACCENT_CYCLE.indexOf(settings.accent) + 1) % ACCENT_CYCLE.length] ??
            'cyan';
          void handleSaveSettings({ ...settings, accent: next });
          notify('success', `Accent switched to ${next}`);
        },
      },
      {
        id: 'cycle-glass',
        label: 'Cycle Glass Finish',
        subtitle: `Current: ${settings.glassStyle} (Frosted / Crystal / Obsidian)`,
        group: 'Appearance',
        Icon: Sparkles,
        onSelect: () => {
          const next =
            GLASS_CYCLE[
              (GLASS_CYCLE.indexOf(settings.glassStyle) + 1) % GLASS_CYCLE.length
            ] ?? 'frosted';
          void handleSaveSettings({ ...settings, glassStyle: next });
          notify('success', `Glass finish: ${next}`);
        },
      },
      {
        id: 'toggle-autospeak',
        label: settings.autoSpeak ? 'Disable Auto-Read' : 'Enable Auto-Read',
        subtitle: 'Automatically speak new AI replies aloud',
        group: 'Voice',
        Icon: Volume2,
        onSelect: () => {
          const next = !settings.autoSpeak;
          void handleSaveSettings({ ...settings, autoSpeak: next });
          if (!next) stopSpeaking();
          notify('info', next ? 'Auto-read enabled.' : 'Auto-read disabled.');
        },
      },
      {
        id: 'clear-chat',
        label: 'Clear Chat Conversation',
        subtitle: 'Start fresh in the Chat tab',
        group: 'Actions',
        Icon: Trash2,
        onSelect: () => {
          handleClearChat();
          notify('info', 'Chat cleared.');
        },
      },
    ],
    [handleClearChat, handleCycleLanguage, handleSaveSettings, notify, settings],
  );

  const runChatRequest = async (
    prompt: string,
    historySource: ChatMessage[],
    activeContext: PageContext | null,
  ) => {
    const history = historySource
      .filter((m) => !m.isError)
      .map((m) => ({
        role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
        text: m.quote ? `${m.content}\n\n"${m.quote}"` : m.content,
      }));

    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;
    setIsChatLoading(true);

    try {
      const reply = await askChatWithContext({
        prompt,
        history,
        pageContext: activeContext,
        signal: controller.signal,
      });
      const msgId = createMessageId('a');
      setMessages((prev) => [
        ...prev,
        { id: msgId, role: 'assistant', content: reply, timestamp: Date.now() },
      ]);
      bumpStat('chats');
      maybeAutoSpeak(msgId, reply, 'Chat Reply');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const message =
        err instanceof GeminiError || err instanceof Error
          ? err.message
          : 'Failed to get response from Gemini.';
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('err'),
          role: 'assistant',
          content: message,
          timestamp: Date.now(),
          isError: true,
        },
      ]);
      notify('error', message);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleSendChat = async (prompt: string, contextOverride?: PageContext) => {
    const activeContext = contextOverride ?? pageContext;
    const userMsg: ChatMessage = {
      id: createMessageId('u'),
      role: 'user',
      content: prompt,
      contextTitle: activeContext?.title,
      timestamp: Date.now(),
    };
    const prevMessages = messages;
    setMessages((prev) => [...prev, userMsg]);
    await runChatRequest(prompt, prevMessages, activeContext);
  };

  const handleRegenerateLast = () => {
    if (isChatLoading || messages.length === 0) return;
    const lastUserIdx = [...messages].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    const lastUserMsg = messages[lastUserIdx];
    if (!lastUserMsg) return;

    const trimmedHistory = messages.slice(0, lastUserIdx);
    setMessages(messages.slice(0, lastUserIdx + 1));
    const prompt = lastUserMsg.quote
      ? `${lastUserMsg.content}\n\n"""\n${lastUserMsg.quote}\n"""`
      : lastUserMsg.content;
    void runChatRequest(prompt, trimmedHistory, pageContext);
  };

  const handleContinueVisionInChat = (
    image: CapturedImage,
    prompt: string,
    result: string,
  ) => {
    const userMsg: ChatMessage = {
      id: createMessageId('u'),
      role: 'user',
      content: prompt,
      imagePreviewUrl: image.dataUrl,
      timestamp: Date.now(),
    };
    const assistantMsg: ChatMessage = {
      id: createMessageId('a'),
      role: 'assistant',
      content: result,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setActiveTab('chat');
    notify('info', 'Moved to Chat for follow-up questions.');
  };

  const handleAddCustomPrompt = (title: string, prompt: string) => {
    const item: PromptTemplate = {
      id: `custom-${Date.now()}`,
      title,
      prompt,
      category: 'Custom',
      isCustom: true,
    };
    const next = [item, ...customPrompts];
    setCustomPrompts(next);
    void saveCustomPrompts(next);
    notify('success', `Saved prompt: ${title}`);
  };

  const handleDeleteCustomPrompt = (id: string) => {
    const next = customPrompts.filter((p) => p.id !== id);
    setCustomPrompts(next);
    void saveCustomPrompts(next);
    notify('info', 'Prompt deleted.');
  };

  const handleAddStudioHistory = (item: StudioHistoryItem) => {
    void addStudioHistoryItem(item).then(setStudioHistory).catch(() => {});
    bumpStat('studio');
  };

  const handleClearStudioHistory = () => {
    setStudioHistory([]);
    void clearStudioHistory();
    notify('info', 'Studio history cleared.');
  };

  const handleClearAllData = async () => {
    chatAbortRef.current?.abort();
    setIsChatLoading(false);
    setMessages([]);
    setStudioHistory([]);
    setStats({ chats: 0, snaps: 0, studio: 0 });
    await clearHistoryAndStats();
    notify('success', 'Cleared chats, history, and usage stats.');
  };

  const hasApiKey = settings.apiKey.trim().length > 0;

  return (
    <div className="sidelens-shell flex h-screen w-full flex-col overflow-hidden text-slate-100">
      {/* Ambient floating aurora orbs refracted through all glass surfaces */}
      <div className="aurora-orb aurora-orb-1" aria-hidden="true" />
      <div className="aurora-orb aurora-orb-2" aria-hidden="true" />
      <div className="aurora-orb aurora-orb-3" aria-hidden="true" />
      <div className="aurora-grid" aria-hidden="true" />

      {/* Frosted Glass Header */}
      <header className="glass-header shrink-0 px-3 pt-2.5 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="relative shrink-0">
              <img
                src="/icon/48.png"
                alt="SideLens AI"
                className="h-7 w-7 rounded-xl border border-white/20 shadow-[0_0_20px_rgba(var(--accent-a-rgb),0.36)]"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="accent-title-gradient truncate text-[14.5px] font-bold tracking-tight">
                  SideLens AI
                </h1>
                <span className="rounded-md border border-white/15 bg-white/[0.08] px-1 py-0.5 text-[8.5px] font-semibold text-slate-200 backdrop-blur-md">
                  v1.0.0
                </span>
              </div>
              <p className="truncate text-[9.5px] leading-none text-slate-300/75">
                See, Translate & Polish
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {/* Quick Command Palette button */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title="Quick Commands (Ctrl+K)"
              className="glass-chip inline-flex h-[22px] items-center gap-1 rounded-full px-1.5 text-[9.5px] font-semibold text-slate-200"
            >
              <Command className="h-2.5 w-2.5 accent-text" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCycleLanguage()}
              title="Switch reply language (EN → සිං → SL)"
              className="accent-pill-active inline-flex h-[22px] items-center rounded-full border px-2 text-[10px] font-bold transition-transform active:scale-95"
            >
              <span>{LANGUAGE_SHORT_LABELS[settings.language]}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              title={
                hasApiKey ? `Ready (${settings.model})` : 'Configure Gemini API key'
              }
              className={`inline-flex h-[22px] items-center gap-1 rounded-full border px-2 text-[10px] font-semibold backdrop-blur-md transition-colors ${
                hasApiKey
                  ? 'border-emerald-300/35 bg-emerald-400/15 text-emerald-100 hover:bg-emerald-400/25'
                  : 'border-amber-300/40 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hasApiKey ? 'bg-emerald-300 shadow-[0_0_8px_#6ee7b7]' : 'bg-amber-300 animate-pulse'
                }`}
              />
              <span>{settingsLoaded ? (hasApiKey ? 'Ready' : 'Key') : '...'}</span>
            </button>
          </div>
        </div>

        {/* Frosted Segmented Navigation Rail */}
        <nav
          aria-label="SideLens AI Navigation"
          className="glass-rail mt-2.5 grid grid-cols-4 gap-1 rounded-2xl p-1"
        >
          {NAV_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold tracking-tight transition-all duration-150 ${
                  active
                    ? 'accent-pill-active border'
                    : 'border border-transparent text-slate-300/75 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? 'accent-text' : 'text-slate-300/75'
                  }`}
                />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'chat' && (
          <ChatTab
            messages={messages}
            pageContext={pageContext}
            isLoading={isChatLoading}
            hasApiKey={hasApiKey}
            settings={settings}
            customPrompts={customPrompts}
            onAttachContext={setPageContext}
            onClearContext={() => setPageContext(null)}
            onSendMessage={(text, contextOverride) =>
              void handleSendChat(text, contextOverride)
            }
            onRegenerateLast={handleRegenerateLast}
            onStopGeneration={() => {
              chatAbortRef.current?.abort();
              setIsChatLoading(false);
              notify('info', 'Generation stopped.');
            }}
            onClearChat={handleClearChat}
            onAddCustomPrompt={handleAddCustomPrompt}
            onDeleteCustomPrompt={handleDeleteCustomPrompt}
            onSendToStudio={(text) => {
              setStudioPrefill(text);
              setActiveTab('polisher');
              notify('info', 'Loaded into Writing Studio.');
            }}
            onJumpToVision={() => setActiveTab('vision')}
            onJumpToStudio={() => setActiveTab('polisher')}
            onGoToSettings={() => setActiveTab('settings')}
            onNotify={notify}
          />
        )}

        {activeTab === 'vision' && (
          <SnapVisionTab
            capturedImage={capturedImage}
            isSelectingArea={isSelectingArea}
            visionResult={visionResult}
            hasApiKey={hasApiKey}
            settings={settings}
            onImageCaptured={setCapturedImage}
            onClearImage={() => setCapturedImage(null)}
            onSelectingChange={setIsSelectingArea}
            onResultChange={setVisionResult}
            onContinueInChat={handleContinueVisionInChat}
            onVisionSuccess={() => bumpStat('snaps')}
            onGoToSettings={() => setActiveTab('settings')}
            onNotify={notify}
          />
        )}

        {activeTab === 'polisher' && (
          <PolisherTab
            hasApiKey={hasApiKey}
            settings={settings}
            prefillText={studioPrefill}
            history={studioHistory}
            onConsumePrefill={() => setStudioPrefill(null)}
            onAddHistory={handleAddStudioHistory}
            onClearHistory={handleClearStudioHistory}
            onSendToChat={(text) => {
              setMessages((prev) => [
                ...prev,
                {
                  id: createMessageId('u'),
                  role: 'user',
                  content: text,
                  timestamp: Date.now(),
                },
              ]);
              setActiveTab('chat');
              void runChatRequest(text, messages, pageContext);
            }}
            onGoToSettings={() => setActiveTab('settings')}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={settings}
            stats={stats}
            onSaveSettings={handleSaveSettings}
            onClearHistoryAndStats={handleClearAllData}
            onNotify={notify}
          />
        )}
      </main>

      {/* Global floating frosted Voice Player Bar */}
      <VoicePlayerBar />

      {/* Ctrl+K Frosted Glass Command Palette */}
      <CommandPalette
        open={paletteOpen}
        commands={commandItems}
        onClose={() => setPaletteOpen(false)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
