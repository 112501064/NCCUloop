export type HapticFeedbackType = 'light' | 'tick' | 'success' | 'warning';

const HAPTIC_PATTERNS: Record<HapticFeedbackType, number | number[]> = {
  light: 10,
  tick: 6,
  success: [18, 45, 28],
  warning: [30, 40, 30],
};

/**
 * Pure frontend haptic feedback engine.
 * Supports Android Chrome navigator.vibrate waveforms and degrades silently on iOS Safari
 * or unsupported browsers without triggering permission prompts or runtime errors.
 */
export function triggerHaptic(type: HapticFeedbackType): void {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return;
    }
    const nav = navigator as Navigator & { vibrate?: (pattern: number | number[]) => boolean };
    if (typeof nav.vibrate !== 'function') {
      return;
    }
    nav.vibrate(HAPTIC_PATTERNS[type]);
  } catch {
    // Silent fallback on restricted browsers (e.g., iOS Safari / desktop)
  }
}
