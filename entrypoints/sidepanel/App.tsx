import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  MessageSquare,
  Settings as SettingsIcon,
  Wand2,
} from 'lucide-react';
import {
  askChatWithContext,
  explainSelectedText,
  GeminiError,
} from '../../utils/gemini';
import { cropScreenshot } from '../../utils/image';
import {
  clearPendingCapture,
  clearPendingExplain,
  getPendingCapture,
  getPendingExplain,
  getSettings,
  subscribeToSettings,
} from '../../utils/storage';
import type {
  AppSettings,
  CapturedImage,
  ChatMessage,
  PageContext,
  PendingCapturePayload,
  PendingExplainPayload,
  SidePanelEventMessage,
  TabId,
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
  { id: 'polisher', label: 'Polisher', Icon: Wand2 },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
];

function createMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('chat');
  const [settings, setSettings] = useState<AppSettings>({
    apiKey: '',
    language: 'English',
  });
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatAbortRef = useRef<AbortController | null>(null);

  // Vision state
  const [capturedImage, setCapturedImage] = useState<CapturedImage | null>(null);
  const [isSelectingArea, setIsSelectingArea] = useState(false);
  const [visionResult, setVisionResult] = useState('');

  // Toast state
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Deduplication refs for event/storage dual-delivery
  const processedExplainIds = useRef<Set<string>>(new Set());
  const processedCaptureIds = useRef<Set<string>>(new Set());

  const notify = useCallback((kind: ToastKind, text: string) => {
    setToast({ id: Date.now() + Math.random(), kind, text });
  }, []);

  const handleExplainPayload = useCallback(
    async (payload: PendingExplainPayload) => {
      if (processedExplainIds.current.has(payload.id)) return;
      processedExplainIds.current.add(payload.id);
      await clearPendingExplain();

      setActiveTab('chat');

      const userMsg: ChatMessage = {
        id: createMessageId('u'),
        role: 'user',
        content: 'Explain this highlighted text.',
        quote: payload.text,
        contextTitle: payload.title,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);

      chatAbortRef.current?.abort();
      const controller = new AbortController();
      chatAbortRef.current = controller;
      setIsChatLoading(true);

      try {
        const { text } = await explainSelectedText({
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
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const message =
          err instanceof GeminiError || err instanceof Error
            ? err.message
            : 'Could not explain selected text.';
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
        if (err instanceof GeminiError && err.code === 'MISSING_API_KEY') {
          notify('error', 'Add your Gemini API key in Settings to explain text.');
        } else {
          notify('error', message);
        }
      } finally {
        setIsChatLoading(false);
      }
    },
    [notify],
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

  // Load settings and any pending context-menu / capture payloads on mount.
  useEffect(() => {
    let active = true;

    getSettings()
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded);
        setSettingsLoaded(true);
      })
      .catch(() => {
        if (active) setSettingsLoaded(true);
      });

    getPendingExplain()
      .then((pending) => {
        if (active && pending) {
          void handleExplainPayload(pending);
        }
      })
      .catch(() => {
        // Ignore storage read errors on startup
      });

    getPendingCapture()
      .then((pending) => {
        if (active && pending) {
          void handleCapturePayload(pending);
        }
      })
      .catch(() => {
        // Ignore storage read errors on startup
      });

    const unsubscribeSettings = subscribeToSettings((update) => {
      setSettings((prev) => ({
        apiKey: update.apiKey ?? prev.apiKey,
        language: update.language ?? prev.language,
      }));
    });

    const handleRuntimeMessage = (rawMessage: unknown) => {
      const msg = rawMessage as Partial<SidePanelEventMessage> | null;
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'EXPLAIN_SELECTION' && msg.payload) {
        void handleExplainPayload(msg.payload);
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
  }, [handleCapturePayload, handleExplainPayload, notify]);

  const handleSendChat = async (prompt: string, contextOverride?: PageContext) => {
    const activeContext = contextOverride ?? pageContext;
    const userMsg: ChatMessage = {
      id: createMessageId('u'),
      role: 'user',
      content: prompt,
      contextTitle: activeContext?.title,
      timestamp: Date.now(),
    };

    const history = messages
      .filter((m) => !m.isError)
      .map((m) => ({
        role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
        text: m.quote ? `${m.content}\n\n"${m.quote}"` : m.content,
      }));

    setMessages((prev) => [...prev, userMsg]);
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

  const handleStopChat = () => {
    chatAbortRef.current?.abort();
    setIsChatLoading(false);
    notify('info', 'Generation stopped.');
  };

  const hasApiKey = settings.apiKey.trim().length > 0;

  return (
    <div className="sidelens-shell flex h-screen w-full flex-col overflow-hidden text-slate-100">
      {/* Header + Brand */}
      <header className="shrink-0 border-b border-white/[0.08] bg-[#0B0F19]/80 px-3 pt-2.5 pb-2 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/icon/48.png"
              alt="SideLens AI"
              className="h-7 w-7 shrink-0 rounded-lg shadow-[0_0_14px_rgba(34,211,238,0.28)]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate bg-gradient-to-r from-cyan-200 via-white to-indigo-200 bg-clip-text text-[14px] font-bold tracking-tight text-transparent">
                  SideLens AI
                </h1>
              </div>
              <p className="truncate text-[9.5px] leading-none text-slate-400">
                See, Understand & Polish
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            title={hasApiKey ? 'Gemini API connected' : 'Configure Gemini API key'}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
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
            <span>{settingsLoaded ? (hasApiKey ? 'Ready' : 'No Key') : '...'}</span>
          </button>
        </div>

        {/* 4-tab navigation bar */}
        <nav
          aria-label="SideLens AI Navigation"
          className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl border border-white/[0.07] bg-[#070A12]/70 p-1"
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
                    ? 'bg-gradient-to-br from-cyan-500/22 to-indigo-500/25 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.38)]'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? 'text-cyan-300' : 'text-slate-400'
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
            language={settings.language}
            onAttachContext={setPageContext}
            onClearContext={() => setPageContext(null)}
            onSendMessage={(text, contextOverride) =>
              void handleSendChat(text, contextOverride)
            }
            onStopGeneration={handleStopChat}
            onClearChat={() => {
              chatAbortRef.current?.abort();
              setIsChatLoading(false);
              setMessages([]);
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
            onGoToSettings={() => setActiveTab('settings')}
            onNotify={notify}
          />
        )}

        {activeTab === 'polisher' && (
          <PolisherTab
            hasApiKey={hasApiKey}
            onGoToSettings={() => setActiveTab('settings')}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={settings}
            onSettingsSaved={setSettings}
            onNotify={notify}
          />
        )}
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
