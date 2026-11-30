import { EffectModule } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const lightRaysEffect: EffectModule = {
  id: 'light-rays',
  name: 'Divine Light Rays (God Rays)',
  description: 'Majestic volumetric light beams rotating from behind the subject.',
  category: 'aura',
  defaultSettings: {
    intensity: 80,
    speed: 0.8,
    glowSize: 60,
    palette: 'gold',
    bgType: 'black',
    particleCount: 24,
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

    // 2. Beams in the BACK (Pisone)
    const beamCount = Math.max(12, Math.min(48, Math.floor(settings.particleCount / 2)));
    const maxRadius = Math.max(width, height) * 0.9;
    const rot = t * Math.PI * 2 * settings.speed;
    const intensity = settings.intensity / 100;
    const prng = createPRNG(99);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    for (let i = 0; i < beamCount; i++) {
      const baseA = (i / beamCount) * Math.PI * 2;
      const widthSpread = 0.05 + prng() * 0.08;
      const beamGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, maxRadius);
      const beamColor = getPaletteColor(settings.palette, i / beamCount, 0.45 * intensity);

      beamGrad.addColorStop(0, '#ffffff');
      beamGrad.addColorStop(0.3, beamColor);
      beamGrad.addColorStop(1, 'transparent');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, maxRadius, baseA - widthSpread, baseA + widthSpread);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Draw Image in FRONT (Samne)
    drawSubject(ctx, image, width, height, settings);

    // 4. Banner
    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
