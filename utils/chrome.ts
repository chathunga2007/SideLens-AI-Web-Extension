import type {
  CaptureVisibleTabResponse,
  ContentScriptMessage,
  PageContentResponse,
  SimpleOkResponse,
} from './types';

const RESTRICTED_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'edge://',
  'about:',
  'devtools://',
  'view-source:',
  'chrome-search://',
  'brave://',
  'opera://',
];

export function isRestrictedUrl(url?: string): boolean {
  if (!url) return true;
  if (RESTRICTED_PREFIXES.some((prefix) => url.startsWith(prefix))) {
    return true;
  }
  if (
    url.startsWith('https://chromewebstore.google.com/') ||
    url.startsWith('https://chrome.google.com/webstore')
  ) {
    return true;
  }
  return false;
}

export function getRestrictedPageMessage(url?: string): string {
  if (!url) {
    return 'No active webpage detected. Open a standard webpage and try again.';
  }
  if (
    url.startsWith('https://chromewebstore.google.com/') ||
    url.startsWith('https://chrome.google.com/webstore')
  ) {
    return "Chrome doesn't allow extensions to interact with the Chrome Web Store. Try this on another tab.";
  }
  return "SideLens AI can't access browser system pages (like chrome://). Please open a regular webpage and try again.";
}

export async function getActiveTab(): Promise<chrome.tabs.Tab> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || tab.id === undefined) {
    throw new Error('Could not find the active browser tab.');
  }
  return tab;
}

function isReceivingEndError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('Receiving end does not exist') ||
    message.includes('Could not establish connection')
  );
}

async function ensureContentScriptInjected(tabId: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['content-scripts/content.js'],
  });
}

export async function sendToActiveTab<TResponse>(
  message: ContentScriptMessage,
): Promise<{ response: TResponse; tab: chrome.tabs.Tab }> {
  const tab = await getActiveTab();
  if (tab.id === undefined) {
    throw new Error('Could not find the active browser tab.');
  }

  if (isRestrictedUrl(tab.url)) {
    throw new Error(getRestrictedPageMessage(tab.url));
  }

  try {
    const response = (await chrome.tabs.sendMessage(tab.id, message)) as TResponse;
    return { response, tab };
  } catch (err) {
    if (!isReceivingEndError(err)) {
      throw new Error(
        err instanceof Error
          ? err.message
          : 'Failed to communicate with the active page.',
      );
    }

    // Tabs opened before installing/reloading the extension won't have the content script yet.
    try {
      await ensureContentScriptInjected(tab.id);
      const response = (await chrome.tabs.sendMessage(tab.id, message)) as TResponse;
      return { response, tab };
    } catch {
      throw new Error(
        'Could not connect to this page. Refresh the tab and try again.',
      );
    }
  }
}

export async function fetchActivePageContent(): Promise<PageContentResponse> {
  const { response } = await sendToActiveTab<PageContentResponse | undefined>({
    type: 'GET_PAGE_CONTENT',
  });
  if (!response || !response.ok) {
    throw new Error('Could not extract text from this page. Try refreshing the tab.');
  }
  return response;
}

export async function startAreaCaptureOnActiveTab(): Promise<chrome.tabs.Tab> {
  const { response, tab } = await sendToActiveTab<SimpleOkResponse | undefined>({
    type: 'START_AREA_CAPTURE',
  });
  if (!response?.ok) {
    throw new Error(response?.error || 'Could not start area capture on this page.');
  }
  return tab;
}

export async function captureVisibleActiveTab(): Promise<{
  dataUrl: string;
  tab: chrome.tabs.Tab;
}> {
  const tab = await getActiveTab();
  if (isRestrictedUrl(tab.url)) {
    throw new Error(getRestrictedPageMessage(tab.url));
  }

  const response = (await chrome.runtime.sendMessage({
    type: 'CAPTURE_VISIBLE_TAB',
    windowId: tab.windowId,
  })) as CaptureVisibleTabResponse | undefined;

  if (!response?.ok || !response.dataUrl) {
    throw new Error(
      response?.error || 'Failed to capture the visible tab. Make sure a webpage is focused.',
    );
  }

  return { dataUrl: response.dataUrl, tab };
}
