import { EffectModule } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const floatingHeartsEffect: EffectModule = {
  id: 'floating-hearts',
  name: 'Floating Hearts / Bokeh',
  description: 'Soft blurred heart bokeh drifting upward with warm romantic glow.',
  category: 'particles',
  defaultSettings: {
    particleCount: 50,
    intensity: 80,
    speed: 0.8,
    glowSize: 50,
    palette: 'neon',
    bgType: 'black',
  },
  render: (ctx, image, t, settings) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();

    // 1. Draw Canvas Background (Black)
    renderBackground(ctx, width, height, settings, image);

    // 2. Floating Hearts in the BACK (Pisone)
    const count = settings.particleCount;
    const prng = createPRNG(520);
    const intensity = settings.intensity / 100;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const startX = prng() * width;
      const phase = prng();
      const speedMult = 0.5 + prng() * 0.8;
      const p = wrap01(t * settings.speed * speedMult + phase);

      const y = height * (1 - p);
      const sway = Math.sin(p * Math.PI * 4 + phase * 8) * 22;
      const x = (startX + sway) % width;
      const alpha = Math.sin(p * Math.PI) * intensity * 0.75;

      if (alpha <= 0.02) continue;

      const size = 6 + prng() * 12;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size / 10, size / 10);
      ctx.fillStyle = `rgba(255, 60, 120, ${alpha})`;
      ctx.shadowColor = '#ff2060';
      ctx.shadowBlur = 8;

      // Draw Heart Path
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-5, -5, -10, 2, 0, 10);
      ctx.bezierCurveTo(10, 2, 5, -5, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 3. Draw Image in FRONT (Samne)
    drawSubject(ctx, image, width, height, settings);

    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
