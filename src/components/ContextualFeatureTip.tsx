import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Language, TipKey } from '../types';
import { GLASS_MODAL_BACKDROP, LIQUID_GLASS_CARD, SPRING_PHYSICS, TACTILE_SPRING } from '../utils/glass';

interface ContextualFeatureTipProps {
  tipKey: TipKey | null;
  lang: Language;
  onDismiss: (tipKey: TipKey) => void;
}

interface TipCopy {
  titleZh: string;
  titleEn: string;
  bodyZh: string;
  bodyEn: string;
  containerPositionClass: string;
  pointerClass?: string;
}

const TIP_CONTENT: Record<TipKey, TipCopy> = {
  map: {
    titleZh: '📍 政大校園即時地圖',
    titleEn: '📍 Live NCCU Campus Map',
    bodyZh:
      '開啟定位即可查看你身邊（總圖、麥側、山上宿舍）的即時互助任務，點擊地圖標記點可預覽任務詳情。',
    bodyEn:
      "Enable location to discover nearby mutual-aid tasks around the Main Library, McDonald's side, and uphill dorms. Tap any map pin to preview details.",
    containerPositionClass: 'items-end justify-center pb-24 px-4 sm:pb-28',
  },
  post: {
    titleZh: '🎡 滑動輪盤快速分類',
    titleEn: '🎡 Quick Category Wheel',
    bodyZh:
      '透過上方滾動輪盤切換 7 大任務類型；若勾選「限生理女／生理男接單」，系統將自動啟用宿舍隔離與實名守護。',
    bodyEn:
      'Spin the wheel above to switch across 7 task categories. Enabling biological-sex restrictions automatically activates dorm isolation and verified-identity protection.',
    containerPositionClass: 'items-start justify-center pt-28 sm:pt-32 px-4',
  },
  chatRoom: {
    titleZh: '✨ 工具收納在右上角「•••」',
    titleEn: '✨ Tools Tucked Under "•••"',
    bodyZh:
      '查看任務詳情、對方檔案、一鍵加入 Google 行事曆、申請解除匿名與舉報功能，皆整合在右上角選單中。',
    bodyEn:
      'View task details, inspect peer profiles, add to Google Calendar, request identity reveal, or submit a report—all inside the top-right menu.',
    containerPositionClass: 'items-start justify-end pt-16 sm:pt-20 px-4',
    pointerClass:
      'absolute -top-2 right-5 w-3.5 h-3.5 rotate-45 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-l border-t border-white/60 dark:border-white/15',
  },
  profile: {
    titleZh: '🛡️ 你的政大信用名片',
    titleEn: '🛡️ Your NCCU Trust Card',
    bodyZh:
      '點擊上方「信任指數」或「星等」可查看詳細評價紀錄；下方選單可管理歷史任務與聯繫 AI 客服小幫手。',
    bodyEn:
      'Tap your Trust Score or Star Rating above to inspect review history. Use the menu below to manage past tasks or reach the AI Support Assistant.',
    containerPositionClass: 'items-start justify-center pt-44 sm:pt-48 px-4',
  },
};

export const ContextualFeatureTip: React.FC<ContextualFeatureTipProps> = ({
  tipKey,
  lang,
  onDismiss,
}) => {
  useEffect(() => {
    if (!tipKey) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss(tipKey);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tipKey, onDismiss]);

  const copy = tipKey ? TIP_CONTENT[tipKey] : null;
  const title = copy ? (lang === 'zh' ? copy.titleZh : copy.titleEn) : '';
  const body = copy ? (lang === 'zh' ? copy.bodyZh : copy.bodyEn) : '';
  const buttonLabel = lang === 'zh' ? '知道了' : 'Got it';

  return (
    <AnimatePresence>
      {tipKey && copy && (
        <motion.div
          key={tipKey}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => onDismiss(tipKey)}
          className={`fixed inset-0 z-[1200] flex ${copy.containerPositionClass} ${GLASS_MODAL_BACKDROP}`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={SPRING_PHYSICS}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-xs sm:max-w-sm text-slate-900 dark:text-slate-50 rounded-3xl p-5 space-y-4 overflow-visible ${LIQUID_GLASS_CARD}`}
          >
            {copy.pointerClass && <span aria-hidden="true" className={copy.pointerClass} />}

            <div className="space-y-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight text-balance">
                {title}
              </h3>
              <p className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {body}
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TACTILE_SPRING}
              onClick={() => onDismiss(tipKey)}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-semibold transition-colors cursor-pointer"
            >
              {buttonLabel}
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
