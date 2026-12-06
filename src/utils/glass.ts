export const SPRING_PHYSICS = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 28,
};

export const TACTILE_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 24,
};

/**
 * iOS Liquid Glass card surface tokens (light/dark adaptive + top-edge specular highlight).
 */
export const LIQUID_GLASS_CARD =
  'liquid-glass-specular bg-white/45 dark:bg-white/[0.07] backdrop-blur-2xl border border-white/70 dark:border-white/15 shadow-[0_8px_32px_rgba(31,38,135,0.06)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)]';

/**
 * iOS Liquid Glass surface without default `border` width so sheets/headers can set directional borders.
 */
export const LIQUID_GLASS_SURFACE =
  'liquid-glass-specular bg-white/45 dark:bg-white/[0.07] backdrop-blur-2xl border-white/70 dark:border-white/15 shadow-[0_8px_32px_rgba(31,38,135,0.06)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)]';

export const GLASS_MODAL_BACKDROP =
  'bg-slate-900/40 dark:bg-slate-950/65 backdrop-blur-sm';
