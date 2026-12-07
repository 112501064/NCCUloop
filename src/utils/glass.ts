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
 * High-translucency pastel Refractive Liquid Glass card surface tokens with 1px white specular bevel.
 */
export const LIQUID_GLASS_CARD =
  'bg-gradient-to-b from-white/82 via-white/72 to-white/62 dark:from-white/[0.12] dark:via-white/[0.08] dark:to-white/[0.05] backdrop-blur-2xl backdrop-saturate-[180%] border border-white/80 dark:border-white/12 shadow-[0_20px_50px_rgba(244,114,182,0.12),0_10px_30px_rgba(56,189,248,0.1)] dark:shadow-[0_20px_50px_rgba(109,40,217,0.2),0_10px_30px_rgba(14,165,233,0.15)]';

/**
 * Bright Modal & Toast Glass Container with 1px specular bevel and pastel ambient backlight.
 */
export const BRIGHT_MODAL_CARD =
  'bg-white/88 dark:bg-[#141519]/95 backdrop-blur-2xl backdrop-saturate-[180%] border border-white/80 dark:border-white/12 shadow-[0_25px_65px_rgba(244,114,182,0.14),0_15px_35px_rgba(56,189,248,0.12)] dark:shadow-[0_25px_65px_rgba(0,0,0,0.7)]';

/**
 * Refractive Liquid Glass surface with 1px specular bevel (for sticky headers & sheets).
 */
export const LIQUID_GLASS_SURFACE =
  'bg-gradient-to-b from-white/84 via-white/74 to-white/64 dark:from-[#18191D]/86 dark:via-[#15161A]/78 dark:to-[#121316]/72 backdrop-blur-2xl backdrop-saturate-[180%] border border-white/80 dark:border-white/12 shadow-[0_15px_40px_rgba(244,114,182,0.1),0_8px_25px_rgba(56,189,248,0.08)]';

/**
 * Animated Iridescent / Ice-Blue Glowing Modal Frame.
 */
export const IRIDESCENT_MODAL_FRAME = 'iridescent-modal-frame';

/**
 * Ultra-rounded capsule frosted card (rounded-[42px]) with 1px white specular bevel.
 */
export const FROSTED_GLOW_CAPSULE_CARD =
  'relative rounded-[42px] bg-white/88 dark:bg-[#16181D]/92 backdrop-blur-2xl backdrop-saturate-[180%] border border-white/80 dark:border-white/12 shadow-[0_25px_70px_rgba(244,114,182,0.15),0_15px_40px_rgba(56,189,248,0.12)] overflow-hidden';

/**
 * Glowing Iridescent Misty Ice-Blue Capsule CTA.
 */
export const SHIMMER_CAPSULE_BUTTON =
  'iridescent-capsule-cta relative inline-flex items-center justify-center rounded-full font-bold transition-all duration-200 cursor-pointer text-slate-900 dark:text-sky-50 hover:scale-[1.01] active:scale-[0.98] shadow-[0_10px_30px_rgba(244,114,182,0.2),0_5px_15px_rgba(56,189,248,0.25)]';

/**
 * Misty Translucent Ice-Blue Glow accent pill/surface with pastel ambient backlight.
 */
export const MISTY_ICE_BLUE_GLOW =
  'bg-sky-400/20 dark:bg-sky-400/20 text-sky-900 dark:text-sky-100 backdrop-blur-2xl shadow-[0_0_30px_rgba(244,114,182,0.15),0_0_20px_rgba(56,189,248,0.25)]';

export const GLASS_SEGMENTED_BAR =
  'bg-white/65 dark:bg-white/[0.07] backdrop-blur-2xl border border-white/80 dark:border-white/12 shadow-[0_8px_25px_rgba(244,114,182,0.08),0_4px_15px_rgba(56,189,248,0.06)]';

export const GLASS_SEGMENTED_PILL_ACTIVE =
  'bg-gradient-to-r from-pink-400/25 to-sky-400/25 text-slate-900 dark:text-sky-100 backdrop-blur-2xl shadow-[0_0_22px_rgba(244,114,182,0.2),0_0_15px_rgba(56,189,248,0.2)] font-bold';

export const FOLDER_TAB_RAIL =
  'flex items-end gap-1 px-1 pt-1 overflow-x-auto no-scrollbar';

export const FOLDER_TAB_ACTIVE =
  'z-20 bg-white/90 dark:bg-[#1E2025]/95 backdrop-blur-2xl text-slate-900 dark:text-sky-200 shadow-[0_-4px_22px_rgba(244,114,182,0.18),0_-2px_12px_rgba(56,189,248,0.15)] font-bold rounded-t-2xl';

export const FOLDER_TAB_INACTIVE =
  'z-10 translate-y-0.5 bg-white/45 dark:bg-white/[0.04] backdrop-blur-md text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200 opacity-85 hover:opacity-100 font-semibold rounded-t-2xl';

export const HIGH_CONTRAST_BUTTON =
  'bg-[#18191D] hover:bg-[#25272D] text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-[#121316] shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(255,255,255,0.14)]';

export const ICE_BLUE_GLASS_BADGE =
  'bg-sky-400/22 dark:bg-sky-400/25 text-sky-900 dark:text-sky-100 backdrop-blur-xl text-[11px] font-semibold px-1.5 min-w-[18px] h-[18px] rounded-full shadow-[0_0_16px_rgba(56,189,248,0.32)] inline-flex items-center justify-center tabular-nums leading-none';

export const GLASS_MODAL_BACKDROP =
  'bg-slate-900/14 dark:bg-[#0B0C0E]/72 backdrop-blur-md';

export const CHARCOAL_MODAL_HEADER =
  'bg-white/85 dark:bg-[#16181D]/95 backdrop-blur-2xl text-slate-900 dark:text-neutral-50 shadow-sm';
