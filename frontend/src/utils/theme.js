// Shared look for the dark "hero" areas.
export const BRAND_GRADIENT = 'linear-gradient(135deg, #131e2e 0%, #1f3047 50%, #2c486a 100%)';

const heroButton =
  'inline-flex h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-medium transition-colors focus-visible:outline-white';

export const HERO_BUTTON = `${heroButton} bg-white text-brand-900 hover:bg-brand-100`;
export const HERO_BUTTON_OUTLINE = `${heroButton} border border-white/40 text-white hover:bg-white/10`;