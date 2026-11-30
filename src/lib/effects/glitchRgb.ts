import { EffectModule } from './types';
import { renderBackground, drawSubject, drawBanner } from './math';

export const glitchRgbEffect: EffectModule = {
  id: 'glitch-rgb',
  name: 'Glitch / RGB Split',
  description: 'Cyberpunk chromatic aberration, channel shift, and scanline glitch.',
  category: 'ambient',
  defaultSettings: {
    intensity: 75,
    speed: 1.0,
    glowSize: 30,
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

    const shift = Math.sin(t * Math.PI * 8) * 8 * (settings.intensity / 100);

    // Cyan channel
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(shift, 0);
    drawSubject(ctx, image, width, height, { ...settings, glowSize: 0 });
    ctx.fillStyle = 'rgba(0, 255, 255, 0.3)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // Magenta channel
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(-shift, 0);
    drawSubject(ctx, image, width, height, { ...settings, glowSize: 0 });
    ctx.fillStyle = 'rgba(255, 0, 128, 0.3)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // Base subject
    ctx.save();
    ctx.globalAlpha = 0.85;
    drawSubject(ctx, image, width, height, settings);
    ctx.restore();

    // Scanlines
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    for (let y = 0; y < height; y += 4) {
      ctx.fillRect(0, y, width, 1.5);
    }
    ctx.restore();

    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
