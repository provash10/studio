import { EffectModule } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const fireEmbersEffect: EffectModule = {
  id: 'fire-embers',
  name: 'Fire & Rising Embers',
  description: 'Warm glowing campfire embers drifting upward with warm volcanic light.',
  category: 'particles',
  defaultSettings: {
    particleCount: 100,
    intensity: 85,
    speed: 1.0,
    glowSize: 55,
    palette: 'fire',
    bgType: 'black',
  },
  render: (ctx, image, t, settings) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    const cx = width * settings.originX;
    const cy = height * settings.originY;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();

    // 1. Draw Canvas Background (Black)
    renderBackground(ctx, width, height, settings, image);

    // 2. Warm radial glow at bottom in the BACK (Pisone)
    ctx.save();
    const grad = ctx.createRadialGradient(cx, height, 20, cx, height * 0.6, width * 0.7);
    grad.addColorStop(0, 'rgba(255, 100, 20, 0.6)');
    grad.addColorStop(0.5, 'rgba(200, 40, 10, 0.25)');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 3. Rising deterministic embers in the BACK (Pisone)
    const count = settings.particleCount;
    const prng = createPRNG(456);
    const intensity = settings.intensity / 100;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const startX = prng() * width;
      const phase = prng();
      const speedMult = 0.6 + prng() * 0.8;
      const p = wrap01(t * settings.speed * speedMult + phase);

      // Y goes upward from bottom (height) to top (0)
      const y = height * (1 - p);
      const sway = Math.sin(p * Math.PI * 4 + phase * 10) * 18;
      const x = startX + sway;

      // Alpha fades near top and bottom
      let alpha = Math.sin(p * Math.PI) * intensity;
      if (alpha <= 0.02) continue;

      const size = 1.2 + prng() * 2.8;
      const colorRatio = prng() * 0.4; // 0..0.4 fire palette
      const color = getPaletteColor('fire', colorRatio, alpha);

      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.shadowColor = '#ff4400';
      ctx.shadowBlur = 6;
      ctx.fill();
    }
    ctx.restore();

    // 4. Draw Image in FRONT (Samne)
    drawSubject(ctx, image, width, height, settings);

    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
