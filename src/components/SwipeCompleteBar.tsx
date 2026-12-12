import React, { useRef, useState } from 'react';
import { Check, ChevronRight, Loader2 } from 'lucide-react';
import { Language } from '../types';
import { triggerHaptic } from '../utils/haptics';

interface SwipeCompleteBarProps {
  onComplete: () => Promise<void> | void;
  disabled?: boolean;
  lang: Language;
}

const THUMB_SIZE = 40;
const TRACK_PADDING = 4;
const COMPLETION_THRESHOLD = 0.85;

export const SwipeCompleteBar: React.FC<SwipeCompleteBarProps> = ({
  onComplete,
  disabled = false,
  lang,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(1);
  const lastTickStepRef = useRef(0);
  const completingRef = useRef(false);

  const [progress, setProgress] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const computeMaxTravel = () => {
    const trackWidth = trackRef.current?.clientWidth || 260;
    return Math.max(40, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || isSubmitting || completingRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setIsDragging(true);
    startXRef.current = e.clientX - progress * computeMaxTravel();
    maxTravelRef.current = computeMaxTravel();
    lastTickStepRef.current = Math.floor(progress / 0.2);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled || isSubmitting || completingRef.current) return;
    const travel = maxTravelRef.current;
    const deltaX = e.clientX - startXRef.current;
    const next = Math.max(0, Math.min(1, deltaX / travel));
    setProgress(next);

    const step = Math.floor(next / 0.2);
    if (step > lastTickStepRef.current && step >= 1 && step <= 4) {
      lastTickStepRef.current = step;
      triggerHaptic('tick');
    } else if (step < lastTickStepRef.current) {
      lastTickStepRef.current = step;
    }
  };

  const finishSwipe = async (finalProgress: number) => {
    draggingRef.current = false;
    setIsDragging(false);

    if (finalProgress >= COMPLETION_THRESHOLD && !completingRef.current) {
      completingRef.current = true;
      setProgress(1);
      setIsSubmitting(true);
      triggerHaptic('success');
      try {
        await onComplete();
      } catch {
        completingRef.current = false;
        setProgress(0);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      setProgress(0);
      lastTickStepRef.current = 0;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
    const travel = maxTravelRef.current;
    const deltaX = e.clientX - startXRef.current;
    const finalProgress = Math.max(0, Math.min(1, deltaX / travel));
    void finishSwipe(finalProgress);
  };

  const handlePointerCancel = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    setProgress(0);
    lastTickStepRef.current = 0;
  };

  const maxTravel = computeMaxTravel();
  const thumbTranslateX = progress * maxTravel;
  const fillWidthPercent = Math.min(100, Math.max(0, progress * 100));
  const isArmed = progress >= COMPLETION_THRESHOLD;

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={lang === 'zh' ? '向右滑動完成訂單' : 'Swipe right to complete order'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      tabIndex={disabled || isSubmitting ? -1 : 0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled && !isSubmitting) {
          e.preventDefault();
          void finishSwipe(1);
        }
      }}
      className={`relative w-full min-h-[48px] h-[48px] rounded-full overflow-hidden select-none touch-none bg-white/55 dark:bg-white/[0.08] backdrop-blur-2xl backdrop-saturate-[165%] border border-white/80 dark:border-white/20 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06),0_10px_26px_rgba(15,23,42,0.08)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.35),0_10px_26px_rgba(0,0,0,0.4)] ${
        disabled || isSubmitting ? 'opacity-70 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      {/* Smooth Liquid Glass Progress Fill */}
      <div
        aria-hidden="true"
        style={{
          width: `calc(${THUMB_SIZE + TRACK_PADDING * 2}px + (100% - ${THUMB_SIZE + TRACK_PADDING * 2}px) * ${progress})`,
          transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
        className={`absolute inset-y-0 left-0 rounded-full pointer-events-none ${
          isDragging ? 'transition-none' : 'transition-[width,opacity] duration-[360ms]'
        } ${
          isArmed
            ? 'bg-gradient-to-r from-emerald-400/45 via-emerald-400/35 to-amber-300/40 dark:from-emerald-500/40 dark:to-amber-400/35'
            : 'bg-gradient-to-r from-emerald-400/28 via-emerald-300/20 to-white/35 dark:from-emerald-400/25 dark:to-white/10'
        }`}
      />

      {/* Centered Label Hint */}
      <div
        style={{
          opacity: Math.max(0, 1 - progress * 1.35),
        }}
        className="absolute inset-0 flex items-center justify-center pointer-events-none px-12"
      >
        <span className="text-xs font-bold tracking-wide text-slate-800 dark:text-neutral-100 whitespace-nowrap">
          {lang === 'zh' ? '向右滑動完成訂單 ➔' : 'Swipe right to complete ➔'}
        </span>
      </div>

      {/* Armed Hint on Threshold */}
      {isArmed && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-12">
          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200 whitespace-nowrap">
            {isSubmitting
              ? lang === 'zh'
                ? '結案寫入中...'
                : 'Completing...'
              : lang === 'zh'
                ? '放開以確認結案'
                : 'Release to Complete'}
          </span>
        </div>
      )}

      {/* Left Glossy Frosted Circular Thumb */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        style={{
          width: `${THUMB_SIZE}px`,
          height: `${THUMB_SIZE}px`,
          transform: `translate3d(${thumbTranslateX}px, 0, 0)`,
          transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
        className={`absolute top-1 left-1 z-10 rounded-full flex items-center justify-center bg-white/95 dark:bg-white text-slate-900 border border-white shadow-[0_4px_14px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,1)] ${
          isDragging ? 'scale-[1.06] transition-none' : 'transition-transform duration-[380ms]'
        }`}
      >
        {isSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
        ) : isArmed || fillWidthPercent >= 85 ? (
          <Check className="w-4 h-4 text-emerald-600 stroke-[2.8]" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-800 stroke-[2.5]" />
        )}
      </div>
    </div>
  );
};
