import { GIFEncoder, quantize, applyPalette } from 'gifenc';

self.onmessage = async (e: MessageEvent) => {
  const { type, frames, width, height, fps, dither, maxColors } = e.data;

  if (type !== 'encode' || !frames || frames.length === 0) {
    self.postMessage({ type: 'error', message: 'No frames provided' });
    return;
  }

  try {
    const gif = GIFEncoder();
    const total = frames.length;
    const delay = Math.round(1000 / fps);

    // Sample pixels across frames to build a consistent palette for smaller file size and smooth gradients
    const sampleSize = Math.min(total, 8);
    const step = Math.max(1, Math.floor(total / sampleSize));
    let samplePixels: number[] = [];

    for (let i = 0; i < total; i += step) {
      const frameData = frames[i].data;
      // sample 1 out of 4 pixels to stay fast
      for (let j = 0; j < frameData.length; j += 16) {
        samplePixels.push(frameData[j], frameData[j + 1], frameData[j + 2], frameData[j + 3]);
      }
    }

    const palette = quantize(new Uint8Array(samplePixels), maxColors || 128, {
      format: 'rgba4444',
    });

    for (let i = 0; i < total; i++) {
      const frame = frames[i];
      const indexed = applyPalette(frame.data, palette, dither ? 'floyd-steinberg' : 'none');

      gif.writeFrame(indexed, width, height, {
        palette,
        delay,
        transparent: false,
      });

      self.postMessage({
        type: 'progress',
        current: i + 1,
        total,
        percent: Math.round(((i + 1) / total) * 100),
      });
    }

    gif.finish();
    const bytes = gif.bytes();

    (self as any).postMessage(
      {
        type: 'complete',
        buffer: bytes.buffer,
        size: bytes.byteLength,
      },
      [bytes.buffer]
    );
  } catch (err: any) {
    self.postMessage({
      type: 'error',
      message: err?.message || 'Failed to encode GIF',
    });
  }
};
