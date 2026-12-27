import type {
  ContentScriptMessage,
  CropSelection,
  PageContentResponse,
  SimpleOkResponse,
} from '../utils/types';

const OVERLAY_ID = 'sidelens-ai-crop-overlay-host';
const MAX_PAGE_TEXT_LENGTH = 15_000;
const MIN_SELECTION_PX = 8;

type CleanupFn = () => void;

let activeOverlayCleanup: CleanupFn | null = null;

function waitForRepaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(resolve, 60);
      });
    });
  });
}

function notifyCancelled(): void {
  chrome.runtime.sendMessage({ type: 'AREA_CAPTURE_CANCELLED' }).catch(() => {
    // Ignore if side panel is closed.
  });
}

function removeExistingOverlay(): void {
  if (activeOverlayCleanup) {
    activeOverlayCleanup();
    activeOverlayCleanup = null;
  }
  const stale = document.getElementById(OVERLAY_ID);
  if (stale) stale.remove();
}

function startAreaCaptureOverlay(): void {
  removeExistingOverlay();

  // Host inside a Shadow DOM so website CSS rules cannot distort the crop overlay.
  const host = document.createElement('div');
  host.id = OVERLAY_ID;
  host.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;margin:0;padding:0;border:none;background:transparent;pointer-events:auto;';

  const shadow = host.attachShadow({ mode: 'closed' });

  const backdrop = document.createElement('div');
  backdrop.style.cssText = [
    'position:fixed',
    'inset:0',
    'width:100vw',
    'height:100vh',
    'background:rgba(5, 8, 16, 0.52)',
    'cursor:crosshair',
    'user-select:none',
    '-webkit-user-select:none',
    'touch-action:none',
    'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
  ].join(';');

  const banner = document.createElement('div');
  banner.textContent = 'Drag to select area  •  Esc to cancel';
  banner.style.cssText = [
    'position:fixed',
    'top:18px',
    'left:50%',
    'transform:translateX(-50%)',
    'background:rgba(11, 15, 25, 0.92)',
    'color:#E2E8F0',
    'border:1px solid rgba(34, 211, 238, 0.45)',
    'border-radius:9999px',
    'padding:7px 16px',
    'font-size:12px',
    'font-weight:600',
    'letter-spacing:0.01em',
    'box-shadow:0 8px 30px rgba(0,0,0,0.45), 0 0 18px rgba(34,211,238,0.18)',
    'pointer-events:none',
    'white-space:nowrap',
  ].join(';');

  const selectionBox = document.createElement('div');
  selectionBox.style.cssText = [
    'position:fixed',
    'display:none',
    'border:2px solid #22D3EE',
    'background:rgba(34, 211, 238, 0.08)',
    'box-shadow:0 0 0 99999px rgba(5, 8, 16, 0.58), 0 0 16px rgba(34, 211, 238, 0.45)',
    'border-radius:4px',
    'pointer-events:none',
    'box-sizing:border-box',
  ].join(';');

  const sizeBadge = document.createElement('div');
  sizeBadge.style.cssText = [
    'position:fixed',
    'display:none',
    'background:#0B0F19',
    'color:#22D3EE',
    'border:1px solid rgba(34, 211, 238, 0.5)',
    'border-radius:6px',
    'padding:2px 7px',
    'font-size:11px',
    'font-weight:600',
    'font-variant-numeric:tabular-nums',
    'pointer-events:none',
    'box-shadow:0 4px 12px rgba(0,0,0,0.4)',
  ].join(';');

  shadow.appendChild(backdrop);
  shadow.appendChild(selectionBox);
  shadow.appendChild(sizeBadge);
  shadow.appendChild(banner);
  document.documentElement.appendChild(host);

  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;
  let finished = false;

  const getRect = () => {
    const x = Math.min(startX, currentX);
    const y = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);
    return { x, y, width, height };
  };

  const clampX = (clientX: number) => Math.max(0, Math.min(window.innerWidth, clientX));
  const clampY = (clientY: number) => Math.max(0, Math.min(window.innerHeight, clientY));

  const updateSelectionVisual = () => {
    const { x, y, width, height } = getRect();
    selectionBox.style.left = `${x}px`;
    selectionBox.style.top = `${y}px`;
    selectionBox.style.width = `${width}px`;
    selectionBox.style.height = `${height}px`;

    sizeBadge.textContent = `${Math.round(width)} × ${Math.round(height)}`;
    const badgeTop = y > 28 ? y - 26 : y + height + 8;
    const badgeLeft = Math.min(x, Math.max(8, window.innerWidth - 96));
    sizeBadge.style.left = `${badgeLeft}px`;
    sizeBadge.style.top = `${Math.min(badgeTop, window.innerHeight - 28)}px`;
  };

  const cleanup: CleanupFn = () => {
    if (finished) return;
    finished = true;
    backdrop.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mousemove', onMouseMove, true);
    window.removeEventListener('mouseup', onMouseUp, true);
    window.removeEventListener('keydown', onKeyDown, true);
    backdrop.removeEventListener('contextmenu', onContextMenu);
    host.remove();
    if (activeOverlayCleanup === cleanup) {
      activeOverlayCleanup = null;
    }
  };

  const cancel = () => {
    cleanup();
    notifyCancelled();
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button !== 0) {
      cancel();
      return;
    }
    e.preventDefault();
    e.stopPropagation();

    isDragging = true;
    startX = clampX(e.clientX);
    startY = clampY(e.clientY);
    currentX = startX;
    currentY = startY;

    backdrop.style.background = 'transparent';
    selectionBox.style.display = 'block';
    sizeBadge.style.display = 'block';
    banner.style.opacity = '0.35';
    updateSelectionVisual();
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    currentX = clampX(e.clientX);
    currentY = clampY(e.clientY);
    updateSelectionVisual();
  };

  const onMouseUp = (e: MouseEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    e.stopPropagation();
    isDragging = false;

    currentX = clampX(e.clientX);
    currentY = clampY(e.clientY);
    const rect = getRect();

    cleanup();

    if (rect.width < MIN_SELECTION_PX || rect.height < MIN_SELECTION_PX) {
      notifyCancelled();
      return;
    }

    const selection: CropSelection = {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      devicePixelRatio: window.devicePixelRatio || 1,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    };

    // Wait for the overlay removal to fully repaint before capturing the tab.
    void waitForRepaint().then(() => {
      chrome.runtime
        .sendMessage({
          type: 'AREA_CAPTURE_SELECTED',
          selection,
        })
        .catch(() => {
          notifyCancelled();
        });
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    }
  };

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    cancel();
  };

  backdrop.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove, true);
  window.addEventListener('mouseup', onMouseUp, true);
  window.addEventListener('keydown', onKeyDown, true);
  backdrop.addEventListener('contextmenu', onContextMenu);

  activeOverlayCleanup = cleanup;
}

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    // Prevent duplicate listeners when programmatically re-injected on an existing tab.
    const guardKey = '__sidelensAiContentInitialized';
    const win = window as unknown as Record<string, unknown>;
    if (win[guardKey]) return;
    win[guardKey] = true;

    chrome.runtime.onMessage.addListener((rawMessage, _sender, sendResponse) => {
      const message = rawMessage as Partial<ContentScriptMessage> | null;
      if (!message || typeof message.type !== 'string') return false;

      if (message.type === 'GET_PAGE_CONTENT') {
        const text = (document.body?.innerText || '').trim().slice(0, MAX_PAGE_TEXT_LENGTH);
        const response: PageContentResponse = {
          ok: true,
          title: document.title || window.location.hostname || 'Untitled page',
          url: window.location.href,
          text,
        };
        sendResponse(response);
        return false;
      }

      if (message.type === 'START_AREA_CAPTURE') {
        startAreaCaptureOverlay();
        sendResponse({ ok: true } satisfies SimpleOkResponse);
        return false;
      }

      if (message.type === 'CANCEL_AREA_CAPTURE') {
        removeExistingOverlay();
        sendResponse({ ok: true } satisfies SimpleOkResponse);
        return false;
      }

      return false;
    });
  },
});
