import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SPLASH_SESSION_KEY = 'loop_nccu_splash_played_v2';

const PATH_L = 'M 30 20 L 30 58 Q 30 68 40 68 L 66 68';
const PATH_O1 = 'M 106 20 A 24 24 0 1 0 106 68 A 24 24 0 1 0 106 20';
const PATH_O2 = 'M 142 20 A 24 24 0 1 0 142 68 A 24 24 0 1 0 142 20';
const PATH_P = 'M 188 68 L 188 20 L 214 20 A 14.5 14.5 0 0 1 214 49 L 188 49';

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

    const fadeStartMs = prefersReducedMotion ? 350 : 1200;
    const finishMs = prefersReducedMotion ? 580 : 1460;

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

  const drawTransition = (delay: number, duration: number) =>
    prefersReducedMotion
      ? { duration: 0.08 }
      : { delay, duration, ease: [0.22, 1, 0.36, 1] as const };

  const content = (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="loop-nccu-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 w-screen h-[100dvh] z-[99999] ambient-mesh-bg flex flex-col items-center justify-center select-none pointer-events-auto overflow-hidden"
          aria-label="LOOP NCCU"
        >
          {/* Multi-Color Category Ambient Entry Orbs */}
          <div className="mesh-orb mesh-orb-1 !bg-[#38BDF8]/20 dark:!bg-[#38BDF8]/10" aria-hidden="true" />
          <div className="mesh-orb mesh-orb-2 !bg-[#C084FC]/18 dark:!bg-[#C084FC]/10" aria-hidden="true" />
          <div className="mesh-orb mesh-orb-3 !bg-[#34D399]/18 dark:!bg-[#F472B6]/10" aria-hidden="true" />

          {/* Central Geometric Precision LOOP + Interlocked Glass Rings */}
          <div className="relative w-72 h-36 flex flex-col items-center justify-center">
            {/* Soft Ambient Center Glow */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0.6, scale: 1 } : { opacity: 0.2, scale: 0.85 }}
              animate={{ opacity: 0.75, scale: 1.05 }}
              transition={prefersReducedMotion ? { duration: 0.1 } : { duration: 0.9, ease: 'easeOut' }}
              className="absolute w-36 h-24 rounded-full bg-white/70 dark:bg-white/12 blur-2xl"
            />

            {/* Crystal Light Orb Sweep Across Letters */}
            {!prefersReducedMotion && (
              <motion.div
                initial={{ x: -115, opacity: 0, scale: 0.7 }}
                animate={{
                  x: [-115, -20, 45, 110],
                  opacity: [0, 1, 0.95, 0],
                  scale: [0.7, 1.15, 1.05, 0.75],
                }}
                transition={{ duration: 0.98, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute top-7 w-12 h-12 rounded-full bg-white/95 dark:bg-white/80 blur-md shadow-[0_0_24px_rgba(255,255,255,0.65)] z-20"
              />
            )}

            {/* Geometric Precision SVG Wordmark */}
            <svg
              viewBox="0 0 250 88"
              fill="none"
              className="w-64 h-22 overflow-visible relative z-10"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="loopGlassStroke"
                  x1="20"
                  y1="16"
                  x2="232"
                  y2="72"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#334155" stopOpacity="0.92" />
                  <stop offset="42%" stopColor="#64748B" stopOpacity="0.92" />
                  <stop offset="76%" stopColor="#CBD5E1" stopOpacity="0.94" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.98" />
                </linearGradient>
                <linearGradient
                  id="loopGlassSpecular"
                  x1="20"
                  y1="16"
                  x2="232"
                  y2="72"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                  <stop offset="50%" stopColor="#F1F5F9" stopOpacity="0.78" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.95" />
                </linearGradient>
                <filter id="loopSoftBloom" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Translucent Frosted Guide Silhouette */}
              <g
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-white/50 dark:text-white/10"
              >
                <path d={PATH_L} />
                <path d={PATH_O1} />
                <path d={PATH_O2} />
                <path d={PATH_P} />
              </g>

              {/* Layered Frosted Glass Animated Strokes */}
              <g
                stroke="url(#loopGlassStroke)"
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#loopSoftBloom)"
              >
                <motion.path
                  d={PATH_L}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={drawTransition(0.02, 0.36)}
                />
                <motion.path
                  d={PATH_O1}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.92 }}
                  transition={drawTransition(0.16, 0.48)}
                />
                <motion.path
                  d={PATH_O2}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.88 }}
                  transition={drawTransition(0.32, 0.48)}
                />
                <motion.path
                  d={PATH_P}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={drawTransition(0.48, 0.42)}
                />
              </g>

              {/* Crisp Inner Specular Glass Edge */}
              <g
                stroke="url(#loopGlassSpecular)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <motion.path
                  d={PATH_L}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.9 }}
                  transition={drawTransition(0.05, 0.36)}
                />
                <motion.path
                  d={PATH_O1}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.85 }}
                  transition={drawTransition(0.19, 0.48)}
                />
                <motion.path
                  d={PATH_O2}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.85 }}
                  transition={drawTransition(0.35, 0.48)}
                />
                <motion.path
                  d={PATH_P}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.9 }}
                  transition={drawTransition(0.51, 0.42)}
                />
              </g>
            </svg>

            {/* NCCU Fade Up Wordmark */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.08 }
                  : { delay: 0.68, duration: 0.32, ease: [0.16, 1, 0.3, 1] }
              }
              className="mt-2.5 relative z-10"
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

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
