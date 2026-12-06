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
 * iOS Layered Frosted Glass card surface tokens (multi-stop translucent gradient,
 * bright top/left refractive edge, soft bottom/right shadow, light/dark adaptive).
 */
export const LIQUID_GLASS_CARD =
  'liquid-glass-specular bg-gradient-to-b from-white/75 via-white/45 to-white/25 dark:from-white/[0.14] dark:via-white/[0.07] dark:to-white/[0.03] backdrop-blur-2xl border border-t-white/85 border-l-white/85 border-b-white/30 border-r-white/30 dark:border-white/15 dark:border-t-white/25 dark:border-l-white/20 shadow-[0_12px_36px_rgba(31,38,135,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]';

/**
 * iOS Layered Frosted Glass surface without default `border` width so sheets/headers can set directional borders.
 */
export const LIQUID_GLASS_SURFACE =
  'liquid-glass-specular bg-gradient-to-b from-white/78 via-white/52 to-white/30 dark:from-white/[0.14] dark:via-white/[0.08] dark:to-white/[0.04] backdrop-blur-2xl border-white/75 dark:border-white/15 shadow-[0_10px_32px_rgba(31,38,135,0.07)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.42)]';

export const GLASS_SEGMENTED_BAR =
  'bg-white/45 dark:bg-white/[0.06] backdrop-blur-xl border border-t-white/80 border-l-white/80 border-b-white/30 border-r-white/30 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_6px_20px_rgba(31,38,135,0.06)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.35)]';

export const GLASS_SEGMENTED_PILL_ACTIVE =
  'bg-gradient-to-b from-white/95 to-white/75 dark:from-white/20 dark:to-white/10 text-slate-900 dark:text-white border border-white/90 dark:border-white/25 shadow-[0_4px_14px_rgba(15,23,42,0.08)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.35)] font-bold';

export const HIGH_CONTRAST_BUTTON =
  'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 shadow-[0_8px_24px_rgba(15,23,42,0.2)] dark:shadow-[0_8px_24px_rgba(255,255,255,0.16)]';

export const ICE_BLUE_GLASS_BADGE =
  'bg-sky-500/90 text-white text-[11px] font-semibold px-1.5 min-w-[18px] h-[18px] rounded-full shadow-[0_0_10px_rgba(14,165,233,0.45)] inline-flex items-center justify-center tabular-nums leading-none';

export const GLASS_MODAL_BACKDROP =
  'bg-slate-900/40 dark:bg-slate-950/65 backdrop-blur-sm';
