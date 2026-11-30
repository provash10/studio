import { EffectModule, EffectSettings } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const rainbowBurstEffect: EffectModule = {
  id: 'rainbow-burst',
  name: 'Rainbow Radial Burst',
  description: 'Iconic viral PicMix starburst with rainbow sparkler beams shooting outward behind subject.',
  category: 'burst',
  defaultSettings: {
    particleCount: 160,
    intensity: 85,
    speed: 1.0,
    glowSize: 60,
    palette: 'rainbow',
    bgType: 'black',
  },
  render: (ctx, image, t, settings) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    const cx = width * settings.originX;
    const cy = height * settings.originY;

    ctx.save();
    // Confine all rendering strictly inside the image's own border
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();

    // 1. Draw Canvas Background (Black)
    renderBackground(ctx, width, height, settings, image);

    // 2. Draw Style in the BACK (Pisone)
    const count = settings.particleCount;
    const prng = createPRNG(42); // Seeded for deterministic seamless loop
    const maxRadius = Math.max(width, height) * 0.72;
    const minRadius = 15; // Radiates from behind the subject's center/chest
    const intensity = settings.intensity / 100;

    ctx.save();
    ctx.lineCap = 'round';

    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2;
      const angleJitter = (prng() - 0.5) * 0.05;
      const angle = baseAngle + angleJitter;
      const phase = prng();
      const speedMult = 0.8 + prng() * 0.4;
      const streakLen = 0.15 + prng() * 0.2; // length of light ray

      // Normalized radial travel (0..1)
      const progress = wrap01(t * settings.speed * speedMult + phase);

      // Radial distances
      const rHead = minRadius + progress * (maxRadius - minRadius);
      const rTail = Math.max(minRadius, rHead - streakLen * (maxRadius - minRadius));

      // Calculate opacity fade in at start and fade out at end
      let alpha = 1.0;
      if (progress < 0.2) {
        alpha = progress / 0.2;
      } else if (progress > 0.75) {
        alpha = (1.0 - progress) / 0.25;
      }
      alpha *= intensity;

      if (alpha <= 0.01) continue;

      // Color from palette
      const colorRatio = (angle / (Math.PI * 2)) + prng() * 0.05;
      const strokeColor = getPaletteColor(settings.palette, colorRatio, alpha * 0.85);

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      // Draw light ray line segment
      ctx.beginPath();
      ctx.moveTo(cx + cosA * rTail, cy + sinA * rTail);
      ctx.lineTo(cx + cosA * rHead, cy + sinA * rHead);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.5 + prng() * 2.0;
      ctx.stroke();

      // Draw bright glowing spark at the head of the ray
      if (progress > 0.1 && progress < 0.95) {
        const sparkX = cx + cosA * rHead;
        const sparkY = cy + sinA * rHead;
        const sparkRadius = 1.8 + prng() * 2.2;

        ctx.beginPath();
        ctx.arc(sparkX, sparkY, sparkRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();

    // 3. Draw Image in the FRONT (Samne) - subject is 100% sharp and solid
    drawSubject(ctx, image, width, height, settings);

    // 4. Optional Top Banner
    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
