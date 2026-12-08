import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  SPRING_PHYSICS,
  TACTILE_SPRING,
} from '../utils/glass';
import { Language } from '../types';
import { Sparkles, Check } from 'lucide-react';

interface OnboardingTagsBubbleModalProps {
  initialSelectedTags?: string[];
  onComplete: (selectedTags: string[]) => void;
  lang: Language;
}

interface PresetBubbleTag {
  id: string;
  zh: string;
  en: string;
  sizeClass: string;
  offsetClass: string;
}

const PRESET_BUBBLE_TAGS: PresetBubbleTag[] = [
  { id: '#教材二手', zh: '教材二手', en: 'Textbooks', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: 'translate-y-0' },
  { id: '#共乘下山', zh: '共乘下山', en: 'Carpool', sizeClass: 'w-24 h-24 text-xs', offsetClass: '-translate-y-1.5' },
  { id: '#麥側取餐', zh: '麥側取餐', en: 'FoodPickup', sizeClass: 'w-[86px] h-[86px] text-[11px]', offsetClass: 'translate-y-1.5' },
  { id: '#英文家教', zh: '英文家教', en: 'Tutoring', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: '-translate-y-1' },
  { id: '#揪團運動', zh: '揪團運動', en: 'Sports', sizeClass: 'w-[88px] h-[88px] text-[11px]', offsetClass: 'translate-y-1' },
  { id: '#失物協尋', zh: '失物協尋', en: 'LostFound', sizeClass: 'w-24 h-24 text-xs', offsetClass: '-translate-y-0.5' },
  { id: '#宿舍代收', zh: '宿舍代收', en: 'DormParcel', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: '-translate-y-1.5' },
  { id: '#筆記共筆', zh: '筆記共筆', en: 'StudyNotes', sizeClass: 'w-[86px] h-[86px] text-[11px]', offsetClass: 'translate-y-1' },
  { id: '#宵夜剩食', zh: '宵夜剩食', en: 'Leftovers', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: 'translate-y-0' },
  { id: '#問卷互助', zh: '問卷互助', en: 'Surveys', sizeClass: 'w-[88px] h-[88px] text-[11px]', offsetClass: '-translate-y-1' },
  { id: '#借用工具', zh: '借用工具', en: 'ToolShare', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: 'translate-y-1' },
  { id: '#考前伴讀', zh: '考前伴讀', en: 'ExamStudy', sizeClass: 'w-24 h-24 text-xs', offsetClass: 'translate-y-0' },
];

const SELECTED_BUBBLE_TONES = [
  'bg-[#FB923C]/28 dark:bg-[#FB923C]/22 border border-[#FB923C]/45 dark:border-[#FB923C]/35 text-slate-900 dark:text-white shadow-[0_8px_22px_rgba(251,146,60,0.16),inset_0_1px_1px_rgba(255,255,255,0.85)]',
  'bg-[#5EEAD4]/28 dark:bg-[#5EEAD4]/22 border border-[#5EEAD4]/45 dark:border-[#5EEAD4]/35 text-slate-900 dark:text-white shadow-[0_8px_22px_rgba(94,234,212,0.16),inset_0_1px_1px_rgba(255,255,255,0.85)]',
  'bg-[#FBBF24]/28 dark:bg-[#FBBF24]/22 border border-[#FBBF24]/45 dark:border-[#FBBF24]/35 text-slate-900 dark:text-white shadow-[0_8px_22px_rgba(251,191,36,0.16),inset_0_1px_1px_rgba(255,255,255,0.85)]',
  'bg-[#E2E8F0]/50 dark:bg-white/20 border border-white/80 dark:border-white/30 text-slate-900 dark:text-white shadow-[0_8px_22px_rgba(15,23,42,0.10),inset_0_1px_1px_rgba(255,255,255,0.85)]',
] as const;

export const OnboardingTagsBubbleModal: React.FC<OnboardingTagsBubbleModalProps> = ({
  initialSelectedTags = [],
  onComplete,
  lang,
}) => {
  const [selected, setSelected] = useState<string[]>(initialSelectedTags);

  const toggleTag = (tagId: string) => {
    setSelected((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const content = (
    <div
      className={`fixed inset-0 z-[99990] w-screen h-[100dvh] flex items-center justify-center p-4 overflow-y-auto ${GLASS_MODAL_BACKDROP}`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative max-w-md w-full rounded-[28px] p-6 sm:p-7 space-y-5 overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Localized Bottom Monochrome Glow */}
        <div
          className="absolute -bottom-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full pointer-events-none blur-[65px] bg-white/40 dark:bg-white/10"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-1.5 text-center pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'zh' ? '個性化校園泡泡圈' : 'Campus Bubble Interests'}</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-neutral-50">
            {lang === 'zh' ? '選擇你感興趣的互助話題' : 'Pick Your Campus Topics'}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
            {lang === 'zh'
              ? '點選圓形玻璃氣泡即可追蹤感興趣的任務動態（可隨時修改）'
              : 'Tap circular glass bubbles to follow topics (editable anytime in Profile)'}
          </p>
        </div>

        {/* Organic Staggered True-Circle Glass Bubble Cluster */}
        <motion.div
          layout
          className="relative z-10 flex flex-wrap items-center justify-center gap-3 py-2.5"
        >
          {PRESET_BUBBLE_TAGS.map((tag, idx) => {
            const isSelected = selected.includes(tag.id);
            const selectedToneClass = SELECTED_BUBBLE_TONES[idx % SELECTED_BUBBLE_TONES.length];
            return (
              <motion.button
                key={tag.id}
                layout
                type="button"
                whileTap={{ scale: 0.93 }}
                animate={{ scale: isSelected ? 1.07 : 1 }}
                transition={TACTILE_SPRING}
                onClick={() => toggleTag(tag.id)}
                className={`relative aspect-square rounded-full flex flex-col items-center justify-center gap-1 p-2 text-center font-semibold cursor-pointer select-none transition-colors ${tag.sizeClass} ${tag.offsetClass} ${
                  isSelected
                    ? `${selectedToneClass} font-bold backdrop-blur-xl`
                    : 'bg-white/45 dark:bg-white/[0.07] hover:bg-white/65 dark:hover:bg-white/[0.13] border border-white/60 dark:border-white/15 text-slate-700 dark:text-neutral-200 backdrop-blur-xl shadow-[0_4px_14px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.7)]'
                }`}
              >
                {isSelected && (
                  <span className="w-4 h-4 rounded-full bg-white/75 dark:bg-white/20 flex items-center justify-center shrink-0 shadow-2xs">
                    <Check className="w-2.5 h-2.5 text-slate-900 dark:text-white" strokeWidth={3} />
                  </span>
                )}
                <span className="leading-tight px-1 break-words">
                  {lang === 'zh' ? tag.zh : tag.en}
                </span>
              </motion.button>
            );
          })}
        </motion.div>

        <div className="relative z-10 space-y-2 pt-1">
          <button
            type="button"
            onClick={() => onComplete(selected)}
            className={`w-full py-3.5 px-5 rounded-full text-xs font-bold cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
          >
            {selected.length > 0
              ? lang === 'zh'
                ? `完成設定（已選 ${selected.length} 個）`
                : `Done (${selected.length} Selected)`
              : lang === 'zh'
                ? '完成並進入大廳'
                : 'Done & Enter Lobby'}
          </button>

          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => setSelected([])}
              className="w-full py-1.5 text-[11px] font-medium text-slate-400 dark:text-neutral-500 hover:text-slate-700 dark:hover:text-neutral-200 cursor-pointer"
            >
              {lang === 'zh' ? '清除重選' : 'Clear Selection'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
