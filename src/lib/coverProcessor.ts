import type { AccordProfilePreset } from '../config/appConfig';
import { inspectJpeg } from './jpegValidator';
import type { ProcessedCover } from './types';

function createSquareCanvas(size: number): {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(size, size);
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не вдалося ініціалізувати 2D Canvas для конвертації обкладинки.');
  }
  return { canvas, ctx };
}

async function canvasToJpegBlob(
  canvas: OffscreenCanvas | HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined' && canvas instanceof OffscreenCanvas) {
    return canvas.convertToBlob({ type: 'image/jpeg', quality });
  }
  return new Promise<Blob>((resolve, reject) => {
    (canvas as HTMLCanvasElement).toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Помилка експорту зображення у Baseline JPEG.'));
      },
      'image/jpeg',
      quality,
    );
  });
}

async function decodeImageSource(
  bytes: Uint8Array,
  mimeType: string,
): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], { type: mimeType || 'image/jpeg' });

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(blob);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Не вдалося декодувати зображення обкладинки.'));
    el.src = url;
  });

  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    cleanup: () => URL.revokeObjectURL(url),
  };
}

/**
 * Converts any valid image (PNG, WebP, oversized or Progressive JPEG) into a
 * 1:1 square Baseline JPEG (SOF0) matching Honda Accord 9 size & byte limits.
 */
export async function convertImageToAccordJpeg(
  sourceBytes: Uint8Array,
  sourceMime: string,
  preset: AccordProfilePreset,
): Promise<ProcessedCover> {
  const decoded = await decodeImageSource(sourceBytes, sourceMime);

  try {
    const size = preset.coverSizePx;
    const { canvas, ctx } = createSquareCanvas(size);

    // Fill white background before drawing in case source PNG/WebP has alpha transparency
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Center-crop to 1:1 square
    const minSide = Math.min(decoded.width, decoded.height);
    const sx = Math.floor((decoded.width - minSide) / 2);
    const sy = Math.floor((decoded.height - minSide) / 2);
    ctx.drawImage(decoded.source, sx, sy, minSide, minSide, 0, 0, size, size);

    const qualities = [
      preset.initialJpegQuality,
      0.84,
      0.78,
      0.7,
      0.62,
      0.52,
    ].filter((q, idx, arr) => q <= preset.initialJpegQuality && arr.indexOf(q) === idx);

    let lastBytes = new Uint8Array(0);
    let lastQuality = qualities[qualities.length - 1];

    for (const quality of qualities) {
      const blob = await canvasToJpegBlob(canvas, quality);
      const jpegBytes = new Uint8Array(await blob.arrayBuffer());
      lastBytes = jpegBytes;
      lastQuality = quality;

      if (jpegBytes.byteLength <= preset.maxCoverBytes) {
        break;
      }
    }

    const inspection = inspectJpeg(lastBytes);
    if (!inspection.isValidJpeg || !inspection.isBaselineSof0) {
      throw new Error('Згенероване зображення не пройшло перевірку Baseline JPEG (SOF0).');
    }

    return {
      jpegBytes: lastBytes,
      inspection,
      qualityUsed: lastQuality,
    };
  } finally {
    decoded.cleanup();
  }
}
