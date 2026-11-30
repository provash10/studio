import { EffectModule } from './types';
import { renderBackground, drawSubject, drawBanner } from './math';

export const zoomShakeEffect: EffectModule = {
  id: 'zoom-pulse-shake',
  name: 'Zoom Pulse & Shake',
  description: 'Rhythmic bass beat zoom pulse and subtle punchy camera shake.',
  category: 'ambient',
  defaultSettings: {
    intensity: 70,
    speed: 1.0,
    glowSize: 40,
    palette: 'divine',
    bgType: 'black',
  },
  render: (ctx, image, t, settings) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;

    // Bass beat zoom: fast punch then smooth recovery
    const beatPhase = (t * settings.speed) % 1;
    const punch = Math.pow(Math.max(0, 1 - beatPhase * 3), 2); // spike at start of beat
    const zoomScale = 1.0 + punch * 0.12 * (settings.intensity / 100);
    const shakeX = Math.sin(t * Math.PI * 16) * 4 * punch * (settings.intensity / 100);
    const shakeY = Math.cos(t * Math.PI * 16) * 4 * punch * (settings.intensity / 100);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();

    ctx.save();
    ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
    ctx.scale(zoomScale, zoomScale);
    ctx.translate(-width / 2, -height / 2);

    drawSubject(ctx, image, width, height, settings);
    ctx.restore();

    if (settings.showBanner) {
      drawBanner(ctx, width, settings.bannerText);
    }
    ctx.restore();
  },
};
