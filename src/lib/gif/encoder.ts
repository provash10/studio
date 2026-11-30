import { EffectModule, EffectSettings } from '../effects/types';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

export interface ExportProgress {
  stage: 'rendering' | 'encoding';
  percent: number;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  size: number;
  width: number;
  height: number;
  duration: number;
}

export async function exportGif(
  image: HTMLImageElement,
  effect: EffectModule,
  settings: EffectSettings,
  onProgress?: (p: ExportProgress) => void
): Promise<ExportResult> {
  const imgW = image.naturalWidth || image.width || settings.size;
  const imgH = image.naturalHeight || image.height || settings.size;
  const aspect = imgW / imgH;
  let width = settings.size;
  let height = settings.size;
  if (aspect >= 1) {
    width = settings.size;
    height = Math.round(settings.size / aspect);
  } else {
    height = settings.size;
    width = Math.round(settings.size * aspect);
  }
  width = Math.max(64, width - (width % 2));
  height = Math.max(64, height - (height % 2));
  const totalFrames = Math.max(10, Math.round(settings.duration * settings.fps));
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    throw new Error('Unable to create canvas rendering context');
  }

  // 1. Render all frames to ImageData
  const frames: ImageData[] = [];
  for (let i = 0; i < totalFrames; i++) {
    const t = i / totalFrames; // 0..1 seamless loop progress
    effect.render(ctx, image, t, settings);
    const imgData = ctx.getImageData(0, 0, width, height);
    frames.push(imgData);

    if (onProgress) {
      onProgress({
        stage: 'rendering',
        percent: Math.round(((i + 1) / totalFrames) * 50),
      });
    }

    // Yield to keep UI responsive
    if (i % 3 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  // 2. Try Web Worker first
  try {
    return await encodeWithWorker(frames, width, height, settings, onProgress);
  } catch (err) {
    console.warn('Worker encoding failed, falling back to main-thread encoding:', err);
    return await encodeInline(frames, width, height, settings, onProgress);
  }
}

function encodeWithWorker(
  frames: ImageData[],
  width: number,
  height: number,
  settings: EffectSettings,
  onProgress?: (p: ExportProgress) => void
): Promise<ExportResult> {
  return new Promise((resolve, reject) => {
    try {
      const worker = new Worker(new URL('../../workers/gif.worker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (e) => {
        const data = e.data;
        if (data.type === 'progress') {
          if (onProgress) {
            onProgress({
              stage: 'encoding',
              percent: 50 + Math.round(data.percent * 0.5),
            });
          }
        } else if (data.type === 'complete') {
          const blob = new Blob([data.buffer], { type: 'image/gif' });
          const url = URL.createObjectURL(blob);
          worker.terminate();
          resolve({
            blob,
            url,
            size: data.size,
            width,
            height,
            duration: settings.duration,
          });
        } else if (data.type === 'error') {
          worker.terminate();
          reject(new Error(data.message));
        }
      };

      worker.onerror = (err) => {
        worker.terminate();
        reject(err);
      };

      worker.postMessage({
        type: 'encode',
        frames,
        width,
        height,
        fps: settings.fps,
        dither: settings.dither,
        maxColors: settings.maxColors,
      });
    } catch (e) {
      reject(e);
    }
  });
}

// Inline fallback encoding
async function encodeInline(
  frames: ImageData[],
  width: number,
  height: number,
  settings: EffectSettings,
  onProgress?: (p: ExportProgress) => void
): Promise<ExportResult> {
  const gif = GIFEncoder();
  const total = frames.length;
  const delay = Math.round(1000 / settings.fps);

  // Sample pixels for global palette
  const samplePixels: number[] = [];
  const step = Math.max(1, Math.floor(total / 6));
  for (let i = 0; i < total; i += step) {
    const data = frames[i].data;
    for (let j = 0; j < data.length; j += 16) {
      samplePixels.push(data[j], data[j + 1], data[j + 2], data[j + 3]);
    }
  }

  const palette = quantize(new Uint8Array(samplePixels), settings.maxColors || 128, {
    format: 'rgba4444',
  });

  for (let i = 0; i < total; i++) {
    const frame = frames[i];
    const indexed = applyPalette(frame.data, palette, settings.dither ? 'floyd-steinberg' : 'none');

    gif.writeFrame(indexed, width, height, {
      palette,
      delay,
      transparent: false,
    });

    if (onProgress) {
      onProgress({
        stage: 'encoding',
        percent: 50 + Math.round(((i + 1) / total) * 50),
      });
    }

    if (i % 2 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  gif.finish();
  const bytes = gif.bytes();
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' });
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    size: bytes.byteLength,
    width,
    height,
    duration: settings.duration,
  };
}
