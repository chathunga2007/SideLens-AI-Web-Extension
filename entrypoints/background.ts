import {
  STORAGE_KEYS,
  type BackgroundMessage,
  type CaptureVisibleTabResponse,
  type PendingCapturePayload,
  type PendingExplainPayload,
  type SidePanelEventMessage,
} from '../utils/types';

const CONTEXT_MENU_ID = 'sidelens-explain';

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function registerContextMenu(): void {
  chrome.contextMenus.removeAll(() => {
    void chrome.runtime.lastError;
    chrome.contextMenus.create(
      {
        id: CONTEXT_MENU_ID,
        title: 'Explain with SideLens AI',
        contexts: ['selection'],
      },
      () => {
        void chrome.runtime.lastError;
      },
    );
  });
}

function configureSidePanelBehavior(): void {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((err: unknown) => {
      console.warn('[SideLens AI] Failed to set side panel behavior:', err);
    });
}

function broadcastToSidePanel(message: SidePanelEventMessage): void {
  chrome.runtime.sendMessage(message).catch(() => {
    // Side panel may not be mounted yet; storage fallback covers it.
  });
}

async function captureTabImage(windowId?: number): Promise<CaptureVisibleTabResponse> {
  try {
    const dataUrl =
      typeof windowId === 'number'
        ? await chrome.tabs.captureVisibleTab(windowId, { format: 'png' })
        : await chrome.tabs.captureVisibleTab({ format: 'png' });

    if (!dataUrl) {
      return { ok: false, error: 'Empty screenshot returned by Chrome.' };
    }
    return { ok: true, dataUrl };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const friendly =
      raw.includes('cannot be scripted') || raw.includes('chrome://')
        ? "SideLens AI can't capture browser system pages. Please switch to a regular webpage."
        : `Screenshot failed: ${raw}`;
    return { ok: false, error: friendly };
  }
}

export default defineBackground(() => {
  configureSidePanelBehavior();

  chrome.runtime.onInstalled.addListener(() => {
    configureSidePanelBehavior();
    registerContextMenu();
  });

  chrome.runtime.onStartup.addListener(() => {
    configureSidePanelBehavior();
    registerContextMenu();
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== CONTEXT_MENU_ID) return;

    const selectedText = info.selectionText?.trim();
    if (!selectedText) return;

    // Must be called synchronously inside the user gesture handler.
    if (tab?.id !== undefined) {
      chrome.sidePanel.open({ tabId: tab.id }).catch(() => {
        if (tab.windowId !== undefined) {
          chrome.sidePanel.open({ windowId: tab.windowId }).catch((err: unknown) => {
            console.warn('[SideLens AI] Could not open side panel:', err);
          });
        }
      });
    } else if (tab?.windowId !== undefined) {
      chrome.sidePanel.open({ windowId: tab.windowId }).catch((err: unknown) => {
        console.warn('[SideLens AI] Could not open side panel:', err);
      });
    }

    const payload: PendingExplainPayload = {
      id: createId('explain'),
      text: selectedText,
      url: info.pageUrl || tab?.url,
      title: tab?.title,
      timestamp: Date.now(),
    };

    chrome.storage.local
      .set({ [STORAGE_KEYS.PENDING_EXPLAIN]: payload })
      .then(() => {
        broadcastToSidePanel({ type: 'EXPLAIN_SELECTION', payload });
      })
      .catch((err: unknown) => {
        console.warn('[SideLens AI] Failed to persist selection:', err);
      });
  });

  chrome.runtime.onMessage.addListener((rawMessage, sender, sendResponse) => {
    const message = rawMessage as Partial<BackgroundMessage> | null;
    if (!message || typeof message.type !== 'string') return false;

    if (message.type === 'CAPTURE_VISIBLE_TAB') {
      const targetWindowId = message.windowId ?? sender.tab?.windowId;
      captureTabImage(targetWindowId)
        .then(sendResponse)
        .catch((err: unknown) => {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to capture tab.',
          } satisfies CaptureVisibleTabResponse);
        });
      return true;
    }

    if (message.type === 'AREA_CAPTURE_SELECTED' && message.selection) {
      const targetWindowId = sender.tab?.windowId;
      const selection = message.selection;

      captureTabImage(targetWindowId)
        .then(async (result) => {
          if (!result.ok || !result.dataUrl) {
            broadcastToSidePanel({ type: 'AREA_CAPTURE_CANCELLED' });
            sendResponse(result);
            return;
          }

          const payload: PendingCapturePayload = {
            id: createId('capture'),
            dataUrl: result.dataUrl,
            selection,
            url: sender.tab?.url,
            title: sender.tab?.title,
            timestamp: Date.now(),
          };

          await chrome.storage.local.set({
            [STORAGE_KEYS.PENDING_CAPTURE]: payload,
          });
          broadcastToSidePanel({ type: 'AREA_CAPTURE_READY', payload });
          sendResponse({ ok: true });
        })
        .catch((err: unknown) => {
          broadcastToSidePanel({ type: 'AREA_CAPTURE_CANCELLED' });
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to process capture.',
          });
        });
      return true;
    }

    if (message.type === 'AREA_CAPTURE_CANCELLED') {
      broadcastToSidePanel({ type: 'AREA_CAPTURE_CANCELLED' });
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });
});
