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
import { getCategoryMeta, PrimaryTaskCategory } from '../utils/categories';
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
  category: PrimaryTaskCategory;
  sizeClass: string;
  offsetClass: string;
  floatDelay: number;
}

const PRESET_BUBBLE_TAGS: PresetBubbleTag[] = [
  { id: '#教材二手', zh: '教材二手', en: 'Textbooks', category: 'marketplace', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: 'translate-y-0', floatDelay: 0 },
  { id: '#共乘下山', zh: '共乘下山', en: 'Carpool', category: 'traffic', sizeClass: 'w-24 h-24 text-xs', offsetClass: '-translate-y-1.5', floatDelay: 0.25 },
  { id: '#麥側取餐', zh: '麥側取餐', en: 'FoodPickup', category: 'group_buy', sizeClass: 'w-[86px] h-[86px] text-[11px]', offsetClass: 'translate-y-1.5', floatDelay: 0.5 },
  { id: '#英文家教', zh: '英文家教', en: 'Tutoring', category: 'tutor', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: '-translate-y-1', floatDelay: 0.75 },
  { id: '#揪團運動', zh: '揪團運動', en: 'Sports', category: 'group_buy', sizeClass: 'w-[88px] h-[88px] text-[11px]', offsetClass: 'translate-y-1', floatDelay: 0.35 },
  { id: '#失物協尋', zh: '失物協尋', en: 'LostFound', category: 'lost_found', sizeClass: 'w-24 h-24 text-xs', offsetClass: '-translate-y-0.5', floatDelay: 0.6 },
  { id: '#宿舍代收', zh: '宿舍代收', en: 'DormParcel', category: 'other', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: '-translate-y-1.5', floatDelay: 0.9 },
  { id: '#筆記共筆', zh: '筆記共筆', en: 'StudyNotes', category: 'tutor', sizeClass: 'w-[86px] h-[86px] text-[11px]', offsetClass: 'translate-y-1', floatDelay: 0.15 },
  { id: '#宵夜剩食', zh: '宵夜剩食', en: 'Leftovers', category: 'leftovers', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: 'translate-y-0', floatDelay: 0.45 },
  { id: '#問卷互助', zh: '問卷互助', en: 'Surveys', category: 'online_survey', sizeClass: 'w-[88px] h-[88px] text-[11px]', offsetClass: '-translate-y-1', floatDelay: 0.7 },
  { id: '#借用工具', zh: '借用工具', en: 'ToolShare', category: 'emergency', sizeClass: 'w-20 h-20 text-[11px]', offsetClass: 'translate-y-1', floatDelay: 0.95 },
  { id: '#考前伴讀', zh: '考前伴讀', en: 'ExamStudy', category: 'tutor', sizeClass: 'w-24 h-24 text-xs', offsetClass: 'translate-y-0', floatDelay: 0.4 },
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
        {/* Multi-color Translucent Category Ambient Glows */}
        <div
          className="absolute -top-16 -left-14 w-56 h-56 rounded-full pointer-events-none blur-[65px] bg-[#38BDF8]/22 dark:bg-[#38BDF8]/12"
          aria-hidden="true"
        />
        <div
          className="absolute -top-12 -right-14 w-56 h-56 rounded-full pointer-events-none blur-[65px] bg-[#C084FC]/20 dark:bg-[#C084FC]/12"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full pointer-events-none blur-[65px] bg-[#34D399]/18 dark:bg-[#F472B6]/10"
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
              ? '點選對應分類色系的玻璃氣泡，追蹤感興趣的任務動態（可隨時修改）'
              : 'Tap category-colored glass bubbles to follow topics (editable anytime)'}
          </p>
        </div>

        {/* Organic Staggered True-Circle Category-Synced Glass Bubble Cluster */}
        <motion.div
          layout
          className="relative z-10 flex flex-wrap items-center justify-center gap-3 py-2.5"
        >
          {PRESET_BUBBLE_TAGS.map((tag, idx) => {
            const isSelected = selected.includes(tag.id);
            const catMeta = getCategoryMeta(tag.category);
            return (
              <motion.button
                key={tag.id}
                layout
                type="button"
                whileTap={{ scale: 0.93 }}
                animate={{
                  scale: isSelected ? 1.07 : 1,
                  y: [0, idx % 2 === 0 ? -3 : 3, 0],
                }}
                transition={{
                  scale: TACTILE_SPRING,
                  y: {
                    repeat: Infinity,
                    duration: 3.4 + (idx % 4) * 0.35,
                    ease: 'easeInOut',
                    delay: tag.floatDelay,
                  },
                }}
                onClick={() => toggleTag(tag.id)}
                className={`relative aspect-square rounded-full flex flex-col items-center justify-center gap-1 p-2 text-center cursor-pointer select-none backdrop-blur-xl transition-colors ${tag.sizeClass} ${tag.offsetClass} ${
                  isSelected
                    ? `${catMeta.bubbleSelectedClass} font-bold`
                    : `${catMeta.bubbleIdleClass} font-semibold`
                }`}
              >
                {isSelected ? (
                  <span className="w-4 h-4 rounded-full bg-white/85 dark:bg-white/25 flex items-center justify-center shrink-0 shadow-2xs">
                    <Check className="w-2.5 h-2.5 text-slate-900 dark:text-white" strokeWidth={3} />
                  </span>
                ) : (
                  <span
                    className="w-2 h-2 rounded-full shrink-0 opacity-90"
                    style={{
                      backgroundColor: catMeta.macaronDotColor,
                      boxShadow: `0 0 8px ${catMeta.macaronGlowColor}`,
                    }}
                    aria-hidden="true"
                  />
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
