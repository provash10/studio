import { z } from 'zod';

export const EffectSettingsSchema = z.object({
  size: z.number().min(128).max(1080).default(512),
  fps: z.number().min(10).max(30).default(15),
  duration: z.number().min(1).max(5).default(2),
  bgType: z.enum(['black', 'transparent', 'color', 'blur']).default('black'),
  bgColor: z.string().default('#000000'),
  intensity: z.number().min(10).max(100).default(80),
  speed: z.number().min(0.2).max(3).default(1),
  glowSize: z.number().min(0).max(100).default(50),
  glowColor: z.string().default('#ffffff'),
  particleCount: z.number().min(10).max(300).default(120),
  palette: z.enum(['rainbow', 'gold', 'neon', 'divine', 'fire', 'ice']).default('rainbow'),
  dither: z.boolean().default(true),
  maxColors: z.number().min(16).max(256).default(128),
  originX: z.number().min(0).max(1).default(0.5),
  originY: z.number().min(0).max(1).default(0.48),
  subjectScale: z.number().min(0.3).max(1.2).default(0.85),
  featherEdge: z.boolean().default(true),
  removeDarkBg: z.boolean().default(true),
  lumaThreshold: z.number().min(0).max(100).default(35),
  featherRadius: z.number().min(20).max(100).default(80),
  showBanner: z.boolean().default(false),
  bannerText: z.string().default('ONE LIKE ❤️'),
});

export type EffectSettings = z.infer<typeof EffectSettingsSchema>;

export interface EffectModule {
  id: string;
  name: string;
  description: string;
  category: 'burst' | 'aura' | 'particles' | 'ambient';
  defaultSettings?: Partial<EffectSettings>;
  render: (
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    image: HTMLImageElement | ImageBitmap | CanvasImageSource,
    t: number, // 0..1 seamless loop progress
    settings: EffectSettings
  ) => void;
}

export interface PresetData {
  id: string;
  name: string;
  description: string;
  effectId: string;
  settings: EffectSettings;
  version: string;
}
