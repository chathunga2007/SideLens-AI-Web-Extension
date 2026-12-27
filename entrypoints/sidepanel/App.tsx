import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Languages,
  MessageSquare,
  Settings as SettingsIcon,
} from 'lucide-react';
import {
  askChatWithContext,
  GeminiError,
  runContextMenuAction,
} from '../../utils/gemini';
import { cropScreenshot } from '../../utils/image';
import {
  addStudioHistoryItem,
  clearChatHistory,
  clearHistoryAndStats,
  clearPendingCapture,
  clearPendingExplain,
  clearStudioHistory,
  getChatHistory,
  getPendingCapture,
  getPendingExplain,
  getSettings,
  getStudioHistory,
  getUsageStats,
  incrementUsageStat,
  saveChatHistory,
  saveSettings,
  subscribeToSettings,
} from '../../utils/storage';
import {
  CONTEXT_ACTION_META,
  LANGUAGE_SHORT_LABELS,
  type AppSettings,
  type CapturedImage,
  type ChatMessage,
  type LanguageOption,
  type PageContext,
  type PendingCapturePayload,
  type PendingExplainPayload,
  type SidePanelEventMessage,
  type StudioHistoryItem,
  type TabId,
  type UsageStats,
} from '../../utils/types';
import { ChatTab } from './components/ChatTab';
import { PolisherTab } from './components/PolisherTab';
import { SettingsTab } from './components/SettingsTab';
import { SnapVisionTab } from './components/SnapVisionTab';
import { Toast, type ToastKind, type ToastMessage } from './components/Toast';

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

const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  language: 'English',
  model: 'gemini-2.5-flash',
  accent: 'cyan',
  density: 'comfortable',
};

function createMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('chat');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [stats, setStats] = useState<UsageStats>({ chats: 0, snaps: 0, studio: 0 });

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

  // Deduplication refs for event/storage dual-delivery
  const processedExplainIds = useRef<Set<string>>(new Set());
  const processedCaptureIds = useRef<Set<string>>(new Set());

  const notify = useCallback((kind: ToastKind, text: string) => {
    setToast({ id: Date.now() + Math.random(), kind, text });
  }, []);

  // Apply theme accent & density live to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-accent', settings.accent);
    document.documentElement.setAttribute('data-density', settings.density);
  }, [settings.accent, settings.density]);

  // Persist chat history whenever messages change after hydration
  useEffect(() => {
    if (!chatHydrated) return;
    void saveChatHistory(messages);
  }, [chatHydrated, messages]);

  const bumpStat = useCallback((key: keyof UsageStats) => {
    void incrementUsageStat(key).then(setStats).catch(() => {});
  }, []);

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
        setMessages((prev) => [
          ...prev,
          {
            id: createMessageId('a'),
            role: 'assistant',
            content: text,
            timestamp: Date.now(),
          },
        ]);
        bumpStat('chats');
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
    [bumpStat, notify],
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
    ])
      .then(([loadedSettings, loadedChat, loadedStudio, loadedStats]) => {
        if (!active) return;
        setSettings(loadedSettings);
        setSettingsLoaded(true);
        setMessages(loadedChat);
        setChatHydrated(true);
        setStudioHistory(loadedStudio);
        setStats(loadedStats);
      })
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
      setSettings((prev) => ({
        apiKey: update.apiKey ?? prev.apiKey,
        language: update.language ?? prev.language,
        model: update.model ?? prev.model,
        accent: update.accent ?? prev.accent,
        density: update.density ?? prev.density,
      }));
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

  const handleCycleLanguage = async () => {
    const idx = LANG_CYCLE.indexOf(settings.language);
    const nextLang = LANG_CYCLE[(idx + 1) % LANG_CYCLE.length] ?? 'English';
    const next = { ...settings, language: nextLang };
    try {
      await handleSaveSettings(next);
      notify('info', `Reply language switched to ${nextLang}`);
    } catch {
      notify('error', 'Failed to switch language.');
    }
  };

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
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('a'),
          role: 'assistant',
          content: reply,
          timestamp: Date.now(),
        },
      ]);
      bumpStat('chats');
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
    const lastUserIdx = [...messages]
      .map((m) => m.role)
      .lastIndexOf('user');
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

  const handleClearChat = () => {
    chatAbortRef.current?.abort();
    setIsChatLoading(false);
    setMessages([]);
    void clearChatHistory();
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
      {/* Header */}
      <header className="shrink-0 border-b border-white/[0.08] bg-[#0B0F19]/82 px-3 pt-2.5 pb-2 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/icon/48.png"
              alt="SideLens AI"
              className="h-7 w-7 shrink-0 rounded-lg shadow-[0_0_16px_rgba(var(--accent-a-rgb),0.3)]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="accent-title-gradient truncate text-[14.5px] font-bold tracking-tight">
                  SideLens AI
                </h1>
                <span className="rounded border border-white/10 bg-white/[0.05] px-1 py-0.5 text-[8.5px] font-bold tracking-wider text-slate-300">
                  PRO
                </span>
              </div>
              <p className="truncate text-[9.5px] leading-none text-slate-400">
                See, Translate & Polish
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* 1-Click Language Toggle Pill */}
            <button
              type="button"
              onClick={() => void handleCycleLanguage()}
              title="Click to switch reply language (EN → සිං → SL)"
              className="accent-pill-active inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-transform active:scale-95"
            >
              <span>{LANGUAGE_SHORT_LABELS[settings.language]}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              title={
                hasApiKey ? `Ready (${settings.model})` : 'Configure Gemini API key'
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                hasApiKey
                  ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hasApiKey ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span>{settingsLoaded ? (hasApiKey ? 'Ready' : 'Key') : '...'}</span>
            </button>
          </div>
        </div>

        {/* 4-Tab Navigation */}
        <nav
          aria-label="SideLens AI Navigation"
          className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl border border-white/[0.08] bg-[#070A12]/75 p-1"
        >
          {NAV_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold tracking-tight transition-all duration-150 ${
                  active
                    ? 'accent-pill-active border'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'accent-text' : 'text-slate-400'}`} />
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
            language={settings.language}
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
            onSendToStudio={(text) => {
              setStudioPrefill(text);
              setActiveTab('polisher');
              notify('info', 'Loaded into Writing Studio.');
            }}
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
            defaultLanguage={settings.language}
            prefillText={studioPrefill}
            history={studioHistory}
            onConsumePrefill={() => setStudioPrefill(null)}
            onAddHistory={handleAddStudioHistory}
            onClearHistory={handleClearStudioHistory}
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

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
