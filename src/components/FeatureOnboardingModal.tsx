import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import {
  FROSTED_GLOW_CAPSULE_CARD,
  HIGH_CONTRAST_BUTTON,
  SPRING_PHYSICS,
} from '../utils/glass';
import {
  ShieldCheck,
  UserCheck,
  Sparkles,
  ArrowRight,
  ChevronLeft,
  CalendarPlus,
  Zap,
  Languages,
  Lock,
} from 'lucide-react';
import { Language } from '../types';
import { NccuLoopLogo } from './NccuLoopLogo';

interface FeatureOnboardingModalProps {
  lang: Language;
  onComplete: () => void;
}

export const FeatureOnboardingModal: React.FC<FeatureOnboardingModalProps> = ({
  lang,
  onComplete,
}) => {
  const [pageIndex, setPageIndex] = useState<number>(0);
  const touchStartXRef = useRef<number | null>(null);

  const slides = [
    {
      id: 'safety-net',
      stepLabelZh: '01 / 03',
      stepLabelEn: '01 / 03',
      titleZh: '政大專屬安全網',
      titleEn: 'NCCU Exclusive Safety Net',
      bodyZh:
        '僅限 @g.nccu.edu.tw 實名驗證，男女宿舍生理性別隔離守護，日常匿名、雙向同意才揭露身分。',
      bodyEn:
        'Verified @g.nccu.edu.tw students only. Biological-sex dorm isolation & daily anonymity until mutual consent.',
      icon: ShieldCheck,
      accentBg: 'bg-sky-50/80 dark:bg-sky-500/20 border-sky-200/70 dark:border-sky-400/30 text-sky-600 dark:text-sky-300',
      highlights: [
        {
          icon: Lock,
          labelZh: '@g.nccu.edu.tw 嚴格實名把關',
          labelEn: 'Strict @g.nccu.edu.tw Verification',
        },
        {
          icon: ShieldCheck,
          labelZh: '男女宿舍區生理性別隔離防護',
          labelEn: 'Biological-Sex Dorm Safety Isolation',
        },
      ],
    },
    {
      id: 'review-and-urgent',
      stepLabelZh: '02 / 03',
      stepLabelEn: '02 / 03',
      titleZh: '先審核再成交 & 急件互助',
      titleEn: 'Profile-First Review & Flash Aid',
      bodyZh:
        '接單申請先看對方 Profile 與歷史評價再確認，支援多份數分享、急件專區與一鍵加入 Google 行事曆。',
      bodyEn:
        'Inspect applicant profiles & past ratings before accepting. Supports multi-portion shares, SOS flash aid & Google Calendar.',
      icon: UserCheck,
      accentBg: 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300',
      highlights: [
        {
          icon: Zap,
          labelZh: '多份數揪團 / 限時剩食與急件專區',
          labelEn: 'Multi-Quota Shares & Flash SOS Zone',
        },
        {
          icon: CalendarPlus,
          labelZh: '面交 / 家教一鍵加入 Google 行事曆',
          labelEn: 'One-Tap Add to Google Calendar',
        },
      ],
    },
    {
      id: 'trust-and-bilingual',
      stepLabelZh: '03 / 03',
      stepLabelEn: '03 / 03',
      titleZh: '信任指數與全自動雙語',
      titleEn: 'Trust Score & Auto-Bilingual',
      bodyZh:
        '初始 90 分信用累積機制，支援中英無縫自動翻譯，本地生與外籍生都能輕鬆互助。',
      bodyEn:
        'Start with 90 trust points that grow with reviews. Automatic ZH/EN translation connects local & international students.',
      icon: Sparkles,
      accentBg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300',
      highlights: [
        {
          icon: Sparkles,
          labelZh: '初始 90 分信任指數 · 真實互評累積',
          labelEn: '90-Point Baseline Trust · Peer Ratings',
        },
        {
          icon: Languages,
          labelZh: '任務與聊天室中英即時自動翻譯',
          labelEn: 'Seamless ZH/EN Auto-Translation',
        },
      ],
    },
  ];

  const currentSlide = slides[pageIndex];
  const SlideIcon = currentSlide.icon;
  const isLastPage = pageIndex === slides.length - 1;

  const handleNext = () => {
    if (isLastPage) {
      onComplete();
    } else {
      setPageIndex((prev) => Math.min(slides.length - 1, prev + 1));
    }
  };

  const handlePrev = () => {
    setPageIndex((prev) => Math.max(0, prev - 1));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;

    if (deltaX < -45 && pageIndex < slides.length - 1) {
      setPageIndex((prev) => prev + 1);
    } else if (deltaX > 45 && pageIndex > 0) {
      setPageIndex((prev) => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 ambient-mesh-bg flex flex-col items-center justify-center p-4 sm:p-6 pt-[max(env(safe-area-inset-top),16px)] pb-[max(env(safe-area-inset-bottom),16px)] overflow-y-auto transition-colors">
      {/* Floating Ambient Mesh Orbs */}
      <div className="mesh-orb mesh-orb-1" aria-hidden="true" />
      <div className="mesh-orb mesh-orb-2" aria-hidden="true" />
      <div className="mesh-orb mesh-orb-3" aria-hidden="true" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`relative z-10 w-full max-w-md p-6 sm:p-8 flex flex-col justify-between min-h-[480px] select-none bg-white/50 dark:bg-[#18191D]/75 ${FROSTED_GLOW_CAPSULE_CARD}`}
      >
        {/* Localized Bottom Ambient Glow (Cyan for slides 1-2, Amber for slide 3) */}
        <div
          className={`absolute -bottom-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full pointer-events-none transition-all duration-700 blur-[65px] ${
            pageIndex === 2
              ? 'bg-amber-400/35 dark:bg-amber-500/25'
              : 'bg-sky-400/35 dark:bg-sky-500/25'
          }`}
          aria-hidden="true"
        />

        {/* Top Bar: Logo + Skip */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <NccuLoopLogo size="sm" />
          <button
            type="button"
            onClick={onComplete}
            className="min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-50 hover:bg-white/60 dark:hover:bg-white/10 border border-transparent hover:border-white/50 transition-colors cursor-pointer"
          >
            {lang === 'zh' ? '跳過' : 'Skip'}
          </button>
        </div>

        {/* Slide Content */}
        <div key={currentSlide.id} className="relative z-10 py-6 space-y-5 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <div
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center shadow-xs ${currentSlide.accentBg}`}
            >
              <SlideIcon className="w-7 h-7" />
            </div>
            <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500 tabular-nums">
              {lang === 'zh' ? currentSlide.stepLabelZh : currentSlide.stepLabelEn}
            </span>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              {lang === 'zh' ? currentSlide.titleZh : currentSlide.titleEn}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'zh' ? currentSlide.bodyZh : currentSlide.bodyEn}
            </p>
          </div>

          <div className="space-y-2 pt-1">
            {currentSlide.highlights.map((item, idx) => {
              const ItemIcon = item.icon;
              return (
                <div
                  key={idx}
                  className="flex items-center gap-2.5 p-3 rounded-2xl bg-white/60 dark:bg-white/[0.08] backdrop-blur-md border border-white/80 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs"
                >
                  <ItemIcon className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                  <span>{lang === 'zh' ? item.labelZh : item.labelEn}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Controls: Pagination Dots + Nav Buttons */}
        <div className="relative z-10 space-y-4 pt-3 border-t border-slate-100/80 dark:border-white/10">
          <div className="flex items-center justify-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Page ${idx + 1}`}
                onClick={() => setPageIndex(idx)}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === pageIndex
                    ? 'w-7 bg-sky-500 dark:bg-sky-400 shadow-[0_0_10px_rgba(14,165,233,0.5)]'
                    : 'w-2 bg-slate-300/80 dark:bg-white/25 hover:bg-slate-400 dark:hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            {pageIndex > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                className="min-h-[46px] px-4 py-2.5 bg-white/70 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-200 rounded-full text-sm font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 backdrop-blur-md shadow-2xs"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{lang === 'zh' ? '上一步' : 'Back'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className={`flex-1 min-h-[46px] py-2.5 px-5 rounded-full text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
            >
              <span>
                {isLastPage
                  ? lang === 'zh'
                    ? '開始體驗'
                    : 'Get Started'
                  : lang === 'zh'
                    ? '下一步'
                    : 'Next'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
            {lang === 'zh'
              ? '可左右滑動卡片或點擊按鈕瀏覽導覽'
              : 'Swipe left/right or tap Next to continue'}
          </p>
        </div>
      </motion.div>
    </div>
  );
};
