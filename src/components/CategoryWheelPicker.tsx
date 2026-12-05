import React, { useEffect, useRef } from 'react';
import { Language } from '../types';
import {
  PrimaryTaskCategory,
  SEVEN_TASK_CATEGORIES,
} from '../utils/categories';
import {
  Car,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  SearchCheck,
  ShoppingBag,
  Siren,
  Users,
  Utensils,
} from 'lucide-react';

interface CategoryWheelPickerProps {
  value: PrimaryTaskCategory;
  onChange: (category: PrimaryTaskCategory) => void;
  disabled?: boolean;
  lang: Language;
}

const ITEM_HEIGHT = 44;

function getWheelIcon(cat: PrimaryTaskCategory, active: boolean): React.ReactNode {
  const cls =
    cat === 'emergency'
      ? active
        ? 'w-4 h-4 text-rose-600 dark:text-rose-400'
        : 'w-3.5 h-3.5 text-rose-400 dark:text-rose-500'
      : active
        ? 'w-4 h-4 text-slate-900 dark:text-slate-50'
        : 'w-3.5 h-3.5 text-slate-400 dark:text-slate-500';

  switch (cat) {
    case 'leftovers':
      return <Utensils className={cls} strokeWidth={1.8} />;
    case 'emergency':
      return <Siren className={cls} strokeWidth={1.8} />;
    case 'lost_found':
      return <SearchCheck className={cls} strokeWidth={1.8} />;
    case 'marketplace':
      return <ShoppingBag className={cls} strokeWidth={1.8} />;
    case 'traffic':
      return <Car className={cls} strokeWidth={1.8} />;
    case 'group_buy':
      return <Users className={cls} strokeWidth={1.8} />;
    case 'tutor':
      return <GraduationCap className={cls} strokeWidth={1.8} />;
  }
}

export const CategoryWheelPicker: React.FC<CategoryWheelPickerProps> = ({
  value,
  onChange,
  disabled = false,
  lang,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const programmaticRef = useRef<boolean>(false);

  const selectedIndex = Math.max(
    0,
    SEVEN_TASK_CATEGORIES.findIndex((c) => c.id === value)
  );

  // Sync scroll position when `value` changes externally or on mount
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
  }, [selectedIndex]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const selectByIndex = (idx: number) => {
    if (disabled) return;
    const clamped = Math.max(0, Math.min(SEVEN_TASK_CATEGORIES.length - 1, idx));
    const el = scrollRef.current;
    if (el) {
      programmaticRef.current = true;
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
      window.setTimeout(() => {
        programmaticRef.current = false;
      }, 320);
    }
    const nextCat = SEVEN_TASK_CATEGORIES[clamped];
    if (nextCat && nextCat.id !== value) {
      onChange(nextCat.id);
    }
  };

  const handleScroll = () => {
    if (disabled || programmaticRef.current) return;
    if (scrollTimerRef.current) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      const el = scrollRef.current;
      if (!el) return;
      const idx = Math.max(
        0,
        Math.min(
          SEVEN_TASK_CATEGORIES.length - 1,
          Math.round(el.scrollTop / ITEM_HEIGHT)
        )
      );
      const target = SEVEN_TASK_CATEGORIES[idx];
      if (target && target.id !== value) {
        onChange(target.id);
      }
    }, 80);
  };

  return (
    <div
      className={`relative rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden select-none ${
        disabled ? 'opacity-65 pointer-events-none' : ''
      }`}
    >
      {/* Center Highlight Drum Band */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-[44px] h-[44px] bg-stone-50/90 dark:bg-slate-700/60 border-y border-slate-200 dark:border-slate-600 pointer-events-none z-0"
      />

      {/* Top & Bottom Cylindrical Fade Gradients */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[44px] bg-gradient-to-b from-white via-white/85 dark:from-slate-800 dark:via-slate-800/85 to-transparent pointer-events-none z-10"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[44px] bg-gradient-to-t from-white via-white/85 dark:from-slate-800 dark:via-slate-800/85 to-transparent pointer-events-none z-10"
      />

      {/* Scroll-Snap Picker Wheel Viewport */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="listbox"
        aria-label={lang === 'zh' ? '任務分類滾動輪盤' : 'Task Category Wheel'}
        className="relative z-10 h-[132px] overflow-y-auto snap-y snap-mandatory scrollbar-none pr-12"
      >
        {/* Top padding spacer so index 0 centers */}
        <div style={{ height: ITEM_HEIGHT }} aria-hidden="true" />

        {SEVEN_TASK_CATEGORIES.map((cat, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={cat.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => selectByIndex(idx)}
              style={{ height: ITEM_HEIGHT }}
              className={`w-full px-4 snap-center flex items-center justify-between gap-2 transition-all cursor-pointer ${
                isSelected
                  ? 'text-slate-900 dark:text-slate-50 font-bold scale-100 opacity-100'
                  : 'text-slate-400 dark:text-slate-500 font-medium scale-[0.97] opacity-75 hover:opacity-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {getWheelIcon(cat.id, isSelected)}
                <span className="text-xs sm:text-sm truncate">
                  {lang === 'zh' ? cat.labelZh : cat.labelEn}
                </span>
              </span>
              <span
                className={`text-[11px] truncate hidden sm:inline ${
                  isSelected ? 'text-slate-500 dark:text-slate-300 font-normal' : 'text-slate-300 dark:text-slate-600'
                }`}
              >
                {lang === 'zh' ? cat.shortDescZh : cat.shortDescEn}
              </span>
            </button>
          );
        })}

        {/* Bottom padding spacer so last index centers */}
        <div style={{ height: ITEM_HEIGHT }} aria-hidden="true" />
      </div>

      {/* Desktop & Accessibility Stepper Controls */}
      {!disabled && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1">
          <button
            type="button"
            aria-label={lang === 'zh' ? '上一個分類' : 'Previous category'}
            disabled={selectedIndex === 0}
            onClick={() => selectByIndex(selectedIndex - 1)}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 bg-white/95 dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 disabled:opacity-35 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer disabled:cursor-not-allowed shadow-2xs"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label={lang === 'zh' ? '下一個分類' : 'Next category'}
            disabled={selectedIndex === SEVEN_TASK_CATEGORIES.length - 1}
            onClick={() => selectByIndex(selectedIndex + 1)}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 bg-white/95 dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 disabled:opacity-35 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer disabled:cursor-not-allowed shadow-2xs"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
