import { EffectModule } from './types';
import { getPaletteColor, renderBackground, drawSubject, drawBanner, loopSine } from './math';

export const neonOutlineEffect: EffectModule = {
  id: 'neon-outline',
  name: 'Neon Outline Glow',
  description: 'Cyberpunk animated neon outline and electric edge cycling around the subject.',
  category: 'aura',
  defaultSettings: {
    intensity: 90,
    speed: 1.2,
    glowSize: 65,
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

    // 1. Draw Image with 100% clarity
    drawSubject(ctx, image, width, height, settings);

    const pulse = loopSine(t * settings.speed);
    const glowColor = getPaletteColor(settings.palette, t * settings.speed);

    // 2. Multi-pass glowing neon silhouette in Screen Mode
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = (settings.glowSize * 0.4 + pulse * 15) * (settings.intensity / 100);
    drawSubject(ctx, image, width, height, settings);
    ctx.restore();

    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
