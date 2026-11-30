import { EffectModule } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const fallingPetalsEffect: EffectModule = {
  id: 'falling-petals',
  name: 'Snow / Falling Petals',
  description: 'Gentle falling snow, rose petals, and atmospheric soft particles.',
  category: 'particles',
  defaultSettings: {
    particleCount: 90,
    intensity: 80,
    speed: 0.9,
    glowSize: 40,
    palette: 'ice',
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

    // 2. Falling Petals in the BACK (Pisone)
    const count = settings.particleCount;
    const prng = createPRNG(314);
    const intensity = settings.intensity / 100;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const startX = prng() * width;
      const phase = prng();
      const speedMult = 0.5 + prng() * 0.9;
      const p = wrap01(t * settings.speed * speedMult + phase);

      const y = p * height;
      const sway = Math.sin(p * Math.PI * 4 + phase * 6) * 20;
      const x = (startX + sway) % width;

      const alpha = Math.sin(p * Math.PI) * intensity * 0.85;
      if (alpha <= 0.02) continue;

      const radius = 1.5 + prng() * 2.5;

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.shadowColor = getPaletteColor(settings.palette, prng(), alpha);
      ctx.shadowBlur = 4;
      ctx.fill();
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
