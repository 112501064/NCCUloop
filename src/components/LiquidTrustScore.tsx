import React, { useEffect, useRef, useState } from 'react';
import { triggerHaptic } from '../utils/haptics';

interface LiquidTrustScoreProps {
  score: number;
  storageKey?: string;
  suffix?: string;
  className?: string;
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Pure UI animated trust score display:
 * - Counts smoothly from previous score to higher target score over ~800ms (easeOutExpo)
 * - Triggers elastic micro-scale bounce (1 -> 1.14 -> 1), emerald ripple glow,
 *   floating translucent +delta glass badge, and 'success' haptic feedback on increase.
 */
export const LiquidTrustScore: React.FC<LiquidTrustScoreProps> = ({
  score,
  storageKey,
  suffix = '',
  className = '',
}) => {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const prevScoreRef = useRef<number | null>(null);
  const animRunIdRef = useRef<number>(0);

  const [displayScore, setDisplayScore] = useState<number>(safeScore);
  const [pulseKey, setPulseKey] = useState<number>(0);
  const [deltaTag, setDeltaTag] = useState<{ key: number; delta: number } | null>(null);

  useEffect(() => {
    let baseline = prevScoreRef.current;

    if (baseline === null && storageKey) {
      try {
        const stored = window.localStorage.getItem(storageKey);
        if (stored !== null) {
          const parsed = Number(stored);
          if (Number.isFinite(parsed)) {
            baseline = Math.max(0, Math.min(100, Math.round(parsed)));
          }
        }
      } catch {
        // Ignore storage read failures
      }
    }

    if (baseline === null) {
      prevScoreRef.current = safeScore;
      setDisplayScore(safeScore);
      if (storageKey) {
        try {
          window.localStorage.setItem(storageKey, String(safeScore));
        } catch {
          // Ignore storage write failures
        }
      }
      return;
    }

    if (safeScore <= baseline) {
      prevScoreRef.current = safeScore;
      setDisplayScore(safeScore);
      if (storageKey) {
        try {
          window.localStorage.setItem(storageKey, String(safeScore));
        } catch {
          // Ignore storage write failures
        }
      }
      return;
    }

    // Score increased -> easeOutExpo count-up + elastic bounce + emerald ripple + +N floating tag
    const startVal = baseline;
    const targetVal = safeScore;
    const diff = targetVal - startVal;
    prevScoreRef.current = targetVal;
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, String(targetVal));
      } catch {
        // Ignore storage write failures
      }
    }

    const currentRun = ++animRunIdRef.current;
    const durationMs = 800;
    const startTime = performance.now();
    let rafId = 0;

    setDisplayScore(startVal);

    const step = (now: number) => {
      if (animRunIdRef.current !== currentRun) return;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = easeOutExpo(progress);
      const nextDisplay = Math.round(startVal + diff * eased);
      setDisplayScore(nextDisplay);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayScore(targetVal);
        setPulseKey((k) => k + 1);
        setDeltaTag({ key: Date.now(), delta: diff });
        triggerHaptic('success');
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [safeScore, storageKey]);

  useEffect(() => {
    if (!deltaTag) return;
    const t = window.setTimeout(() => {
      setDeltaTag(null);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [deltaTag]);

  return (
    <span className="relative inline-flex items-center justify-center">
      {/* Expanding Emerald Ripple Halo */}
      {pulseKey > 0 && (
        <span
          key={`ripple-${pulseKey}`}
          aria-hidden="true"
          className="trust-emerald-ripple pointer-events-none absolute -inset-2.5 rounded-2xl border border-emerald-400/75 bg-emerald-400/20 dark:border-emerald-400/55 dark:bg-emerald-400/15 blur-[1px]"
        />
      )}

      {/* Main Number with Elastic Scale Pulse */}
      <span
        key={pulseKey > 0 ? `pop-${pulseKey}` : 'idle'}
        className={`inline-block tabular-nums ${pulseKey > 0 ? 'trust-score-pop' : ''} ${className}`}
      >
        {displayScore}
        {suffix}
      </span>

      {/* Top-Right Floating Translucent Glass +Delta Tag */}
      {deltaTag && (
        <span
          key={deltaTag.key}
          aria-hidden="true"
          className="trust-delta-float pointer-events-none absolute -top-3 -right-7 px-1.5 py-0.5 rounded-full bg-emerald-500/20 dark:bg-emerald-400/25 backdrop-blur-md border border-emerald-300/80 dark:border-emerald-300/45 text-[10px] font-mono font-extrabold text-emerald-700 dark:text-emerald-200 shadow-xs whitespace-nowrap"
        >
          +{deltaTag.delta}
        </span>
      )}
    </span>
  );
};
