import { EffectModule } from './types';
import { rainbowBurstEffect } from './rainbowBurst';
import { pulsingAuraEffect } from './pulsingAura';
import { sparkleGlitterEffect } from './sparkleGlitter';
import { neonOutlineEffect } from './neonOutline';
import { fireEmbersEffect } from './fireEmbers';
import { fallingPetalsEffect } from './fallingPetals';
import { lightRaysEffect } from './lightRays';
import { lightningElectricEffect } from './lightningElectric';
import { zoomShakeEffect } from './zoomShake';
import { glitchRgbEffect } from './glitchRgb';
import { floatingHeartsEffect } from './floatingHearts';

export * from './types';
export * from './math';

export const EFFECTS_REGISTRY: Record<string, EffectModule> = {
  [rainbowBurstEffect.id]: rainbowBurstEffect,
  [pulsingAuraEffect.id]: pulsingAuraEffect,
  [sparkleGlitterEffect.id]: sparkleGlitterEffect,
  [neonOutlineEffect.id]: neonOutlineEffect,
  [fireEmbersEffect.id]: fireEmbersEffect,
  [fallingPetalsEffect.id]: fallingPetalsEffect,
  [lightRaysEffect.id]: lightRaysEffect,
  [lightningElectricEffect.id]: lightningElectricEffect,
  [zoomShakeEffect.id]: zoomShakeEffect,
  [glitchRgbEffect.id]: glitchRgbEffect,
  [floatingHeartsEffect.id]: floatingHeartsEffect,
};

export const AVAILABLE_EFFECTS: EffectModule[] = Object.values(EFFECTS_REGISTRY);

export function getEffectById(id: string): EffectModule {
  return EFFECTS_REGISTRY[id] || rainbowBurstEffect;
}
