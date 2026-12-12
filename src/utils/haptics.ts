export type HapticFeedbackType = 'light' | 'tick' | 'success' | 'warning';

const HAPTIC_PATTERNS: Record<HapticFeedbackType, number | number[]> = {
  light: 10,
  tick: 6,
  success: [18, 45, 28],
  warning: [30, 40, 30],
};

const IOS_HAPTIC_LABEL_ID = 'loop-nccu-ios-haptic-label';
let cachedIosLabel: HTMLLabelElement | null = null;
let secondPulseTimer: number | null = null;

function isIosDevice(): boolean {
  try {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    if (/iP(hone|ad|od)/i.test(ua)) return true;
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  } catch {
    return false;
  }
}

function ensureIosHapticSwitch(): HTMLLabelElement | null {
  try {
    if (typeof document === 'undefined') return null;

    if (cachedIosLabel && cachedIosLabel.isConnected) {
      return cachedIosLabel;
    }

    const existing = document.getElementById(IOS_HAPTIC_LABEL_ID);
    if (existing instanceof HTMLLabelElement) {
      cachedIosLabel = existing;
      return existing;
    }

    const mountTarget = document.body || document.documentElement;
    if (!mountTarget) return null;

    const label = document.createElement('label');
    label.id = IOS_HAPTIC_LABEL_ID;
    label.setAttribute('aria-hidden', 'true');
    label.tabIndex = -1;
    label.style.cssText =
      'position:fixed;top:0;left:0;opacity:0;pointer-events:none;width:0;height:0;overflow:hidden;margin:0;padding:0;z-index:-1;';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    input.style.cssText =
      'position:fixed;top:0;left:0;opacity:0;pointer-events:none;width:0;height:0;margin:0;padding:0;';

    label.appendChild(input);
    mountTarget.appendChild(label);
    cachedIosLabel = label;
    return label;
  } catch {
    return null;
  }
}

function triggerIosTapticClick(): void {
  try {
    const label = ensureIosHapticSwitch();
    if (!label) return;
    label.click();
  } catch {
    // Silent fallback on legacy iOS / restricted webviews
  }
}

// Pre-mount the hidden iOS <input type="checkbox" switch /> early so first tap triggers synchronously
if (typeof window !== 'undefined' && typeof document !== 'undefined' && isIosDevice()) {
  if (document.body) {
    ensureIosHapticSwitch();
  } else {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        ensureIosHapticSwitch();
      },
      { once: true }
    );
  }
}

/**
 * Dual-engine pure frontend haptic feedback utility:
 * 1. Android Chrome / standard Vibration API: navigator.vibrate() waveforms.
 * 2. iOS 18+ Safari (where navigator.vibrate is unsupported): synchronously clicks a hidden
 *    native `<label><input type="checkbox" switch /></label>` within the user gesture chain
 *    to invoke the iPhone Taptic Engine cleanly, with a 55ms double-tap for success/warning.
 */
export function triggerHaptic(type: HapticFeedbackType): void {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return;
    }

    const ios = isIosDevice();
    const nav = navigator as Navigator & { vibrate?: (pattern: number | number[]) => boolean };

    if (!ios && typeof nav.vibrate === 'function') {
      nav.vibrate(HAPTIC_PATTERNS[type]);
      return;
    }

    if (ios) {
      triggerIosTapticClick();

      if (type === 'success' || type === 'warning') {
        if (secondPulseTimer !== null) {
          window.clearTimeout(secondPulseTimer);
        }
        secondPulseTimer = window.setTimeout(() => {
          secondPulseTimer = null;
          triggerIosTapticClick();
        }, 55);
      }
      return;
    }

    if (typeof nav.vibrate === 'function') {
      nav.vibrate(HAPTIC_PATTERNS[type]);
    }
  } catch {
    // Silent fallback on unsupported browsers
  }
}
