import { EffectModule } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const pulsingAuraEffect: EffectModule = {
  id: 'pulsing-aura',
  name: 'Pulsing Aura',
  description: 'Soft breathing divine glow and gentle sunbeams radiating behind the subject.',
  category: 'aura',
  defaultSettings: {
    intensity: 80,
    speed: 1.0,
    glowSize: 70,
    palette: 'gold',
    bgType: 'black',
    particleCount: 50,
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

    // 2. Breathing calculation (smooth sine wave for seamless loop)
    const breath = (Math.sin(t * Math.PI * 2 * settings.speed) + 1) / 2; // 0..1
    const pulseFactor = 0.85 + breath * 0.35; // 0.85 .. 1.20

    // 3. Draw Radiant Aura Layers in the BACK (Pisone)
    const baseRadius = Math.min(width, height) * 0.42 * (settings.glowSize / 50);
    const outerRadius = baseRadius * pulseFactor;
    const intensity = settings.intensity / 100;

    ctx.save();

    // Multi-layer volumetric glow
    const grad = ctx.createRadialGradient(cx, cy, baseRadius * 0.1, cx, cy, outerRadius);
    const coreColor = getPaletteColor(settings.palette, 0.1, 0.85 * intensity);
    const midColor = getPaletteColor(settings.palette, 0.5, 0.45 * intensity);
    const edgeColor = getPaletteColor(settings.palette, 0.8, 0.0);

    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, coreColor);
    grad.addColorStop(0.65, midColor);
    grad.addColorStop(1, edgeColor);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fill();

    // Soft Rotating God Rays in Background
    const beamCount = 18;
    const rotAngle = t * Math.PI * 2 * settings.speed * 0.3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotAngle);
    ctx.globalAlpha = 0.25 * intensity * (0.8 + breath * 0.4);

    for (let i = 0; i < beamCount; i++) {
      const angle = (i / beamCount) * Math.PI * 2;
      const beamGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, outerRadius * 1.2);
      beamGrad.addColorStop(0, '#ffffff');
      beamGrad.addColorStop(0.5, getPaletteColor(settings.palette, i / beamCount, 0.3));
      beamGrad.addColorStop(1, 'transparent');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, outerRadius * 1.2, angle - 0.08, angle + 0.08);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Gentle floating light motes
    const prng = createPRNG(137);
    const moteCount = settings.particleCount;
    for (let i = 0; i < moteCount; i++) {
      const angle = prng() * Math.PI * 2;
      const baseDist = 40 + prng() * (outerRadius - 30);
      const phase = prng();
      const p = wrap01(t * settings.speed + phase);
      const dist = baseDist + Math.sin(p * Math.PI * 2) * 15;
      const alpha = Math.sin(p * Math.PI) * intensity * 0.7;

      if (alpha > 0.05) {
        const mx = cx + Math.cos(angle) * dist;
        const my = cy + Math.sin(angle) * dist;
        const moteRadius = 1.2 + prng() * 2.0;

        ctx.beginPath();
        ctx.arc(mx, my, moteRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = getPaletteColor(settings.palette, prng(), 0.8);
        ctx.shadowBlur = 6;
        ctx.globalAlpha = alpha;
        ctx.fill();
      }
    }

    ctx.restore();

    // 4. Draw Image in FRONT (Samne)
    drawSubject(ctx, image, width, height, settings);

    // 5. Banner
    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
