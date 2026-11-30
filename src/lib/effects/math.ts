// Deterministic Mulberry32 PRNG
export function createPRNG(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loopSine(t: number): number {
  return (Math.sin(2 * Math.PI * t) + 1) / 2; // 0..1
}

export function loopCosine(t: number): number {
  return (Math.cos(2 * Math.PI * t) + 1) / 2; // 0..1
}

export function wrap01(val: number): number {
  return ((val % 1) + 1) % 1;
}

// Generate color based on palette and normalized position (0..1)
export function getPaletteColor(palette: string, ratio: number, alpha = 1): string {
  const norm = wrap01(ratio);
  switch (palette) {
    case 'rainbow': {
      // Full spectrum rainbow (360 hue)
      const hue = Math.floor(norm * 360);
      return `hsla(${hue}, 100%, 65%, ${alpha})`;
    }
    case 'gold':
    case 'divine': {
      // Celestial warm gold / amber / radiant yellow
      const hue = 38 + Math.sin(norm * Math.PI * 2) * 18; // 20..56
      const light = 50 + Math.sin(norm * Math.PI * 2) * 25; // 25..75
      return `hsla(${hue}, 100%, ${light}%, ${alpha})`;
    }
    case 'neon': {
      // Cyan to Magenta
      const hue = norm < 0.5 ? 180 + norm * 120 : 300 + (norm - 0.5) * 60;
      return `hsla(${hue}, 100%, 65%, ${alpha})`;
    }
    case 'fire': {
      // Red, orange, yellow
      const hue = norm * 55; // 0..55
      return `hsla(${hue}, 100%, 60%, ${alpha})`;
    }
    case 'ice': {
      // Cyan to deep celestial blue
      const hue = 185 + norm * 50; // 185..235
      return `hsla(${hue}, 100%, 70%, ${alpha})`;
    }
    default: {
      const hue = Math.floor(norm * 360);
      return `hsla(${hue}, 95%, 65%, ${alpha})`;
    }
  }
}

import { EffectSettings } from './types';

// Render background according to settings
export function renderBackground(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  settings: Partial<EffectSettings>,
  image?: CanvasImageSource
) {
  const bgType = settings.bgType || 'black';
  const bgColor = settings.bgColor || '#000000';

  if (bgType === 'transparent') {
    ctx.clearRect(0, 0, width, height);
    return;
  }

  if (bgType === 'blur' && image) {
    ctx.save();
    ctx.filter = 'blur(18px) brightness(0.4)';
    ctx.drawImage(image, -20, -20, width + 40, height + 40);
    ctx.restore();
    return;
  }

  // Color or default black
  ctx.fillStyle = bgType === 'color' ? bgColor : '#000000';
  ctx.fillRect(0, 0, width, height);
}

// Helper to create offscreen canvas compatible with both Window and Web Worker
function createOffscreen(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  }
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// Draw subject image preserving its exact natural shape and 100% crystal-clear quality
export function drawSubject(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  image: CanvasImageSource,
  canvasWidth: number,
  canvasHeight: number,
  _settings?: Partial<EffectSettings>
) {
  ctx.save();
  ctx.drawImage(image, 0, 0, canvasWidth, canvasHeight);
  ctx.restore();
}

// Draw top banner if enabled
export function drawBanner(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  text: string
) {
  if (!text) return;
  ctx.save();
  const bannerH = Math.max(38, Math.round(width * 0.085));
  
  // Banner background
  ctx.fillStyle = '#ff0000';
  ctx.fillRect(0, 0, width, bannerH);
  
  // Border
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, bannerH - 2, width, 2);

  // Text
  ctx.font = `bold ${Math.round(bannerH * 0.58)}px sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText(text, width / 2, bannerH / 2);
  ctx.restore();
}
