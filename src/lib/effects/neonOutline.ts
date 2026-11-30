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

    renderBackground(ctx, width, height, settings, image);

    const pulse = loopSine(t * settings.speed);
    const glowColor = getPaletteColor(settings.palette, t * settings.speed);

    // Multi-pass glowing neon silhouette
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = (settings.glowSize * 0.4 + pulse * 15) * (settings.intensity / 100);
    drawSubject(ctx, image, width, height, {
      ...settings,
      glowSize: 0,
      glowColor,
    });
    ctx.restore();

    // Subject on top
    drawSubject(ctx, image, width, height, settings);

    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
  },
};
