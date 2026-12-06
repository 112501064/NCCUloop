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
 * High-translucency bright Refractive Liquid Glass card surface tokens
 * (Light: bright frosted white 65%-82% | Dark: white 6%-10% over pure charcoal; blur 28px; saturate 180%; inset 1px specular bevel).
 */
export const LIQUID_GLASS_CARD =
  'liquid-glass-specular bg-gradient-to-b from-white/74 via-white/64 to-white/54 dark:from-white/[0.09] dark:via-white/[0.06] dark:to-white/[0.04] backdrop-blur-[28px] backdrop-saturate-[180%] border border-t-white/95 border-l-white/95 border-b-white/55 border-r-white/55 dark:border-white/15 dark:border-t-white/25 dark:border-l-white/20 shadow-[inset_1px_1px_0px_rgba(255,255,255,0.88),0_12px_36px_rgba(31,38,135,0.06)] dark:shadow-[inset_1px_1px_0px_rgba(255,255,255,0.1),0_12px_36px_rgba(0,0,0,0.48)]';

/**
 * Bright Modal & Toast Glass Container (eliminates dark muddy overlays in Light Mode).
 */
export const BRIGHT_MODAL_CARD =
  'liquid-glass-specular bg-white/86 dark:bg-[#141519]/92 backdrop-blur-[28px] backdrop-saturate-[180%] border border-white/90 dark:border-white/15 shadow-[inset_1px_1px_0px_rgba(255,255,255,0.92),0_20px_56px_rgba(15,23,42,0.12)] dark:shadow-[inset_1px_1px_0px_rgba(255,255,255,0.14),0_24px_60px_rgba(0,0,0,0.68)]';

/**
 * Refractive Liquid Glass surface without default border width (for sticky headers & sheets).
 */
export const LIQUID_GLASS_SURFACE =
  'liquid-glass-specular bg-gradient-to-b from-white/78 via-white/66 to-white/56 dark:from-[#18191D]/82 dark:via-[#15161A]/74 dark:to-[#121316]/68 backdrop-blur-[28px] backdrop-saturate-[180%] border-white/85 dark:border-white/12 shadow-[inset_1px_1px_0px_rgba(255,255,255,0.88),0_10px_32px_rgba(31,38,135,0.06)] dark:shadow-[inset_1px_1px_0px_rgba(255,255,255,0.08),0_10px_32px_rgba(0,0,0,0.45)]';

/**
 * Animated Iridescent / Ice-Blue Glowing Modal Frame (apply to all Modals & Center Toast cards).
 */
export const IRIDESCENT_MODAL_FRAME = 'iridescent-modal-frame';

/**
 * Ultra-rounded capsule frosted card (rounded-[42px]) for Onboarding & Registration
 * with 1px specular white inner bevel and neutral charcoal dark glass.
 */
export const FROSTED_GLOW_CAPSULE_CARD =
  'iridescent-modal-frame relative rounded-[42px] bg-white/84 dark:bg-[#16181D]/88 backdrop-blur-[28px] backdrop-saturate-[180%] border border-white/85 dark:border-white/15 shadow-[inset_1px_1px_0px_rgba(255,255,255,0.92),0_20px_60px_rgba(15,23,42,0.10)] dark:shadow-[inset_1px_1px_0px_rgba(255,255,255,0.14),0_20px_60px_rgba(0,0,0,0.65)] overflow-hidden';

/**
 * Glowing Iridescent Misty Ice-Blue Capsule CTA — STRICTLY ONLY for the 4 core actions:
 * 1. Home Login  2. Apply for Task  3. Publish Task  4. Confirm Complete Task
 */
export const SHIMMER_CAPSULE_BUTTON =
  'iridescent-capsule-cta relative inline-flex items-center justify-center rounded-full font-bold transition-all duration-200 cursor-pointer text-slate-900 dark:text-sky-50 hover:scale-[1.01] active:scale-[0.98]';

/**
 * Misty Translucent Ice-Blue Glow accent pill/surface (replaces opaque flat blue blocks).
 */
export const MISTY_ICE_BLUE_GLOW =
  'bg-sky-400/18 dark:bg-sky-400/18 text-sky-900 dark:text-sky-100 border border-sky-300/55 dark:border-sky-300/35 backdrop-blur-xl shadow-[0_0_24px_rgba(56,189,248,0.22)]';

export const GLASS_SEGMENTED_BAR =
  'bg-white/60 dark:bg-white/[0.06] backdrop-blur-xl border border-t-white/90 border-l-white/90 border-b-white/45 border-r-white/45 dark:border-white/12 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_6px_20px_rgba(31,38,135,0.05)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.35)]';

export const GLASS_SEGMENTED_PILL_ACTIVE =
  'bg-sky-400/20 dark:bg-sky-400/20 text-slate-900 dark:text-sky-100 border border-sky-300/55 dark:border-sky-300/35 backdrop-blur-xl shadow-[0_0_18px_rgba(56,189,248,0.2)] font-bold';

/**
 * Skeuomorphic Layered Folder Drawer Tabs tokens (neutral charcoal dark mode + misty ice-blue glow).
 */
export const FOLDER_TAB_RAIL =
  'flex items-end gap-1 px-1 pt-1 overflow-x-auto no-scrollbar border-b border-black/10 dark:border-white/12';

export const FOLDER_TAB_ACTIVE =
  'z-20 bg-white/88 dark:bg-[#1E2025]/95 backdrop-blur-2xl text-slate-900 dark:text-sky-200 border-t-2 border-t-sky-400 border-x border-x-white/85 dark:border-x-white/15 shadow-[0_-4px_18px_rgba(56,189,248,0.14)] font-bold';

export const FOLDER_TAB_INACTIVE =
  'z-10 translate-y-0.5 bg-white/45 dark:bg-white/[0.04] backdrop-blur-md text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200 border-t border-x border-white/60 dark:border-white/8 opacity-85 hover:opacity-100 font-semibold';

export const HIGH_CONTRAST_BUTTON =
  'bg-[#18191D] hover:bg-[#25272D] text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-[#121316] shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(255,255,255,0.14)]';

export const ICE_BLUE_GLASS_BADGE =
  'bg-sky-400/22 dark:bg-sky-400/25 text-sky-900 dark:text-sky-100 border border-sky-300/60 dark:border-sky-300/40 backdrop-blur-xl text-[11px] font-semibold px-1.5 min-w-[18px] h-[18px] rounded-full shadow-[0_0_16px_rgba(56,189,248,0.32)] inline-flex items-center justify-center tabular-nums leading-none';

export const GLASS_MODAL_BACKDROP =
  'bg-slate-900/14 dark:bg-[#0B0C0E]/72 backdrop-blur-md';

export const CHARCOAL_MODAL_HEADER =
  'bg-white/82 dark:bg-[#16181D]/92 backdrop-blur-xl text-slate-900 dark:text-neutral-50 border-b border-white/85 dark:border-white/10';
