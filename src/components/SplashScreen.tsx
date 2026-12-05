import React, { useEffect, useId, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SPLASH_SESSION_KEY = 'loop_nccu_splash_played_v1';

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState<boolean>(true);
  const trailId = useId().replace(/:/g, '');
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const fadeStartMs = prefersReducedMotion ? 450 : 1480;
    const finishMs = prefersReducedMotion ? 680 : 1760;

    const fadeTimer = window.setTimeout(() => {
      setVisible(false);
    }, fadeStartMs);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, finishMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete, prefersReducedMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="loop-nccu-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[1500] ambient-mesh-bg flex flex-col items-center justify-center select-none pointer-events-auto"
          aria-label="LOOP NCCU"
        >
          {/* Minimalist Orbit Stage */}
          <div className="relative w-28 h-28 flex items-center justify-center">
            {/* Delicate Orbit Track Ring */}
            <div className="absolute inset-2 rounded-full border border-slate-300/45 dark:border-white/12" />

            {/* Soft Ambient Center Glow */}
            <div className="w-12 h-12 rounded-full bg-sky-200/30 dark:bg-sky-500/15 blur-xl" />

            {/* Rotating Orbit Arm with Glowing Trail & Translucent Liquid Glass Orb */}
            <motion.div
              initial={prefersReducedMotion ? { rotate: 720 } : { rotate: 0 }}
              animate={{ rotate: 720 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { duration: 0.88, ease: [0.22, 1, 0.36, 1] }
              }
              className="absolute inset-0"
            >
              {/* Soft Trailing Light Arc */}
              <svg
                viewBox="0 0 112 112"
                fill="none"
                className="w-full h-full"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={`trail-${trailId}`} x1="56" y1="8" x2="12" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
                    <stop offset="45%" stopColor="#7DD3FC" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 56 8 A 48 48 0 0 0 12.6 35.6"
                  stroke={`url(#trail-${trailId})`}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>

              {/* Liquid Glass Orb Dot */}
              <div
                className="absolute left-1/2 top-2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white/80 dark:bg-sky-200/35 backdrop-blur-md border border-white/85 dark:border-white/55 shadow-[0_0_18px_rgba(125,211,252,0.85)] dark:shadow-[0_0_22px_rgba(56,189,248,0.65)] flex items-center justify-center"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white/95 -translate-x-[1px] -translate-y-[1px]" />
              </div>
            </motion.div>
          </div>

          {/* LOOP NCCU Wordmark Only (No Slogan) */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.15 }
                : { delay: 0.78, duration: 0.34, ease: [0.16, 1, 0.3, 1] }
            }
            className="mt-5"
          >
            <span className="text-base sm:text-lg font-bold tracking-[0.25em] uppercase text-slate-900 dark:text-slate-50">
              LOOP NCCU
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
