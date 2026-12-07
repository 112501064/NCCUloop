import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface WheelPickerOption<T extends string = string> {
  id: T;
  label: string;
  desc?: string;
  icon?: React.ReactNode;
}

interface WheelPickerProps<T extends string = string> {
  options: WheelPickerOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

const ITEM_HEIGHT = 44;

export function WheelPicker<T extends string = string>({
  options,
  value,
  onChange,
  disabled = false,
  ariaLabel = '滾動選擇輪盤',
}: WheelPickerProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const programmaticRef = useRef<boolean>(false);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.id === value)
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = selectedIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      programmaticRef.current = true;
      el.scrollTo({ top: targetTop, behavior: 'smooth' });
      window.setTimeout(() => {
        programmaticRef.current = false;
      }, 320);
    }
  }, [selectedIndex, options.length]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const selectByIndex = (idx: number) => {
    if (disabled || options.length === 0) return;
    const clamped = Math.max(0, Math.min(options.length - 1, idx));
    const el = scrollRef.current;
    if (el) {
      programmaticRef.current = true;
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
      window.setTimeout(() => {
        programmaticRef.current = false;
      }, 320);
    }
    const next = options[clamped];
    if (next && next.id !== value) {
      onChange(next.id);
    }
  };

  const handleScroll = () => {
    if (disabled || programmaticRef.current || options.length === 0) return;
    if (scrollTimerRef.current) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      const el = scrollRef.current;
      if (!el) return;
      const idx = Math.max(
        0,
        Math.min(options.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT))
      );
      const target = options[idx];
      if (target && target.id !== value) {
        onChange(target.id);
      }
    }, 80);
  };

  return (
    <div
      className={`relative rounded-2xl border border-white/70 dark:border-white/15 bg-white/55 dark:bg-white/[0.06] backdrop-blur-xl overflow-hidden select-none ${
        disabled ? 'opacity-60 pointer-events-none' : ''
      }`}
    >
      {/* Center Highlight Drum Band */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-[44px] h-[44px] bg-slate-900/[0.06] dark:bg-white/[0.09] border-y border-white/75 dark:border-white/15 pointer-events-none z-0"
      />

      {/* Top & Bottom Cylindrical Fade Gradients */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[44px] bg-gradient-to-b from-white/85 via-white/55 dark:from-[#18191D]/90 dark:via-[#18191D]/60 to-transparent pointer-events-none z-10"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[44px] bg-gradient-to-t from-white/85 via-white/55 dark:from-[#18191D]/90 dark:via-[#18191D]/60 to-transparent pointer-events-none z-10"
      />

      {/* Scroll-Snap Picker Wheel Viewport */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="listbox"
        aria-label={ariaLabel}
        className="relative z-10 h-[132px] overflow-y-auto snap-y snap-mandatory scrollbar-none pr-12"
      >
        <div style={{ height: ITEM_HEIGHT }} aria-hidden="true" />

        {options.map((opt, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={opt.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => selectByIndex(idx)}
              style={{ height: ITEM_HEIGHT }}
              className={`w-full px-4 snap-center flex items-center justify-between gap-2 transition-all cursor-pointer ${
                isSelected
                  ? 'text-slate-900 dark:text-neutral-50 font-bold scale-100 opacity-100'
                  : 'text-slate-400 dark:text-neutral-500 font-medium scale-[0.97] opacity-75 hover:opacity-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {opt.icon}
                <span className="text-xs sm:text-sm truncate">{opt.label}</span>
              </span>
              {opt.desc && (
                <span
                  className={`text-[11px] truncate hidden sm:inline ${
                    isSelected
                      ? 'text-slate-500 dark:text-neutral-300 font-normal'
                      : 'text-slate-300 dark:text-neutral-600'
                  }`}
                >
                  {opt.desc}
                </span>
              )}
            </button>
          );
        })}

        <div style={{ height: ITEM_HEIGHT }} aria-hidden="true" />
      </div>

      {!disabled && options.length > 1 && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1">
          <button
            type="button"
            disabled={selectedIndex === 0}
            onClick={() => selectByIndex(selectedIndex - 1)}
            className="w-8 h-8 rounded-lg border border-white/75 dark:border-white/15 bg-white/80 dark:bg-white/[0.1] hover:bg-white dark:hover:bg-white/[0.16] disabled:opacity-35 flex items-center justify-center text-slate-700 dark:text-neutral-200 cursor-pointer disabled:cursor-not-allowed shadow-2xs"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={selectedIndex === options.length - 1}
            onClick={() => selectByIndex(selectedIndex + 1)}
            className="w-8 h-8 rounded-lg border border-white/75 dark:border-white/15 bg-white/80 dark:bg-white/[0.1] hover:bg-white dark:hover:bg-white/[0.16] disabled:opacity-35 flex items-center justify-center text-slate-700 dark:text-neutral-200 cursor-pointer disabled:cursor-not-allowed shadow-2xs"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
