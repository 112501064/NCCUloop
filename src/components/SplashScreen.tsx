import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SPLASH_SESSION_KEY = 'loop_nccu_splash_played_v3';

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState<boolean>(true);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore
    }

    const fadeStartMs = prefersReducedMotion ? 400 : 1380;
    const finishMs = prefersReducedMotion ? 600 : 1620;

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
          key="loop-nccu-splash-v3"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[1500] ambient-mesh-bg flex flex-col items-center justify-center select-none pointer-events-auto"
          aria-label="LOOP NCCU"
        >
          {/* Central Geometric Precision LOOP + Liquid Glass Dual Rings & Orb */}
          <div className="relative w-80 h-36 flex flex-col items-center justify-center">
            {/* Soft Ambient Center Glow */}
            <div className="absolute w-28 h-28 rounded-full bg-sky-300/35 dark:bg-sky-500/20 blur-3xl" />

            {/* SVG Geometric LOOP Path */}
            <svg
              viewBox="0 0 300 100"
              fill="none"
              className="w-72 h-24 overflow-visible relative z-10"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="loopGeomGrad" x1="0" y1="0" x2="300" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="50%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#A855F7" />
                </linearGradient>
              </defs>
              {/* Background trace outline */}
              <path
                d="M 25 75 L 25 25 M 25 75 L 55 75 M 82 25 C 68 25 60 38 60 50 C 60 62 68 75 82 75 C 96 75 104 62 104 50 C 104 38 96 25 82 25 Z M 125 25 C 111 25 103 38 103 50 C 103 62 111 75 125 75 C 139 75 147 62 147 50 C 147 38 139 25 125 25 Z M 168 25 L 168 75 M 168 25 L 196 25 M 168 50 L 190 50 M 168 75 L 196 75"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-slate-300/35 dark:text-white/12"
              />
              {/* Animated precision path */}
              <motion.path
                d="M 25 75 L 25 25 M 25 75 L 55 75 M 82 25 C 68 25 60 38 60 50 C 60 62 68 75 82 75 C 96 75 104 62 104 50 C 104 38 96 25 82 25 Z M 125 25 C 111 25 103 38 103 50 C 103 62 111 75 125 75 C 139 75 147 62 147 50 C 147 38 139 25 125 25 Z M 168 25 L 168 75 M 168 25 L 196 25 M 168 50 L 190 50 M 168 75 L 196 75"
                stroke="url(#loopGeomGrad)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.1 }
                    : { duration: 0.95, ease: [0.22, 1, 0.36, 1] }
                }
              />
            </svg>

            {/* NCCU Fade Up Wordmark */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.1 }
                  : { delay: 0.78, duration: 0.32, ease: [0.16, 1, 0.3, 1] }
              }
              className="mt-3 relative z-10"
            >
              <span className="text-xs sm:text-sm font-bold tracking-[0.35em] uppercase text-slate-800 dark:text-slate-100">
                NCCU
              </span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
