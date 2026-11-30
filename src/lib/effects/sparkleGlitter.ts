import { EffectModule } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const sparkleGlitterEffect: EffectModule = {
  id: 'sparkle-glitter',
  name: 'Sparkle & Glitter',
  description: 'Twinkling diamond star sparkles and gleaming particles around and across the image.',
  category: 'particles',
  defaultSettings: {
    particleCount: 80,
    intensity: 85,
    speed: 1.0,
    glowSize: 45,
    palette: 'gold',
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

    // 1. Draw Background
    renderBackground(ctx, width, height, settings, image);

    // 2. Soft background aura
    ctx.save();
    const auraRadius = Math.min(width, height) * 0.45;
    const grad = ctx.createRadialGradient(cx, cy, auraRadius * 0.2, cx, cy, auraRadius);
    grad.addColorStop(0, 'rgba(255, 255, 240, 0.4)');
    grad.addColorStop(0.5, getPaletteColor(settings.palette, 0.3, 0.15));
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Draw Subject
    drawSubject(ctx, image, width, height, settings);

    // 4. Draw Twinkling Star Sparkles (Foreground + Ambient)
    const count = settings.particleCount;
    const prng = createPRNG(777);
    const intensity = settings.intensity / 100;

    ctx.save();

    for (let i = 0; i < count; i++) {
      const rx = (prng() * 0.85 + 0.075) * width;
      const ry = (prng() * 0.85 + 0.075) * height;
      const phase = prng();
      const cycleSpeed = 1 + Math.floor(prng() * 2); // 1 or 2 twinkles per loop
      const p = wrap01(t * settings.speed * cycleSpeed + phase);

      // Sharp twinkle peak (e.g. power of sine)
      const rawSine = Math.max(0, Math.sin(p * Math.PI));
      const twinkle = Math.pow(rawSine, 4) * intensity;

      if (twinkle < 0.05) continue;

      const starSize = (4 + prng() * 12) * twinkle;
      const starColor = getPaletteColor(settings.palette, prng(), twinkle);

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(p * Math.PI * 0.5); // Subtle spin during sparkle

      // Draw 4-point Diamond Star
      ctx.beginPath();
      ctx.moveTo(0, -starSize);
      ctx.quadraticCurveTo(0, 0, starSize * 0.25, 0);
      ctx.quadraticCurveTo(0, 0, 0, starSize);
      ctx.quadraticCurveTo(0, 0, -starSize * 0.25, 0);
      ctx.quadraticCurveTo(0, 0, 0, -starSize);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = starColor;
      ctx.shadowBlur = 10;
      ctx.fill();

      // Horizontal beam
      ctx.beginPath();
      ctx.moveTo(-starSize * 1.3, 0);
      ctx.lineTo(starSize * 1.3, 0);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2 * twinkle;
      ctx.stroke();

      // Vertical beam
      ctx.beginPath();
      ctx.moveTo(0, -starSize * 1.3);
      ctx.lineTo(0, starSize * 1.3);
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore();

    // 5. Banner
    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
