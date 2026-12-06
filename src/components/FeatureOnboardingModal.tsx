import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FROSTED_GLOW_CAPSULE_CARD,
  HIGH_CONTRAST_BUTTON,
  SHIMMER_CAPSULE_BUTTON,
  SPRING_PHYSICS,
} from '../utils/glass';
import {
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  CalendarCheck2,
  Sparkles,
  Link2,
  Tags,
  BellRing,
  Shield,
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
  const [subStep, setSubStep] = useState<number>(0);
  const touchStartXRef = useRef<number | null>(null);

  const page4Items = [
    {
      icon: Link2,
      titleZh: '支援多平台同步發佈',
      titleEn: 'Multi-Platform Sync',
      descZh: '一鍵貼上 FB 交流版 / Dcard 貼文自動整理',
      descEn: 'Auto-fill from FB Exchange & Dcard posts',
    },
    {
      icon: Tags,
      titleZh: '個性化興趣泡泡',
      titleEn: 'Custom Topic Bubbles',
      descZh: '追蹤最常幫忙或關心的校園話題',
      descEn: 'Follow campus topics you care about most',
    },
    {
      icon: BellRing,
      titleZh: '即時通知 × 本機日曆',
      titleEn: 'Live Alerts × Calendar',
      descZh: '接單進度與面交行程自動同步提醒',
      descEn: 'Real-time updates synced to device calendar',
    },
  ];

  const isLastPage = pageIndex === TOTAL_PAGES - 1 && (pageIndex !== 3 || subStep === page4Items.length - 1);
  const stepLabel = `0${pageIndex + 1} / 0${TOTAL_PAGES}`;

  const handleNext = () => {
    if (pageIndex === 3 && subStep < page4Items.length - 1) {
      setSubStep((s) => s + 1);
    } else if (isLastPage) {
      onComplete();
    } else {
      setPageIndex((prev) => {
        const next = Math.min(TOTAL_PAGES - 1, prev + 1);
        if (next === 3) setSubStep(0);
        return next;
      });
    }
  };

  const handlePrev = () => {
    if (pageIndex === 3 && subStep > 0) {
      setSubStep((s) => s - 1);
    } else {
      setPageIndex((prev) => {
        const next = Math.max(0, prev - 1);
        if (next === 3) setSubStep(page4Items.length - 1);
        return next;
      });
    }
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
      setPageIndex((prev) => prev + 1);
    } else if (deltaX > 45 && pageIndex > 0) {
      setPageIndex((prev) => prev - 1);
    }
  };

  const tagCloudItems =
    lang === 'zh'
      ? [
          { label: '麥側代拿', rotate: -5, delay: 0, accent: 'from-sky-200/80 to-white/75 dark:from-sky-400/25 dark:to-white/10' },
          { label: '總圖借充電器', rotate: 4, delay: 0.35, accent: 'from-purple-200/80 to-white/75 dark:from-purple-400/25 dark:to-white/10' },
          { label: '山上共乘', rotate: 3, delay: 0.7, accent: 'from-teal-200/80 to-white/75 dark:from-teal-400/25 dark:to-white/10' },
          { label: '二手教科書', rotate: -4, delay: 1.05, accent: 'from-pink-200/80 to-white/75 dark:from-pink-400/25 dark:to-white/10' },
        ]
      : [
          { label: 'McDonald’s Pickup', rotate: -5, delay: 0, accent: 'from-sky-200/80 to-white/75 dark:from-sky-400/25 dark:to-white/10' },
          { label: 'Library Charger', rotate: 4, delay: 0.35, accent: 'from-purple-200/80 to-white/75 dark:from-purple-400/25 dark:to-white/10' },
          { label: 'Uphill Carpool', rotate: 3, delay: 0.7, accent: 'from-teal-200/80 to-white/75 dark:from-teal-400/25 dark:to-white/10' },
          { label: 'Used Textbooks', rotate: -4, delay: 1.05, accent: 'from-pink-200/80 to-white/75 dark:from-pink-400/25 dark:to-white/10' },
        ];

  const matrixItems = [
    {
      icon: Link2,
      titleZh: '支持多平台同步發佈',
      titleEn: 'Multi-Platform Sync',
      descZh: '貼上 FB 交流版／Dcard 連結自動整理',
      descEn: 'Auto-fill from FB Exchange & Dcard posts',
      tint: 'from-sky-200/55 via-white/75 to-white/60 dark:from-sky-400/20 dark:via-white/[0.08] dark:to-white/[0.04]',
      iconColor: 'text-sky-600 dark:text-sky-300',
    },
    {
      icon: Tags,
      titleZh: '個性化興趣標籤',
      titleEn: 'Custom Topic Bubbles',
      descZh: '追蹤最常幫忙或關心的校園話題',
      descEn: 'Follow campus topics you care about most',
      tint: 'from-purple-200/55 via-white/75 to-white/60 dark:from-purple-400/20 dark:via-white/[0.08] dark:to-white/[0.04]',
      iconColor: 'text-purple-600 dark:text-purple-300',
    },
    {
      icon: BellRing,
      titleZh: '即時通知 × 本機日曆提醒',
      titleEn: 'Live Alerts × Calendar',
      descZh: '接單進度與面交行程自動同步提醒',
      descEn: 'Real-time updates synced to device calendar',
      tint: 'from-teal-200/55 via-white/75 to-white/60 dark:from-teal-400/20 dark:via-white/[0.08] dark:to-white/[0.04]',
      iconColor: 'text-teal-600 dark:text-teal-300',
    },
    {
      icon: Shield,
      titleZh: '政大信箱實名守護',
      titleEn: 'NCCU Email Shield',
      descZh: '@g.nccu.edu.tw 專屬驗證安全交易',
      descEn: 'Verified @g.nccu.edu.tw peer safety',
      tint: 'from-rose-200/50 via-white/75 to-white/60 dark:from-rose-400/20 dark:via-white/[0.08] dark:to-white/[0.04]',
      iconColor: 'text-rose-600 dark:text-rose-300',
    },
  ];

  const pageMeta = [
    {
      titleZh: '政大人的即時互助圈',
      titleEn: "NCCU's Live Mutual-Aid Circle",
      bodyZh: '順路順手，一鍵解決校園大小事。從麥側取餐、圖書館借物到上下山共乘，隨時找到就在身邊的政大同學。',
      bodyEn: 'Run campus errands effortlessly with peers nearby — from meal pickups and charger loans to uphill carpools.',
      glowClass: 'bg-sky-400/32 dark:bg-sky-500/22',
    },
    {
      titleZh: '政大信箱實名 × AI 智慧防護',
      titleEn: 'NCCU Verified ID × AI Safety',
      bodyZh: '僅限 @g.nccu.edu.tw 實名驗證，宿舍生理性別隔離、發布前 AI 違規攔截，日常匿名且雙向同意才揭露身分。',
      bodyEn: 'Verified @g.nccu.edu.tw members only, dorm sex isolation, AI pre-publish screening & mutual ID reveal.',
      glowClass: 'bg-indigo-400/30 dark:bg-indigo-500/22',
    },
    {
      titleZh: '從接單到行事曆零摩擦履約',
      titleEn: 'Zero-Friction Flow to Calendar',
      bodyZh: '申請接單先審核檔案，進入聊天室即時協作溝通，確認後自動將面交時間同步至手機本機行事曆。',
      bodyEn: 'Review profiles first, coordinate in real-time chat, and sync meetup times straight to your device calendar.',
      glowClass: 'bg-teal-400/30 dark:bg-teal-500/22',
    },
    {
      titleZh: '搭配 FB 交流版、Dcard 一起用，互助更給力',
      titleEn: 'Stronger Together with FB & Dcard',
      bodyZh: '彙整貼文需求、整合即時通知與行事曆提醒，讓每一次政大互助更快找到對的人。',
      bodyEn: 'Bring your FB Exchange & Dcard posts into one smart hub with instant alerts and calendar sync.',
      glowClass: 'bg-fuchsia-300/32 dark:bg-purple-500/22',
    },
  ][pageIndex];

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
        className={`relative z-10 w-full max-w-md p-6 sm:p-7 flex flex-col justify-between min-h-[530px] select-none bg-white/86 dark:bg-[#16181D]/88 ${FROSTED_GLOW_CAPSULE_CARD}`}
      >
        {/* Localized Bottom Ambient Glow */}
        <div
          className={`absolute -bottom-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full pointer-events-none transition-all duration-700 blur-[65px] ${pageMeta.glowClass}`}
          aria-hidden="true"
        />

        {/* Top Bar: Logo + Step Badge + Skip */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <NccuLoopLogo size="sm" />
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-neutral-400 tabular-nums px-2.5 py-1 rounded-full bg-white/70 dark:bg-white/[0.07] border border-white/80 dark:border-white/12">
              {stepLabel}
            </span>
            <button
              type="button"
              onClick={onComplete}
              className="min-h-[34px] px-3 py-1 rounded-full text-xs font-bold text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-50 hover:bg-white/75 dark:hover:bg-white/10 border border-transparent hover:border-white/70 transition-colors cursor-pointer"
            >
              {lang === 'zh' ? '跳過' : 'Skip'}
            </button>
          </div>
        </div>

        {/* Dynamic Motion Stage */}
        <AnimatePresence mode="wait">
          <motion.div
            key={pageIndex}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="relative z-10 py-4 space-y-4 flex-1 flex flex-col justify-center"
          >
            {/* Visual Stage per Slide */}
            {pageIndex === 0 && (
              <div className="relative h-44 rounded-3xl bg-gradient-to-br from-sky-100/65 via-white/75 to-purple-100/55 dark:from-white/[0.06] dark:via-white/[0.04] dark:to-sky-500/10 border border-white/85 dark:border-white/14 p-4 flex flex-wrap items-center justify-center gap-2.5 overflow-hidden shadow-inner">
                {tagCloudItems.map((item, idx) => (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, scale: 0.88 }}
                    animate={{
                      opacity: 1,
                      scale: 1,
                      y: [0, idx % 2 === 0 ? -5 : 5, 0],
                      rotate: [item.rotate, item.rotate + (idx % 2 === 0 ? 1.5 : -1.5), item.rotate],
                    }}
                    transition={{
                      opacity: { duration: 0.35, delay: idx * 0.06 },
                      scale: { duration: 0.35, delay: idx * 0.06 },
                      y: { repeat: Infinity, duration: 3.4 + idx * 0.4, ease: 'easeInOut', delay: item.delay },
                      rotate: { repeat: Infinity, duration: 4.2 + idx * 0.4, ease: 'easeInOut', delay: item.delay },
                    }}
                    className={`px-3.5 py-2 rounded-full bg-gradient-to-br ${item.accent} border border-white/90 dark:border-white/20 backdrop-blur-xl shadow-[0_6px_18px_rgba(14,165,233,0.14)] text-xs font-bold text-slate-800 dark:text-neutral-100 flex items-center gap-1.5`}
                  >
                    <Sparkles className="w-3 h-3 text-sky-500 dark:text-sky-300 shrink-0" />
                    <span>{item.label}</span>
                  </motion.div>
                ))}
              </div>
            )}

            {pageIndex === 1 && (
              <div className="relative h-44 rounded-3xl bg-gradient-to-br from-indigo-100/60 via-white/80 to-sky-100/60 dark:from-white/[0.06] dark:via-white/[0.04] dark:to-indigo-500/10 border border-white/85 dark:border-white/14 p-4 flex flex-col items-center justify-center gap-3 overflow-hidden">
                {/* Verified NCCU Avatar Ring */}
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.35 }}
                  className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/85 dark:bg-white/[0.1] border border-sky-200/80 dark:border-sky-400/35 shadow-sm"
                >
                  <span className="w-6 h-6 rounded-full bg-gradient-to-tr from-sky-400 to-indigo-400 flex items-center justify-center text-white shadow-xs">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-800 dark:text-neutral-100">
                    @g.nccu.edu.tw
                  </span>
                </motion.div>

                {/* Sliding 3D-Layered Glass Notification Card */}
                <motion.div
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: [0, -3, 0], opacity: 1 }}
                  transition={{
                    opacity: { duration: 0.35, delay: 0.1 },
                    y: { repeat: Infinity, duration: 3.6, ease: 'easeInOut' },
                  }}
                  className="w-full max-w-[290px] rounded-2xl bg-white/90 dark:bg-white/[0.1] border border-white/95 dark:border-white/20 backdrop-blur-2xl p-3 shadow-[0_12px_28px_rgba(15,23,42,0.08)] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="text-sky-600 dark:text-sky-300">
                      {lang === 'zh' ? 'AI 安全預檢通過' : 'AI Safety Verified'}
                    </span>
                    <span className="text-slate-400 font-mono">90+ Trust</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-neutral-200 truncate">
                    {lang === 'zh'
                      ? '宿舍性別隔離守護 · 雙方同意才揭露實名'
                      : 'Dorm Sex Isolation · Mutual ID Reveal'}
                  </div>
                </motion.div>
              </div>
            )}

            {pageIndex === 2 && (
              <div className="relative h-44 rounded-3xl bg-gradient-to-br from-teal-100/55 via-white/80 to-sky-100/60 dark:from-white/[0.06] dark:via-white/[0.04] dark:to-teal-500/10 border border-white/85 dark:border-white/14 p-4 flex flex-col items-center justify-center gap-3.5 overflow-hidden">
                {/* Rotating 3D Translucent Double-Ring LOOP Emblem */}
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
                    className="absolute inset-0 rounded-full border-2 border-dashed border-sky-400/65 dark:border-sky-300/50"
                  />
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ repeat: Infinity, duration: 10, ease: 'linear' }}
                    className="absolute inset-2 rounded-full border-2 border-teal-400/70 dark:border-teal-300/55 bg-white/65 dark:bg-white/[0.07] backdrop-blur-xl shadow-[0_0_24px_rgba(45,212,191,0.28)]"
                  />
                  <span className="relative z-10 text-xs font-extrabold tracking-widest text-slate-900 dark:text-white">
                    LOOP
                  </span>
                </div>

                {/* Frictionless Mini Pipeline */}
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 dark:text-neutral-200">
                  <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/[0.09] border border-white/90 dark:border-white/15 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-sky-500" />
                    <span>{lang === 'zh' ? '接單' : 'Claim'}</span>
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/[0.09] border border-white/90 dark:border-white/15 inline-flex items-center gap-1">
                    <MessageSquare className="w-3 h-3 text-indigo-500" />
                    <span>{lang === 'zh' ? '聊天' : 'Chat'}</span>
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/[0.09] border border-white/90 dark:border-white/15 inline-flex items-center gap-1">
                    <CalendarCheck2 className="w-3 h-3 text-teal-500" />
                    <span>{lang === 'zh' ? '本機日曆' : 'Calendar'}</span>
                  </span>
                </div>
              </div>
            )}

            {pageIndex === 3 && (
              <div className="relative h-44 rounded-3xl bg-gradient-to-br from-fuchsia-100/55 via-white/80 to-sky-100/60 dark:from-white/[0.06] dark:via-white/[0.04] dark:to-purple-500/10 p-5 flex flex-col items-center justify-center text-center space-y-3 overflow-hidden shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-white/90 dark:bg-white/[0.12] flex items-center justify-center shadow-md">
                  {React.createElement(page4Items[subStep].icon, {
                    className: 'w-6 h-6 text-sky-600 dark:text-sky-300',
                  })}
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-neutral-50">
                    {lang === 'zh' ? page4Items[subStep].titleZh : page4Items[subStep].titleEn}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-neutral-300 max-w-[260px] leading-relaxed">
                    {lang === 'zh' ? page4Items[subStep].descZh : page4Items[subStep].descEn}
                  </p>
                </div>
                {/* Sub-step Dots */}
                <div className="flex items-center gap-1.5 pt-1">
                  {page4Items.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === subStep ? 'w-5 bg-sky-500' : 'w-1.5 bg-slate-300 dark:bg-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Text Title & Warm Copy */}
            <div className="space-y-1.5 text-center px-1">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-neutral-50 tracking-tight text-balance">
                {lang === 'zh' ? pageMeta.titleZh : pageMeta.titleEn}
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-neutral-300 leading-relaxed">
                {lang === 'zh' ? pageMeta.bodyZh : pageMeta.bodyEn}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Bottom Controls: Pagination Dots + Nav Buttons */}
        <div className="relative z-10 space-y-3.5 pt-3 border-t border-slate-200/60 dark:border-white/10">
          <div className="flex items-center justify-center gap-2">
            {Array.from({ length: TOTAL_PAGES }).map((_, idx) => (
              <button
                key={idx}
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
                className="min-h-[46px] px-4 py-2.5 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/15 text-slate-700 dark:text-neutral-200 rounded-full text-sm font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 backdrop-blur-md shadow-2xs"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{lang === 'zh' ? '上一步' : 'Back'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className={`flex-1 min-h-[46px] py-2.5 px-5 rounded-full text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                isLastPage ? SHIMMER_CAPSULE_BUTTON : HIGH_CONTRAST_BUTTON
              }`}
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

          <p className="text-center text-[11px] text-slate-400 dark:text-neutral-500">
            {lang === 'zh'
              ? '可左右滑動卡片或點擊按鈕瀏覽導覽'
              : 'Swipe left/right or tap Next to continue'}
          </p>
        </div>
      </motion.div>
    </div>
  );
};
