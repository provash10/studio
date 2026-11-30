import { EffectModule } from './types';
import { createPRNG, getPaletteColor, renderBackground, drawSubject, drawBanner, wrap01 } from './math';

export const lightningElectricEffect: EffectModule = {
  id: 'lightning-electric',
  name: 'Lightning & Electric Arcs',
  description: 'Crackling electric plasma discharges and energy arcs around the subject.',
  category: 'aura',
  defaultSettings: {
    intensity: 85,
    speed: 1.5,
    glowSize: 60,
    palette: 'ice',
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

    // 1. Draw Image with 100% clarity from border to border
    drawSubject(ctx, image, width, height, settings);

    // 2. Draw electric bolts in Screen Mode
    const boltCount = 6;
    const prng = createPRNG(Math.floor(t * 12) + 1); // Changes every few frames deterministically
    const color = getPaletteColor(settings.palette, 0.7);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = color;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;

    for (let b = 0; b < boltCount; b++) {
      const angle = (b / boltCount) * Math.PI * 2 + (prng() - 0.5) * 0.4;
      const radius = Math.min(width, height) * 0.45;
      let currX = cx;
      let currY = cy;

      ctx.beginPath();
      ctx.moveTo(currX, currY);

      const segments = 8;
      for (let s = 1; s <= segments; s++) {
        const segProgress = s / segments;
        const targetX = cx + Math.cos(angle) * (radius * segProgress);
        const targetY = cy + Math.sin(angle) * (radius * segProgress);
        const jitterX = (prng() - 0.5) * 25 * (1 - segProgress);
        const jitterY = (prng() - 0.5) * 25 * (1 - segProgress);
        currX = targetX + jitterX;
        currY = targetY + jitterY;
        ctx.lineTo(currX, currY);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
