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
 * Note: Ensure the element has `relative`, `absolute`, or `fixed` positioning so the ::before highlight anchors cleanly.
 */
export const LIQUID_GLASS_CARD =
  'liquid-glass-specular bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border border-white/60 dark:border-white/15 shadow-[0_8px_32px_rgba(15,23,42,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)]';

/**
 * iOS Liquid Glass surface without default `border` width so sheets/headers can set directional borders (e.g. border-t / border-b).
 */
export const LIQUID_GLASS_SURFACE =
  'liquid-glass-specular bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-white/60 dark:border-white/15 shadow-[0_8px_32px_rgba(15,23,42,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)]';

export const GLASS_MODAL_BACKDROP =
  'bg-slate-900/40 dark:bg-slate-950/65 backdrop-blur-sm';
