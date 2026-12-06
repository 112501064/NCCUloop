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
 * High-end Layered Frosted Glass card surface tokens (gradient transparency + top/left highlight specular + dark adaptation).
 */
export const LIQUID_GLASS_CARD =
  'liquid-glass-specular bg-gradient-to-b from-white/75 via-white/45 to-white/25 dark:bg-gradient-to-b dark:from-white/[0.14] dark:via-white/[0.07] dark:to-white/[0.03] backdrop-blur-2xl border-t border-l border-white/85 dark:border-white/15 border-b border-r border-white/30 shadow-[0_12px_36px_rgba(31,38,135,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)]';

export const LIQUID_GLASS_SURFACE =
  'liquid-glass-specular bg-gradient-to-b from-white/75 via-white/45 to-white/25 dark:bg-gradient-to-b dark:from-white/[0.14] dark:via-white/[0.07] dark:to-white/[0.03] backdrop-blur-2xl border-white/85 dark:border-white/15 shadow-[0_12px_36px_rgba(31,38,135,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)]';

export const HIGH_CONTRAST_BUTTON =
  'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 font-bold px-4 py-2.5 rounded-2xl shadow-md transition-colors cursor-pointer inline-flex items-center justify-center gap-2';

export const GLASS_MODAL_BACKDROP =
  'bg-slate-900/40 dark:bg-slate-950/65 backdrop-blur-sm';
