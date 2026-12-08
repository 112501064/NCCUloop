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
 * Pure monochrome high-translucency Refractive Liquid Glass card with colorless specular hairline bevel.
 */
export const LIQUID_GLASS_CARD =
  'bg-white/40 dark:bg-[#141519]/50 backdrop-blur-2xl backdrop-saturate-[150%] border border-white/60 dark:border-white/15 shadow-[0_14px_38px_rgba(15,23,42,0.06)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.55)]';

/**
 * Bright Modal & Toast Glass Container with colorless hairline bevel.
 */
export const BRIGHT_MODAL_CARD =
  'bg-white/75 dark:bg-[#1C1C1E]/75 backdrop-blur-2xl backdrop-saturate-[160%] border border-white/60 dark:border-white/15 shadow-[0_24px_60px_rgba(15,23,42,0.10)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.70)]';

/**
 * Refractive Liquid Glass surface with colorless specular bevel (for sticky headers & sheets).
 */
export const LIQUID_GLASS_SURFACE =
  'bg-white/45 dark:bg-[#141519]/55 backdrop-blur-2xl backdrop-saturate-[150%] border border-white/60 dark:border-white/15 shadow-[0_12px_32px_rgba(15,23,42,0.05)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.50)]';

/**
 * Colorless Specular Frame (zero iridescent/colored border).
 */
export const IRIDESCENT_MODAL_FRAME = '';

/**
 * Ultra-rounded capsule frosted card (rounded-[42px]) with colorless hairline bevel.
 */
export const FROSTED_GLOW_CAPSULE_CARD =
  'relative rounded-[42px] bg-white/45 dark:bg-[#141519]/55 backdrop-blur-2xl backdrop-saturate-[150%] border border-white/60 dark:border-white/15 shadow-[0_24px_60px_rgba(15,23,42,0.09)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden';

/**
 * High-contrast monochrome capsule CTA button.
 */
export const SHIMMER_CAPSULE_BUTTON =
  'relative inline-flex items-center justify-center rounded-full font-bold transition-all duration-200 cursor-pointer bg-[#18191D] hover:bg-[#25272D] text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-[#121316] shadow-[0_8px_24px_rgba(0,0,0,0.16)] dark:shadow-[0_8px_24px_rgba(255,255,255,0.12)] active:scale-[0.98]';

/**
 * Pure monochrome translucent glass accent pill/surface.
 */
export const MISTY_ICE_BLUE_GLOW =
  'bg-white/55 dark:bg-black/45 text-slate-900 dark:text-white border border-white/60 dark:border-white/15 backdrop-blur-xl shadow-xs';

export const GLASS_SEGMENTED_BAR =
  'bg-white/38 dark:bg-white/[0.06] backdrop-blur-2xl border border-white/60 dark:border-white/15 shadow-xs';

export const GLASS_SEGMENTED_PILL_ACTIVE =
  'bg-[#18191D] text-white dark:bg-white dark:text-[#121316] shadow-xs font-bold';

export const FOLDER_TAB_RAIL =
  'flex items-end gap-1 px-1 pt-1 overflow-x-auto no-scrollbar';

export const FOLDER_TAB_ACTIVE =
  'z-20 bg-white dark:bg-[#18191D] text-slate-900 dark:text-white border border-b-0 border-neutral-200/90 dark:border-white/15 shadow-sm font-bold rounded-t-2xl';

export const FOLDER_TAB_INACTIVE =
  'z-10 translate-y-0.5 bg-neutral-200 dark:bg-[#24262C] text-neutral-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white border border-b-0 border-neutral-300/80 dark:border-white/10 font-semibold rounded-t-2xl';

export const HIGH_CONTRAST_BUTTON =
  'bg-[#18191D] hover:bg-[#25272D] text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-[#121316] shadow-[0_8px_24px_rgba(0,0,0,0.16)] dark:shadow-[0_8px_24px_rgba(255,255,255,0.12)]';

export const ICE_BLUE_GLASS_BADGE =
  'bg-[#18191D] text-white dark:bg-white dark:text-[#121316] text-[11px] font-semibold px-1.5 min-w-[18px] h-[18px] rounded-full inline-flex items-center justify-center tabular-nums leading-none';

export const GLASS_MODAL_BACKDROP =
  'bg-slate-950/15 dark:bg-[#0B0C0E]/72 backdrop-blur-md';

export const CHARCOAL_MODAL_HEADER =
  'bg-white/55 dark:bg-[#141519]/75 backdrop-blur-2xl text-slate-900 dark:text-neutral-50 border-b border-white/60 dark:border-white/15';
