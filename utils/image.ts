import type { CropSelection } from './types';

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load captured screenshot image.'));
    img.src = dataUrl;
  });
}

/**
 * Crops a Base64 PNG screenshot using DPR- and zoom-accurate scaling so
 * captures remain pixel-aligned on 125%/150%/200% Windows display scaling.
 */
export async function cropScreenshot(
  dataUrl: string,
  selection: CropSelection,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(dataUrl);

  const dpr = selection.devicePixelRatio > 0 ? selection.devicePixelRatio : 1;
  const scaleX =
    selection.viewportWidth > 0 ? img.naturalWidth / selection.viewportWidth : dpr;
  const scaleY =
    selection.viewportHeight > 0 ? img.naturalHeight / selection.viewportHeight : dpr;

  const rawX = Math.round(selection.x * scaleX);
  const rawY = Math.round(selection.y * scaleY);
  const rawW = Math.round(selection.width * scaleX);
  const rawH = Math.round(selection.height * scaleY);

  const sx = Math.max(0, Math.min(img.naturalWidth - 1, rawX));
  const sy = Math.max(0, Math.min(img.naturalHeight - 1, rawY));
  const sw = Math.max(1, Math.min(img.naturalWidth - sx, rawW));
  const sh = Math.max(1, Math.min(img.naturalHeight - sy, rawH));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context for cropping.');
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: sw,
    height: sh,
  };
}

export async function getImageDimensions(
  dataUrl: string,
): Promise<{ width: number; height: number }> {
  const img = await loadImage(dataUrl);
  return { width: img.naturalWidth, height: img.naturalHeight };
}
