import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  FROSTED_GLOW_CAPSULE_CARD,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  MISTY_ICE_BLUE_GLOW,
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
  { id: '#教材二手', zh: '#教材二手', en: '#Textbooks', sizeClass: 'px-4 py-2.5 text-xs', offsetClass: 'translate-y-0' },
  { id: '#共乘下山', zh: '#共乘下山', en: '#Carpool', sizeClass: 'px-5 py-3 text-sm', offsetClass: '-translate-y-1' },
  { id: '#麥側取餐', zh: '#麥側取餐', en: '#FoodPickup', sizeClass: 'px-4 py-2.5 text-xs', offsetClass: 'translate-y-1' },
  { id: '#英文家教', zh: '#英文家教', en: '#Tutoring', sizeClass: 'px-4.5 py-2.5 text-xs', offsetClass: '-translate-y-0.5' },
  { id: '#揪團運動', zh: '#揪團運動', en: '#Sports', sizeClass: 'px-4 py-2.5 text-xs', offsetClass: 'translate-y-1' },
  { id: '#失物協尋', zh: '#失物協尋', en: '#LostFound', sizeClass: 'px-5 py-3 text-sm', offsetClass: 'translate-y-0' },
  { id: '#宿舍代收', zh: '#宿舍代收', en: '#DormParcel', sizeClass: 'px-4 py-2.5 text-xs', offsetClass: '-translate-y-1' },
  { id: '#筆記共筆', zh: '#筆記共筆', en: '#StudyNotes', sizeClass: 'px-4 py-2.5 text-xs', offsetClass: 'translate-y-0.5' },
  { id: '#宵夜剩食', zh: '#宵夜剩食', en: '#Leftovers', sizeClass: 'px-4.5 py-2.5 text-xs', offsetClass: 'translate-y-0' },
  { id: '#問卷互助', zh: '#問卷互助', en: '#Surveys', sizeClass: 'px-4 py-2.5 text-xs', offsetClass: '-translate-y-0.5' },
  { id: '#借用工具', zh: '#借用工具', en: '#ToolShare', sizeClass: 'px-4 py-2.5 text-xs', offsetClass: 'translate-y-1' },
  { id: '#考前伴讀', zh: '#考前伴讀', en: '#ExamStudy', sizeClass: 'px-4.5 py-2.5 text-xs', offsetClass: 'translate-y-0' },
];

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

  return (
    <div
      className={`fixed inset-0 z-[125] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative max-w-md w-full p-6 sm:p-7 space-y-5 bg-white/75 dark:bg-[#18191D]/85 ${FROSTED_GLOW_CAPSULE_CARD}`}
      >
        {/* Localized Bottom Ambient Glow */}
        <div
          className="absolute -bottom-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full pointer-events-none blur-[65px] bg-sky-400/30 dark:bg-sky-400/20"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-1.5 text-center pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/55 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 text-[11px] font-bold text-sky-700 dark:text-sky-300 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'zh' ? '個性化校園泡泡圈' : 'Campus Bubble Interests'}</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-neutral-50">
            {lang === 'zh' ? '選擇你感興趣的互助話題' : 'Pick Your Campus Topics'}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
            {lang === 'zh'
              ? '點選玻璃氣泡即可追蹤感興趣的任務動態（也可隨時在個人資料修改）'
              : 'Tap liquid glass bubbles to follow topics (editable anytime in Profile)'}
          </p>
        </div>

        {/* Organic Staggered Liquid Glass Bubble Picker */}
        <motion.div
          layout
          className="relative z-10 flex flex-wrap items-center justify-center gap-2.5 py-2"
        >
          {PRESET_BUBBLE_TAGS.map((tag) => {
            const isSelected = selected.includes(tag.id);
            return (
              <motion.button
                key={tag.id}
                layout
                type="button"
                whileTap={{ scale: 0.94 }}
                animate={{ scale: isSelected ? 1.07 : 1 }}
                transition={TACTILE_SPRING}
                onClick={() => toggleTag(tag.id)}
                className={`rounded-full font-semibold cursor-pointer select-none inline-flex items-center gap-1.5 transition-colors ${tag.sizeClass} ${tag.offsetClass} ${
                  isSelected
                    ? `${MISTY_ICE_BLUE_GLOW} shadow-[0_0_22px_rgba(56,189,248,0.42)] ring-1 ring-sky-300/60 dark:ring-sky-300/40 font-bold`
                    : 'bg-white/45 dark:bg-white/[0.06] hover:bg-white/70 dark:hover:bg-white/[0.12] border border-white/75 dark:border-white/14 text-slate-700 dark:text-neutral-200 backdrop-blur-xl shadow-2xs'
                }`}
              >
                {isSelected && <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" />}
                <span>{lang === 'zh' ? tag.zh : tag.en}</span>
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
};
