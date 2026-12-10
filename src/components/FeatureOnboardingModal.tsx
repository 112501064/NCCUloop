import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { HIGH_CONTRAST_BUTTON } from '../utils/glass';
import { getCategoryMeta, PrimaryTaskCategory } from '../utils/categories';
import {
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  CalendarCheck2,
  Sparkles,
  Link2,
  Tags,
  BellRing,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';
import { Language } from '../types';
import { NccuLoopLogo } from './NccuLoopLogo';

interface FeatureOnboardingModalProps {
  lang: Language;
  onComplete: () => void;
}

const TOTAL_PAGES = 4;

export const FeatureOnboardingModal: React.FC<FeatureOnboardingModalProps> = ({
  lang,
  onComplete,
}) => {
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [selectedLandingTags, setSelectedLandingTags] = useState<string[]>([]);
  const touchStartXRef = useRef<number | null>(null);

  const toggleLandingTag = (label: string) => {
    setSelectedLandingTags((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const page4Items = [
    {
      icon: Link2,
      titleZh: '多平台同步',
      titleEn: 'Multi-Platform Sync',
      descZh: '貼上交流版與 Dcard 貼文即可整理發佈',
      descEn: 'Sync FB Exchange & Dcard posts quickly',
    },
    {
      icon: Tags,
      titleZh: '精準不洗版',
      titleEn: 'Focused Feed',
      descZh: '依系級校區與興趣泡泡篩選校園任務',
      descEn: 'Filter campus tasks by zone & interest tags',
    },
    {
      icon: BellRing,
      titleZh: '實名更安心',
      titleEn: 'Verified Safety',
      descZh: '進度通知即時提醒並自動同步本機日曆',
      descEn: 'Live alerts with automatic calendar sync',
    },
  ];

  const isLastPage = pageIndex === TOTAL_PAGES - 1;
  const stepLabel = `0${pageIndex + 1} / 0${TOTAL_PAGES}`;

  const handleNext = () => {
    if (isLastPage) {
      onComplete();
    } else {
      setPageIndex((prev) => Math.min(TOTAL_PAGES - 1, prev + 1));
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

    if (deltaX < -45 && pageIndex < TOTAL_PAGES - 1) {
      setPageIndex((prev) => Math.min(TOTAL_PAGES - 1, prev + 1));
    } else if (deltaX > 45 && pageIndex > 0) {
      setPageIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const tagCloudItems: {
    label: string;
    category: PrimaryTaskCategory;
    rotate: number;
    delay: number;
  }[] =
    lang === 'zh'
      ? [
          { label: '山上共乘', category: 'traffic', rotate: 2.5, delay: 0 },
          { label: '課業伴讀', category: 'tutor', rotate: -3, delay: 0.25 },
          { label: '剩食共享', category: 'leftovers', rotate: 3, delay: 0.5 },
          { label: '問卷互助', category: 'online_survey', rotate: -2.5, delay: 0.75 },
          { label: '總圖借充電器', category: 'emergency', rotate: 2, delay: 0.4 },
          { label: '二手教科書', category: 'marketplace', rotate: -3.5, delay: 0.9 },
          { label: '失物協尋', category: 'lost_found', rotate: 2.5, delay: 0.65 },
          { label: '麥側代拿', category: 'other', rotate: -2, delay: 1.05 },
        ]
      : [
          { label: 'Uphill Carpool', category: 'traffic', rotate: 2.5, delay: 0 },
          { label: 'Study Partner', category: 'tutor', rotate: -3, delay: 0.25 },
          { label: 'Resource Share', category: 'leftovers', rotate: 3, delay: 0.5 },
          { label: 'Surveys', category: 'online_survey', rotate: -2.5, delay: 0.75 },
          { label: 'Library Charger', category: 'emergency', rotate: 2, delay: 0.4 },
          { label: 'Used Textbooks', category: 'marketplace', rotate: -3.5, delay: 0.9 },
          { label: 'Lost & Found', category: 'lost_found', rotate: 2.5, delay: 0.65 },
          { label: 'Campus Errand', category: 'other', rotate: -2, delay: 1.05 },
        ];

  const pageMeta = [
    {
      titleZh: '政大人的即時互助圈',
      titleEn: "NCCU's Live Mutual-Aid Circle",
      bodyZh: '順路順手解決校園大小事，隨時找到身邊的政大同學。',
      bodyEn: 'Handle daily campus errands with peers right around you.',
    },
    {
      titleZh: '政大實名 × AI 安全守護',
      titleEn: 'NCCU Verified ID × AI Safety',
      bodyZh: '限 @g.nccu.edu.tw 實名驗證，宿區生理性別隔離與雙向授權才揭露身分。',
      bodyEn: '@g.nccu.edu.tw verified accounts, dorm sex isolation & mutual ID reveal.',
    },
    {
      titleZh: '一鍵接單 × 日曆自動同步',
      titleEn: 'One-Tap Claim × Calendar Sync',
      bodyZh: '先看檔案再聊天協作，確認後自動將面交時間同步至手機本機行事曆。',
      bodyEn: 'Review profiles, coordinate in chat, and sync meetups straight to your calendar.',
    },
    {
      titleZh: '搭配交流版與 Dcard，互助更給力',
      titleEn: 'Stronger Together with FB & Dcard',
      bodyZh: '彙整各平台貼文與通知提醒，讓政大互助更快找到對的人。',
      bodyEn: 'Bring posts and alerts into one clean campus hub.',
    },
  ][pageIndex];

  const content = (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[99990] w-screen h-[100dvh] ambient-mesh-bg flex flex-col justify-between px-5 sm:px-8 pt-[max(env(safe-area-inset-top),24px)] pb-[max(env(safe-area-inset-bottom),24px)] overflow-y-auto select-none transition-colors"
    >
      {/* Floating Multi-Color Category-Synced Ambient Mesh Orbs */}
      <div className="mesh-orb mesh-orb-1 !bg-[#38BDF8]/22 dark:!bg-[#38BDF8]/12" aria-hidden="true" />
      <div className="mesh-orb mesh-orb-2 !bg-[#C084FC]/20 dark:!bg-[#C084FC]/10" aria-hidden="true" />
      <div className="mesh-orb mesh-orb-3 !bg-[#34D399]/20 dark:!bg-[#F472B6]/10" aria-hidden="true" />

      {/* Top Bar: Logo + Step Badge + Skip */}
      <header className="relative z-10 w-full max-w-xl mx-auto flex items-center justify-between gap-3 pt-1">
        <NccuLoopLogo size="sm" />
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-neutral-300 tabular-nums px-3 py-1 rounded-full bg-white/45 dark:bg-black/35 border border-white/60 dark:border-white/15 backdrop-blur-xl">
            {stepLabel}
          </span>
          <button
            type="button"
            onClick={onComplete}
            className="min-h-[36px] px-3.5 py-1 rounded-full text-xs font-bold text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white bg-white/40 dark:bg-white/[0.06] hover:bg-white/70 dark:hover:bg-white/12 border border-white/60 dark:border-white/15 backdrop-blur-xl transition-colors cursor-pointer"
          >
            {lang === 'zh' ? '跳過' : 'Skip'}
          </button>
        </div>
      </header>

      {/* Center Dynamic Fullscreen Stage */}
      <main className="relative z-10 w-full max-w-xl mx-auto flex-1 flex flex-col justify-center py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={pageIndex}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="w-full space-y-6 flex flex-col items-center"
          >
            {/* Visual Showcase */}
            {pageIndex === 0 && (
              <div className="w-full min-h-[220px] sm:min-h-[250px] rounded-[36px] bg-white/42 dark:bg-[#141519]/52 border border-white/60 dark:border-white/15 backdrop-blur-2xl backdrop-saturate-[150%] p-5 sm:p-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 shadow-[0_18px_50px_rgba(15,23,42,0.06)] dark:shadow-[0_18px_50px_rgba(0,0,0,0.4)]">
                {tagCloudItems.map((item, idx) => {
                  const catMeta = getCategoryMeta(item.category);
                  const isActive = selectedLandingTags.includes(item.label);
                  return (
                    <motion.button
                      key={item.label}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => toggleLandingTag(item.label)}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{
                        opacity: 1,
                        scale: isActive ? 1.06 : 1,
                        y: [0, idx % 2 === 0 ? -5 : 5, 0],
                        rotate: [item.rotate, item.rotate + (idx % 2 === 0 ? 1.2 : -1.2), item.rotate],
                      }}
                      transition={{
                        opacity: { duration: 0.35, delay: idx * 0.05 },
                        scale: { duration: 0.25 },
                        y: { repeat: Infinity, duration: 3.4 + (idx % 4) * 0.4, ease: 'easeInOut', delay: item.delay },
                        rotate: { repeat: Infinity, duration: 4.2 + (idx % 4) * 0.4, ease: 'easeInOut', delay: item.delay },
                      }}
                      className={`px-3.5 py-2 rounded-full backdrop-blur-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer select-none transition-all duration-300 ${
                        isActive
                          ? catMeta.bubbleSelectedClass
                          : 'bg-white/75 dark:bg-white/[0.10] hover:bg-white/92 dark:hover:bg-white/[0.16] border border-white/90 dark:border-white/20 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(15,23,42,0.06),inset_0_1px_1px_rgba(255,255,255,0.92)]'
                      }`}
                    >
                      <Sparkles
                        className={`w-3.5 h-3.5 shrink-0 transition-colors duration-300 ${
                          isActive ? catMeta.iconColorClass : 'text-slate-500 dark:text-neutral-300'
                        }`}
                      />
                      <span>{item.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {pageIndex === 1 && (
              <div className="w-full min-h-[220px] sm:min-h-[250px] rounded-[36px] bg-white/42 dark:bg-[#141519]/52 border border-white/60 dark:border-white/15 backdrop-blur-2xl backdrop-saturate-[150%] p-6 flex flex-col items-center justify-center gap-4 shadow-[0_18px_50px_rgba(15,23,42,0.06)] dark:shadow-[0_18px_50px_rgba(0,0,0,0.4)]">
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.35 }}
                  className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/65 dark:bg-white/[0.09] border border-white/75 dark:border-white/18 shadow-2xs"
                >
                  <span className="w-6 h-6 rounded-full bg-[#18191D] dark:bg-white text-white dark:text-[#121316] flex items-center justify-center">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-800 dark:text-neutral-100">
                    @g.nccu.edu.tw
                  </span>
                </motion.div>

                <motion.div
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: [0, -3, 0], opacity: 1 }}
                  transition={{
                    opacity: { duration: 0.35, delay: 0.1 },
                    y: { repeat: Infinity, duration: 3.6, ease: 'easeInOut' },
                  }}
                  className="w-full max-w-[320px] rounded-2xl bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/18 backdrop-blur-2xl p-4 shadow-[0_12px_28px_rgba(15,23,42,0.06)] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-900 dark:text-neutral-100">
                      {lang === 'zh' ? 'AI 安全預檢通過' : 'AI Safety Verified'}
                    </span>
                    <span className="text-slate-500 dark:text-neutral-400 font-mono">90+ Trust</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-neutral-300 truncate">
                    {lang === 'zh'
                      ? '宿舍生理性別隔離 · 雙方同意才揭露身分'
                      : 'Dorm Sex Isolation · Mutual ID Reveal'}
                  </div>
                </motion.div>
              </div>
            )}

            {pageIndex === 2 && (
              <div className="w-full min-h-[220px] sm:min-h-[250px] rounded-[36px] bg-white/42 dark:bg-[#141519]/52 border border-white/60 dark:border-white/15 backdrop-blur-2xl backdrop-saturate-[150%] p-6 flex flex-col items-center justify-center gap-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)] dark:shadow-[0_18px_50px_rgba(0,0,0,0.4)]">
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
                    className="absolute inset-0 rounded-full border-2 border-dashed border-slate-400/60 dark:border-white/30"
                  />
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ repeat: Infinity, duration: 10, ease: 'linear' }}
                    className="absolute inset-2.5 rounded-full border-2 border-slate-700/65 dark:border-white/50 bg-white/55 dark:bg-white/[0.08] backdrop-blur-xl shadow-xs"
                  />
                  <span className="relative z-10 text-xs font-extrabold tracking-widest text-slate-900 dark:text-white">
                    LOOP
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-800 dark:text-neutral-100">
                  <span className="px-3 py-1.5 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 dark:text-neutral-100" />
                    <span>{lang === 'zh' ? '接單' : 'Claim'}</span>
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="px-3 py-1.5 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-slate-800 dark:text-neutral-100" />
                    <span>{lang === 'zh' ? '聊天' : 'Chat'}</span>
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="px-3 py-1.5 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 inline-flex items-center gap-1.5">
                    <CalendarCheck2 className="w-3.5 h-3.5 text-slate-800 dark:text-neutral-100" />
                    <span>{lang === 'zh' ? '本機日曆' : 'Calendar'}</span>
                  </span>
                </div>
              </div>
            )}

            {pageIndex === 3 && (
              <div className="w-full rounded-[36px] bg-white/42 dark:bg-[#141519]/52 border border-white/60 dark:border-white/15 backdrop-blur-2xl backdrop-saturate-[150%] p-5 sm:p-6 space-y-3 shadow-[0_18px_50px_rgba(15,23,42,0.06)] dark:shadow-[0_18px_50px_rgba(0,0,0,0.4)]">
                {page4Items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.titleZh}
                      className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-white/70 dark:border-white/12"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/75 dark:bg-white/[0.1] border border-white/75 dark:border-white/15 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-slate-900 dark:text-white" />
                      </div>
                      <div className="min-w-0 text-left">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-neutral-50">
                          {lang === 'zh' ? item.titleZh : item.titleEn}
                        </div>
                        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-neutral-300 leading-snug">
                          {lang === 'zh' ? item.descZh : item.descEn}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Text Title & Copy */}
            <div className="space-y-2 text-center px-2 max-w-md">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-neutral-50 tracking-tight text-balance">
                {lang === 'zh' ? pageMeta.titleZh : pageMeta.titleEn}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
                {lang === 'zh' ? pageMeta.bodyZh : pageMeta.bodyEn}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Controls: Pagination Dots + Nav Buttons */}
      <footer className="relative z-10 w-full max-w-xl mx-auto space-y-4 pt-3">
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: TOTAL_PAGES }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Page ${idx + 1}`}
              onClick={() => setPageIndex(idx)}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                idx === pageIndex
                  ? 'w-8 bg-slate-900 dark:bg-white'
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
              className="min-h-[48px] px-5 py-3 bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/18 border border-white/70 dark:border-white/15 text-slate-700 dark:text-neutral-200 rounded-full text-sm font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 backdrop-blur-xl shadow-2xs"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{lang === 'zh' ? '上一步' : 'Back'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleNext}
            className={`flex-1 min-h-[48px] py-3 px-6 rounded-full text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
          >
            <span>
              {isLastPage
                ? lang === 'zh'
                  ? '立即開啟 LOOP NCCU'
                  : 'Enter LOOP NCCU Now'
                : lang === 'zh'
                  ? '下一步'
                  : 'Next'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
