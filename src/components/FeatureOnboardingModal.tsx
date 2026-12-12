import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { triggerHaptic } from '../utils/haptics';
import {
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  BellRing,
  MessageSquare,
  CheckCircle2,
  Lock,
  Sparkles,
  Scale,
  EyeOff,
  MapPin,
  BookOpen,
  ShoppingBag,
  Package,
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
  const [isMatchedPreview, setIsMatchedPreview] = useState<boolean>(false);
  const [activeMapPin, setActiveMapPin] = useState<number>(0);
  const [aiParsedStep, setAiParsedStep] = useState<boolean>(true);
  const [isOrderDoneDemo, setIsOrderDoneDemo] = useState<boolean>(false);
  const touchStartXRef = useRef<number | null>(null);

  // Page 1: smooth auto-cycle between Anonymous (pre-claim) and Unlocked (post-claim)
  useEffect(() => {
    if (pageIndex !== 0) return;
    setIsMatchedPreview(false);
    const timer = window.setInterval(() => {
      setIsMatchedPreview((prev) => !prev);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [pageIndex]);

  // Page 2: cycle active campus map pin spotlight gently
  useEffect(() => {
    if (pageIndex !== 1) return;
    setActiveMapPin(0);
    const timer = window.setInterval(() => {
      setActiveMapPin((prev) => (prev + 1) % 3);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [pageIndex]);

  // Page 3: cycle raw text -> AI structured card + safety shields
  useEffect(() => {
    if (pageIndex !== 2) return;
    setAiParsedStep(false);
    const initial = window.setTimeout(() => setAiParsedStep(true), 650);
    const timer = window.setInterval(() => {
      setAiParsedStep((prev) => !prev);
    }, 3200);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [pageIndex]);

  // Page 4: cycle swipe-to-complete + 90 -> 91 (+1) trust score jump
  useEffect(() => {
    if (pageIndex !== 3) return;
    setIsOrderDoneDemo(false);
    const initial = window.setTimeout(() => setIsOrderDoneDemo(true), 750);
    const timer = window.setInterval(() => {
      setIsOrderDoneDemo((prev) => !prev);
    }, 3200);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [pageIndex]);

  const isLastPage = pageIndex === TOTAL_PAGES - 1;
  const stepLabel = `0${pageIndex + 1} / 0${TOTAL_PAGES}`;

  const goToPage = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_PAGES - 1, nextIndex));
    if (clamped !== pageIndex) {
      triggerHaptic('light');
      setPageIndex(clamped);
    }
  };

  const handleNext = () => {
    if (isLastPage) {
      triggerHaptic('success');
      onComplete();
    } else {
      triggerHaptic('light');
      setPageIndex((prev) => Math.min(TOTAL_PAGES - 1, prev + 1));
    }
  };

  const handlePrev = () => {
    if (pageIndex > 0) {
      triggerHaptic('light');
      setPageIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const handleSkip = () => {
    triggerHaptic('light');
    onComplete();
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
      triggerHaptic('light');
      setPageIndex((prev) => Math.min(TOTAL_PAGES - 1, prev + 1));
    } else if (deltaX > 45 && pageIndex > 0) {
      triggerHaptic('light');
      setPageIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const mapPins = [
    {
      id: 0,
      labelZh: '總圖伴讀',
      labelEn: 'Library Study',
      dotColor: 'bg-purple-500',
      ringColor: 'ring-purple-400/40',
      badgeBg: 'bg-purple-50/95 dark:bg-purple-500/20 border-purple-200/80 dark:border-purple-400/35 text-purple-900 dark:text-purple-100',
      iconColor: 'text-purple-600 dark:text-purple-300',
      Icon: BookOpen,
      posClass: 'top-[26%] left-[14%] sm:left-[18%]',
    },
    {
      id: 1,
      labelZh: '麥側代買',
      labelEn: 'Front Gate Errand',
      dotColor: 'bg-orange-500',
      ringColor: 'ring-orange-400/40',
      badgeBg: 'bg-orange-50/95 dark:bg-orange-500/20 border-orange-200/80 dark:border-orange-400/35 text-orange-900 dark:text-orange-100',
      iconColor: 'text-orange-600 dark:text-orange-300',
      Icon: ShoppingBag,
      posClass: 'bottom-[16%] left-[34%] sm:left-[38%]',
    },
    {
      id: 2,
      labelZh: '宿舍借物',
      labelEn: 'Dorm Borrow',
      dotColor: 'bg-emerald-500',
      ringColor: 'ring-emerald-400/40',
      badgeBg: 'bg-emerald-50/95 dark:bg-emerald-500/20 border-emerald-200/80 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-100',
      iconColor: 'text-emerald-600 dark:text-emerald-300',
      Icon: Package,
      posClass: 'top-[22%] right-[10%] sm:right-[14%]',
    },
  ];

  const pageMeta = [
    {
      titleZh: '政大實名認證，接單前完全匿名',
      titleEn: 'NCCU Verified ID, Anonymous Until Claimed',
      bodyZh: '限校務信箱登入杜絕外人；未配對前隱藏姓名系級，接單才解鎖私訊。',
      bodyEn: 'Campus email only; names & majors stay hidden until matched to prevent doxxing.',
    },
    {
      titleZh: '地圖秒找周邊，關鍵字主動通知',
      titleEn: 'Explore Campus Map, Get Keyword Alerts',
      bodyZh: '依政大地標與任務分類精準篩選，設定追蹤關鍵字，新任務上架立刻推播。',
      bodyEn: 'Filter by NCCU landmarks and categories; subscribe to keywords for instant alerts.',
    },
    {
      titleZh: 'AI 秒速建檔，私密任務自動上鎖',
      titleEn: 'AI Instant Posting, Same-Sex Dorm Lock',
      bodyZh: '長文一鍵拆解填表、AI 過濾不當內容；宿舍與廁所任務自動開啟同生理性別保護。',
      bodyEn: 'Turn messy text into structured cards with AI safety filtering and same-sex dorm locks.',
    },
    {
      titleZh: '雙向確認防賴帳，第三方公正監督',
      titleEn: 'Two-Way Confirmation, Fair Platform Arbitration',
      bodyZh: '雙方確認才結案、遇糾紛由管理員第三方介入仲裁與隱形凍結；好評累積信用分，誤判隨時可上訴。',
      bodyEn: 'Both sides confirm to close; admins mediate disputes invisibly, with appeals for unfair ratings.',
    },
  ][pageIndex];

  const content = (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[99990] w-screen h-[100dvh] bg-gradient-to-b from-[#FFFFFF] via-[#FCFDFF] to-[#F8FAFC] dark:from-[#0E1014] dark:via-[#12141A] dark:to-[#161920] flex flex-col justify-between px-5 sm:px-8 pt-[max(env(safe-area-inset-top),22px)] pb-[max(env(safe-area-inset-bottom),22px)] overflow-y-auto select-none transition-colors"
    >
      {/* Ultra-minimal soft pure-white ambient depth (Zero saturated rainbow blobs) */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(241,245,249,0.75),transparent)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,255,255,0.03),transparent)]"
        aria-hidden="true"
      />

      {/* Top Bar: Logo + Step Counter + Skip */}
      <header className="relative z-10 w-full max-w-xl mx-auto flex items-center justify-between gap-3 pt-1">
        <NccuLoopLogo size="sm" />
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-neutral-300 tabular-nums px-3 py-1.5 rounded-full bg-white/85 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/12 shadow-[0_2px_10px_rgba(15,23,42,0.03)] backdrop-blur-xl">
            {stepLabel}
          </span>
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white bg-white/85 dark:bg-white/[0.06] hover:bg-slate-100/90 dark:hover:bg-white/12 border border-slate-200/80 dark:border-white/12 shadow-[0_2px_10px_rgba(15,23,42,0.03)] backdrop-blur-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            {lang === 'zh' ? '跳過' : 'Skip'}
          </button>
        </div>
      </header>

      {/* Center Dynamic Fullscreen Stage */}
      <main className="relative z-10 w-full max-w-xl mx-auto flex-1 flex flex-col justify-center py-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={pageIndex}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full space-y-6 flex flex-col items-center"
          >
            {/* PAGE 1: 政大專屬實名圈 × 接單前匿名保護 */}
            {pageIndex === 0 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[282px] rounded-[32px] bg-white/78 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-5 sm:p-6 flex flex-col items-center justify-between gap-4 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {/* Top: @g.nccu.edu.tw Green Verified Pill */}
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.28 }}
                  className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/95 dark:bg-white/[0.08] border border-emerald-200/90 dark:border-emerald-400/30 shadow-[0_6px_20px_rgba(16,185,129,0.10)]"
                >
                  <motion.span
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
                    className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_12px_rgba(16,185,129,0.45)]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                  </motion.span>
                  <span className="text-xs sm:text-[13px] font-mono font-bold text-slate-900 dark:text-white tracking-tight">
                    @g.nccu.edu.tw
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {lang === 'zh' ? '校務實名' : 'Verified'}
                  </span>
                </motion.div>

                {/* Middle Step Selector */}
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setIsMatchedPreview(false);
                    }}
                    className={`px-3 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                      !isMatchedPreview
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white shadow-xs'
                        : 'bg-slate-100/80 dark:bg-white/[0.06] text-slate-500 dark:text-neutral-400 border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    {lang === 'zh' ? '未接單 · 匿名保護' : 'Pre-Claim · Hidden'}
                  </button>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setIsMatchedPreview(true);
                    }}
                    className={`px-3 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                      isMatchedPreview
                        ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-white dark:border-emerald-400 shadow-[0_4px_14px_rgba(16,185,129,0.28)]'
                        : 'bg-slate-100/80 dark:bg-white/[0.06] text-slate-500 dark:text-neutral-400 border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    {lang === 'zh' ? '接單後 · 解鎖私訊' : 'Claimed · Unlocked'}
                  </button>
                </div>

                {/* Animated Identity Card Transition */}
                <div className="w-full max-w-[360px]">
                  <AnimatePresence mode="wait">
                    {!isMatchedPreview ? (
                      <motion.div
                        key="anon-state"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.22 }}
                        className="w-full rounded-2xl bg-slate-50/90 dark:bg-white/[0.05] border border-slate-200/85 dark:border-white/12 p-4 flex items-center justify-between gap-3 shadow-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-slate-200/80 dark:bg-white/10 border border-slate-300/60 dark:border-white/15 flex items-center justify-center shrink-0">
                            <Lock className="w-5 h-5 text-slate-600 dark:text-neutral-300" />
                          </div>
                          <div className="min-w-0 text-left">
                            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {lang === 'zh' ? '政大匿名同學' : 'Anonymous NCCU Peer'}
                            </div>
                            <div className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                              {lang === 'zh'
                                ? '系級與姓名已隱藏 · 防肉搜'
                                : 'Name & major hidden · Anti-doxxing'}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-bold text-slate-500 dark:text-neutral-400 bg-white/90 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/12 px-2.5 py-1 rounded-xl whitespace-nowrap">
                          {lang === 'zh' ? '私訊鎖定' : 'Locked'}
                        </span>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="unlocked-state"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.22 }}
                        className="w-full rounded-2xl bg-emerald-50/65 dark:bg-emerald-500/12 border border-emerald-200/90 dark:border-emerald-400/30 p-4 flex items-center justify-between gap-3 shadow-[0_8px_22px_rgba(16,185,129,0.08)]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                            林
                          </div>
                          <div className="min-w-0 text-left">
                            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {lang === 'zh' ? '林巧芸 · 資管三' : 'Chiao-Yun · MIS Jr.'}
                            </div>
                            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                              {lang === 'zh'
                                ? '已配對 · 1對1私訊解鎖'
                                : 'Matched · 1-on-1 Chat Ready'}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-200 bg-white/90 dark:bg-emerald-500/20 border border-emerald-200/90 dark:border-emerald-400/35 px-2.5 py-1 rounded-xl whitespace-nowrap">
                          <MessageSquare className="w-3 h-3" />
                          <span>{lang === 'zh' ? '開啟私訊' : 'Chat'}</span>
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* PAGE 2: LBS 政大地圖探索 × 關鍵字即時推播 */}
            {pageIndex === 1 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[282px] rounded-[32px] bg-white/78 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {/* Push Notification Banner with Gentle Bell Shake */}
                <motion.div
                  initial={{ y: -12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full rounded-2xl bg-white/95 dark:bg-white/[0.08] border border-slate-200/90 dark:border-white/15 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <motion.div
                      animate={{ rotate: [0, -14, 14, -10, 10, 0] }}
                      transition={{
                        repeat: Infinity,
                        repeatDelay: 1.6,
                        duration: 0.65,
                        ease: 'easeInOut',
                      }}
                      className="w-7 h-7 rounded-xl bg-amber-100/90 dark:bg-amber-400/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0"
                    >
                      <BellRing className="w-4 h-4" />
                    </motion.div>
                    <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white truncate">
                      {lang === 'zh'
                        ? '🔔 追蹤關鍵字「計算機」有新任務！'
                        : '🔔 Keyword alert: "Calculator" task posted!'}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 shrink-0 whitespace-nowrap">
                    {lang === 'zh' ? '剛剛' : 'Now'}
                  </span>
                </motion.div>

                {/* Mini Stylized NCCU Campus Map */}
                <div className="relative w-full h-[178px] sm:h-[188px] rounded-2xl bg-[#F8FAFC] dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 overflow-hidden">
                  {/* Subtle Topographic / Campus Grid SVG */}
                  <svg
                    viewBox="0 0 400 180"
                    className="absolute inset-0 w-full h-full pointer-events-none opacity-75 dark:opacity-35"
                    aria-hidden="true"
                  >
                    <defs>
                      <pattern id="nccu-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                        <path
                          d="M 32 0 L 0 0 0 32"
                          fill="none"
                          stroke="currentColor"
                          className="text-slate-200 dark:text-white/10"
                          strokeWidth="0.8"
                        />
                      </pattern>
                    </defs>
                    <rect width="400" height="180" fill="url(#nccu-grid)" />
                    {/* Jingmei Creek & Campus Roads */}
                    <path
                      d="M -10 148 Q 110 120, 210 142 T 410 126"
                      fill="none"
                      stroke="#BAE6FD"
                      strokeWidth="9"
                      strokeLinecap="round"
                      opacity="0.65"
                    />
                    <path
                      d="M 28 32 Q 165 65, 368 42"
                      fill="none"
                      stroke="#CBD5E1"
                      strokeWidth="2.5"
                      strokeDasharray="5 5"
                    />
                    <path
                      d="M 145 14 L 178 164"
                      fill="none"
                      stroke="#CBD5E1"
                      strokeWidth="2.5"
                    />
                  </svg>

                  {/* 3 Colored Category Pins */}
                  {mapPins.map((pin, idx) => {
                    const PinIcon = pin.Icon;
                    const isSpotlit = activeMapPin === idx;
                    return (
                      <motion.button
                        key={pin.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setActiveMapPin(idx);
                        }}
                        initial={{ scale: 0.7, opacity: 0, y: 10 }}
                        animate={{
                          scale: isSpotlit ? 1.07 : 0.96,
                          opacity: 1,
                          y: isSpotlit ? -3 : 0,
                        }}
                        transition={{
                          duration: 0.32,
                          delay: idx * 0.08,
                          ease: [0.34, 1.56, 0.64, 1],
                        }}
                        className={`absolute ${pin.posClass} flex flex-col items-center gap-1 cursor-pointer focus:outline-none`}
                      >
                        <div
                          className={`px-2.5 py-1.5 rounded-2xl border backdrop-blur-xl shadow-md flex items-center gap-1.5 transition-shadow ${
                            pin.badgeBg
                          } ${isSpotlit ? `ring-4 ${pin.ringColor}` : ''}`}
                        >
                          <PinIcon className={`w-3.5 h-3.5 shrink-0 ${pin.iconColor}`} />
                          <span className="text-[11px] font-bold whitespace-nowrap">
                            {lang === 'zh' ? pin.labelZh : pin.labelEn}
                          </span>
                        </div>
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${pin.dotColor} ring-2 ring-white dark:ring-slate-900 shadow-xs`}
                        />
                      </motion.button>
                    );
                  })}

                  {/* Corner Campus Locator Tag */}
                  <div className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-neutral-400 bg-white/90 dark:bg-[#171920]/90 px-2 py-0.5 rounded-lg border border-slate-200/70 dark:border-white/10">
                    <MapPin className="w-3 h-3 text-slate-600 dark:text-neutral-300" />
                    <span>{lang === 'zh' ? '政治大學校區' : 'NCCU Campus'}</span>
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 3: AI 一鍵發文 × 宿廁同生理性別鎖 */}
            {pageIndex === 2 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[282px] rounded-[32px] bg-white/78 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-6 flex flex-col justify-between gap-3.5 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {/* Raw Text -> Structured Colorful Card Showcase */}
                <div className="w-full space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        {aiParsedStep
                          ? lang === 'zh'
                            ? 'AI 已自動拆解為結構化任務卡'
                            : 'AI Auto-Structured Task Card'
                          : lang === 'zh'
                            ? '貼上雜亂長文中...'
                            : 'Analyzing pasted post...'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setAiParsedStep((prev) => !prev);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
                    >
                      {lang === 'zh' ? '切換示範' : 'Replay'}
                    </button>
                  </div>

                  <AnimatePresence mode="wait">
                    {!aiParsedStep ? (
                      <motion.div
                        key="raw-text"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="w-full rounded-2xl bg-slate-50/90 dark:bg-white/[0.05] border border-dashed border-slate-300/90 dark:border-white/20 p-3.5 text-left"
                      >
                        <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                          {lang === 'zh'
                            ? '「請問自強十舍現在有人可以借一下吹風機嗎？十點半以前會還，謝謝女宿的同學救命QQ」'
                            : '"Anyone in Ziqiang 10th Dorm right now able to lend a hairdryer? Will return before 10:30pm!"'}
                        </p>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="parsed-card"
                        initial={{ opacity: 0, scale: 0.96, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: -6 }}
                        transition={{ duration: 0.26, ease: [0.34, 1.56, 0.64, 1] }}
                        className="w-full rounded-2xl bg-white/95 dark:bg-white/[0.08] border border-emerald-200/90 dark:border-emerald-400/30 p-3.5 text-left shadow-[0_10px_26px_rgba(16,185,129,0.08)]"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {lang === 'zh' ? '自強十舍 · 急借吹風機' : 'Ziqiang 10th · Borrow Hairdryer'}
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                            {lang === 'zh' ? '緊急求救' : 'Urgent Aid'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-neutral-400 flex items-center gap-1.5 flex-wrap">
                          <span>{lang === 'zh' ? '宿舍區' : 'Dorms'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{lang === 'zh' ? '今晚 22:30 前歸還' : 'Return by 22:30'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-600 dark:text-emerald-300 font-semibold">
                            {lang === 'zh' ? '自動建檔完成' : 'Auto-filled'}
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Bottom Two Dynamic Safety Shield Highlights */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                  <motion.div
                    animate={{
                      scale: aiParsedStep ? 1 : 0.98,
                      opacity: aiParsedStep ? 1 : 0.78,
                    }}
                    transition={{ duration: 0.3 }}
                    className="rounded-2xl bg-slate-50/95 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/14 px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xs"
                  >
                    <span className="w-7 h-7 rounded-xl bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-neutral-100 text-left leading-tight">
                      {lang === 'zh' ? '🛡️ AI 違規內容自動攔截' : '🛡️ AI Moderation Auto-Filter'}
                    </span>
                  </motion.div>

                  <motion.div
                    animate={{
                      scale: aiParsedStep ? 1 : 0.98,
                      opacity: aiParsedStep ? 1 : 0.78,
                    }}
                    transition={{ duration: 0.3, delay: 0.08 }}
                    className="rounded-2xl bg-slate-50/95 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/14 px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xs"
                  >
                    <span className="w-7 h-7 rounded-xl bg-indigo-100/90 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-neutral-100 text-left leading-tight">
                      {lang === 'zh' ? '🔒 宿廁任務限同生理性別接單' : '🔒 Same-Sex Lock for Dorms'}
                    </span>
                  </motion.div>
                </div>
              </div>
            )}

            {/* PAGE 4: 雙向確認履約 × 第三方監督與動態信用分 */}
            {pageIndex === 3 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[282px] rounded-[32px] bg-white/78 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-6 flex flex-col justify-between gap-3.5 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {/* Top Row: Swipe-to-Complete Capsule + Trust Score 90 -> 91 +1 */}
                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  {/* Animated Mini Swipe Bar */}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setIsOrderDoneDemo((prev) => !prev);
                    }}
                    className={`relative flex-1 h-12 rounded-full border overflow-hidden flex items-center px-1.5 transition-all duration-500 cursor-pointer ${
                      isOrderDoneDemo
                        ? 'bg-emerald-50/90 dark:bg-emerald-500/18 border-emerald-300/90 dark:border-emerald-400/40 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                        : 'bg-slate-100/90 dark:bg-white/[0.06] border-slate-200/90 dark:border-white/15'
                    }`}
                  >
                    {/* Emerald Progress Fill */}
                    <motion.div
                      animate={{ width: isOrderDoneDemo ? '100%' : '22%' }}
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-emerald-400/25 via-emerald-400/35 to-emerald-500/30 pointer-events-none"
                    />
                    <div
                      className={`relative z-10 w-full flex items-center pointer-events-none ${
                        isOrderDoneDemo ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <motion.div
                        layout
                        transition={{ duration: 0.55, ease: [0.34, 1.56, 0.64, 1] }}
                        className="w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-white/20 shadow-sm flex items-center justify-center shrink-0"
                      >
                        {isOrderDoneDemo ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-slate-700 dark:text-neutral-200" />
                        )}
                      </motion.div>
                    </div>
                    <span
                      className={`absolute inset-0 z-10 flex items-center justify-center text-xs font-bold pointer-events-none transition-colors ${
                        isOrderDoneDemo
                          ? 'pr-6 text-emerald-800 dark:text-emerald-200'
                          : 'pl-8 text-slate-600 dark:text-neutral-300'
                      }`}
                    >
                      {isOrderDoneDemo
                        ? lang === 'zh'
                          ? '已完成雙向確認'
                          : 'Order Confirmed'
                        : lang === 'zh'
                          ? '滑動確認完成訂單 ➔'
                          : 'Swipe to Complete ➔'}
                    </span>
                  </button>

                  {/* Dynamic Trust Score Jump Card: 90 -> 91 +1 */}
                  <div className="sm:w-[136px] rounded-2xl bg-white/95 dark:bg-white/[0.07] border border-slate-200/90 dark:border-white/14 px-3.5 py-2.5 flex items-center justify-between sm:justify-center gap-2.5 shadow-xs">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-neutral-400">
                      {lang === 'zh' ? '信用分' : 'Trust'}
                    </span>
                    <div className="relative inline-flex items-baseline gap-1.5">
                      <motion.span
                        key={isOrderDoneDemo ? 'score-91' : 'score-90'}
                        initial={{ scale: 0.85, opacity: 0.5 }}
                        animate={{ scale: isOrderDoneDemo ? [1, 1.16, 1] : 1, opacity: 1 }}
                        transition={{ duration: 0.45, ease: [0.34, 1.56, 0.64, 1] }}
                        className={`text-xl font-extrabold font-mono tabular-nums ${
                          isOrderDoneDemo
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isOrderDoneDemo ? '91' : '90'}
                      </motion.span>
                      <AnimatePresence>
                        {isOrderDoneDemo && (
                          <motion.span
                            initial={{ opacity: 0, y: 6, scale: 0.85 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.3 }}
                            className="text-xs font-extrabold font-mono text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200/90 dark:border-emerald-400/35 px-1.5 py-0.5 rounded-lg tabular-nums"
                          >
                            +1
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Side-by-side Platform Third-Party Arbitration + Stealth Report Protection */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                  <div className="rounded-2xl bg-slate-50/95 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/14 p-3 flex items-center gap-2.5 shadow-2xs text-left">
                    <div className="w-8 h-8 rounded-xl bg-slate-900/90 dark:bg-white/15 text-white flex items-center justify-center shrink-0">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {lang === 'zh' ? '⚖️ 平台第三方監督仲裁' : '⚖️ Fair Platform Arbitration'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                        {lang === 'zh' ? '遇糾紛介入裁決與分數平反' : 'Admin mediation & score appeals'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-50/95 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/14 p-3 flex items-center gap-2.5 shadow-2xs text-left">
                    <div className="w-8 h-8 rounded-xl bg-amber-100/90 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <EyeOff className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {lang === 'zh' ? '👁️‍🗨️ 單向隱形檢舉保護' : '👁️‍🗨️ Stealth Report Shield'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                        {lang === 'zh' ? '審核隱形隔離防報復性反咬' : 'Neutral freeze during review'}
                      </div>
                    </div>
                  </div>
                </div>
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

      {/* Bottom Controls: 4 Elastic Capsule Dots + Nav Buttons */}
      <footer className="relative z-10 w-full max-w-xl mx-auto space-y-4 pt-3">
        <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Onboarding pages">
          {Array.from({ length: TOTAL_PAGES }).map((_, idx) => {
            const isActive = idx === pageIndex;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Page ${idx + 1}`}
                onClick={() => goToPage(idx)}
                className={`h-2 rounded-full cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                  isActive
                    ? 'w-8 bg-slate-900 dark:bg-white shadow-2xs'
                    : 'w-2 bg-slate-300/90 dark:bg-white/25 hover:bg-slate-400 dark:hover:bg-white/40'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          {pageIndex > 0 && (
            <button
              type="button"
              onClick={handlePrev}
              className="min-h-[48px] px-5 py-3 bg-white/85 dark:bg-white/[0.08] hover:bg-slate-100/90 dark:hover:bg-white/14 border border-slate-200/85 dark:border-white/15 text-slate-700 dark:text-neutral-200 rounded-full text-sm font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 backdrop-blur-xl shadow-[0_4px_14px_rgba(15,23,42,0.04)]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{lang === 'zh' ? '上一步' : 'Back'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleNext}
            className={`flex-1 min-h-[48px] py-3 px-6 rounded-full text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 active:scale-[0.98] backdrop-blur-2xl ${
              isLastPage
                ? 'bg-slate-900/92 hover:bg-slate-900 text-white dark:bg-white/95 dark:hover:bg-white dark:text-slate-950 border border-white/25 dark:border-slate-200/80 shadow-[0_14px_34px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.28)]'
                : 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-slate-950 border border-slate-900/10 dark:border-white/20 shadow-[0_8px_24px_rgba(15,23,42,0.14)]'
            }`}
          >
            <span>
              {isLastPage
                ? lang === 'zh'
                  ? '進入 LOOP NCCU 互助圈'
                  : 'Enter LOOP NCCU'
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
