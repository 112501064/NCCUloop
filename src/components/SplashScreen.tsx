import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SPLASH_SESSION_KEY = 'loop_nccu_splash_played_v2';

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

    const fadeStartMs = prefersReducedMotion ? 400 : 1550;
    const finishMs = prefersReducedMotion ? 650: 1850;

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
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[1500] ambient-mesh-bg flex flex-col items-center justify-center select-none pointer-events-auto"
          aria-label="LOOP NCCU"
        >
          {/* Central Animated LOOP Cursive/Geometric Stroke Drawing + Glowing Orb */}
          <div className="relative w-72 h-36 flex flex-col items-center justify-center">
            {/* Soft Ambient Center Glow */}
            <div className="absolute w-24 h-24 rounded-full bg-sky-300/30 dark:bg-sky-500/20 blur-2xl" />

            {/* SVG Path Writing LOOP */}
            <svg
              viewBox="0 0 280 90"
              fill="none"
              className="w-64 h-20 overflow-visible relative z-10"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="loopPathGrad" x1="0" y1="0" x2="280" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="50%" stopColor="#818CF8" />
                  <stop offset="100%" stopColor="#C084FC" />
                </linearGradient>
              </defs>
              {/* Background faint guide */}
              <path
                d="M 22 70 C 12 70 8 50 18 35 C 28 20 48 20 54 45 C 60 70 42 75 32 60 M 82 20 L 82 70 C 82 75 92 75 98 70 L 115 50 M 138 20 L 138 70 M 138 45 L 158 45 M 180 20 L 180 70 M 180 20 L 202 20 M 180 45 L 198 45 M 180 70 L 202 70 M 224 20 L 224 70 M 224 20 L 248 20 M 224 45 L 244 45 M 224 70 L 248 70"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-slate-300/30 dark:text-white/10"
              />
              {/* Animated drawing path */}
              <motion.path
                d="M 22 70 C 12 70 8 50 18 35 C 28 20 48 20 54 45 C 60 70 42 75 32 60 M 82 20 L 82 70 C 82 75 92 75 98 70 L 115 50 M 138 20 L 138 70 M 138 45 L 158 45 M 180 20 L 180 70 M 180 20 L 202 20 M 180 45 L 198 45 M 180 70 L 202 70 M 224 20 L 224 70 M 224 20 L 248 20 M 224 45 L 244 45 M 224 70 L 248 70"
                stroke="url(#loopPathGrad)"
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.1 }
                    : { duration: 1.15, ease: [0.22, 1, 0.36, 1] }
                }
              />
            </svg>

            {/* NCCU Fade Up Wordmark */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.1 }
                  : { delay: 0.95, duration: 0.38, ease: [0.16, 1, 0.3, 1] }
              }
              className="mt-3 relative z-10"
            >
              <span className="text-sm sm:text-base font-bold tracking-[0.35em] uppercase text-slate-800 dark:text-slate-100">
                NCCU
              </span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
