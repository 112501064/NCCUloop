import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Language } from '../types';

interface OrderCompleteGlowOverlayProps {
  visible: boolean;
  onFinish: () => void;
  lang: Language;
}

/**
 * Independent 1.6s non-blocking screen-edge emerald + amber gradient glow overlay
 * with centered animated SVG checkmark liquid glass pill.
 */
export const OrderCompleteGlowOverlay: React.FC<OrderCompleteGlowOverlayProps> = ({
  visible,
  onFinish,
  lang,
}) => {
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      onFinish();
    }, 1620);
    return () => window.clearTimeout(timer);
  }, [visible, onFinish]);

  if (!visible) return null;

  const overlayContent = (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[99995] pointer-events-none overflow-hidden"
    >
      {/* Screen Perimeter Flowing Emerald (#10B981) + Warm Amber Gold (#F59E0B) Gradient Edge Glow */}
      <div className="order-complete-edge-glow absolute inset-0">
        {/* Bottom-up primary luminous rim */}
        <div
          className="absolute inset-x-0 bottom-0 h-32 blur-xl opacity-85"
          style={{
            background:
              'linear-gradient(to top, rgba(16, 185, 129, 0.52), rgba(245, 158, 11, 0.30) 55%, transparent)',
          }}
        />
        {/* Left flowing perimeter ribbon */}
        <div
          className="order-complete-edge-sweep absolute inset-y-0 left-0 w-14 blur-xl opacity-80"
          style={{
            background:
              'linear-gradient(to top, rgba(16, 185, 129, 0.56), rgba(245, 158, 11, 0.36) 55%, rgba(16, 185, 129, 0.16))',
          }}
        />
        {/* Right flowing perimeter ribbon */}
        <div
          className="order-complete-edge-sweep absolute inset-y-0 right-0 w-14 blur-xl opacity-80"
          style={{
            background:
              'linear-gradient(to top, rgba(245, 158, 11, 0.44), rgba(16, 185, 129, 0.48) 55%, rgba(245, 158, 11, 0.16))',
          }}
        />
        {/* Top soft crest halo */}
        <div
          className="absolute inset-x-0 top-0 h-20 blur-xl opacity-70"
          style={{
            background:
              'linear-gradient(to bottom, rgba(16, 185, 129, 0.34), rgba(245, 158, 11, 0.22) 55%, transparent)',
          }}
        />
        {/* Crisp inner 2px glowing border */}
        <div
          className="absolute inset-1.5 rounded-[28px]"
          style={{
            boxShadow:
              'inset 0 0 28px rgba(16, 185, 129, 0.34), inset 0 0 18px rgba(245, 158, 11, 0.24)',
          }}
        />
      </div>

      {/* Center-Top High-Translucency Liquid Glass Confirmation Pill */}
      <div className="absolute inset-x-0 top-[14%] flex justify-center px-4">
        <div className="order-complete-pill inline-flex items-center gap-2.5 px-5 py-3 rounded-full bg-white/78 dark:bg-[#18191D]/82 backdrop-blur-2xl backdrop-saturate-[165%] border border-white/90 dark:border-white/25 shadow-[0_18px_46px_rgba(16,185,129,0.22),0_8px_24px_rgba(245,158,11,0.12),inset_0_1px_1px_rgba(255,255,255,0.95)]">
          <span
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 border border-emerald-300/70 dark:border-emerald-400/40"
            style={{
              background:
                'linear-gradient(135deg, rgba(16,185,129,0.18), rgba(245,158,11,0.16))',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 13l4 4L19 7" className="order-complete-check-path" />
            </svg>
          </span>
          <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            {lang === 'zh' ? '訂單已完成 · 感謝互助' : 'Order Completed · Thanks for Helping'}
          </span>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(overlayContent, document.body)
    : overlayContent;
};
