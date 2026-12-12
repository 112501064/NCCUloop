import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { triggerHaptic } from '../utils/haptics';
import {
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  BellRing,
  CheckCircle2,
  Lock,
  Sparkles,
  Scale,
  MapPin,
  BookOpen,
  ShoppingBag,
  Package,
  Coins,
  Users,
  Ban,
  Wand2,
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
  const [activeMapPin, setActiveMapPin] = useState<number>(0);
  const [aiParsedStep, setAiParsedStep] = useState<boolean>(true);
  const [isOrderDoneDemo, setIsOrderDoneDemo] = useState<boolean>(false);
  const [displayEarned, setDisplayEarned] = useState<number>(350);
  const [activeShieldIdx, setActiveShieldIdx] = useState<number>(0);
  const touchStartXRef = useRef<number | null>(null);

  // Page 1: Cycle active campus map pin spotlight gently
  useEffect(() => {
    if (pageIndex !== 0) return;
    setActiveMapPin(0);
    const timer = window.setInterval(() => {
      setActiveMapPin((prev) => (prev + 1) % 3);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [pageIndex]);

  // Page 2: Cycle raw long text -> AI auto-filled task form fields
  useEffect(() => {
    if (pageIndex !== 1) return;
    setAiParsedStep(false);
    const initial = window.setTimeout(() => setAiParsedStep(true), 700);
    const timer = window.setInterval(() => {
      setAiParsedStep((prev) => !prev);
    }, 3400);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [pageIndex]);

  // Page 3: Cycle swipe-to-complete -> Earnings (350->400) + Trust Score (90->91)
  useEffect(() => {
    if (pageIndex !== 2) return;
    setIsOrderDoneDemo(false);
    setDisplayEarned(350);
    const initial = window.setTimeout(() => setIsOrderDoneDemo(true), 750);
    const timer = window.setInterval(() => {
      setIsOrderDoneDemo((prev) => !prev);
    }, 3500);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [pageIndex]);

  // Smooth count-up for NT$ 350 -> NT$ 400 when Page 3 demo completes
  useEffect(() => {
    if (pageIndex !== 2) return;
    if (!isOrderDoneDemo) {
      setDisplayEarned(350);
      return;
    }
    const startVal = 350;
    const endVal = 400;
    const duration = 680;
    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(2, -10 * t);
      setDisplayEarned(Math.round(startVal + (endVal - startVal) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOrderDoneDemo, pageIndex]);

  // Page 4: Sequential highlight across the 5 campus safety shields
  useEffect(() => {
    if (pageIndex !== 3) return;
    setActiveShieldIdx(0);
    const timer = window.setInterval(() => {
      setActiveShieldIdx((prev) => (prev + 1) % 5);
    }, 1850);
    return () => window.clearInterval(timer);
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
      badgeBg:
        'bg-purple-50/95 dark:bg-purple-500/20 border-purple-200/80 dark:border-purple-400/35 text-purple-900 dark:text-purple-100',
      iconColor: 'text-purple-600 dark:text-purple-300',
      Icon: BookOpen,
      posClass: 'top-[24%] left-[12%] sm:left-[16%]',
    },
    {
      id: 1,
      labelZh: '麥側代買',
      labelEn: 'Front Gate Errand',
      dotColor: 'bg-orange-500',
      ringColor: 'ring-orange-400/40',
      badgeBg:
        'bg-orange-50/95 dark:bg-orange-500/20 border-orange-200/80 dark:border-orange-400/35 text-orange-900 dark:text-orange-100',
      iconColor: 'text-orange-600 dark:text-orange-300',
      Icon: ShoppingBag,
      posClass: 'bottom-[15%] left-[33%] sm:left-[38%]',
    },
    {
      id: 2,
      labelZh: '宿舍借物',
      labelEn: 'Dorm Borrow',
      dotColor: 'bg-emerald-500',
      ringColor: 'ring-emerald-400/40',
      badgeBg:
        'bg-emerald-50/95 dark:bg-emerald-500/20 border-emerald-200/80 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-100',
      iconColor: 'text-emerald-600 dark:text-emerald-300',
      Icon: Package,
      posClass: 'top-[20%] right-[10%] sm:right-[14%]',
    },
  ];

  const safetyShields = [
    {
      icon: Lock,
      titleZh: '接單前完全匿名',
      titleEn: 'Anonymous Until Claimed',
      descZh: '未配對前隱藏姓名與系級、鎖定私訊，防止肉搜與陌生騷擾。',
      descEn: 'Names, majors & chat stay locked before matching.',
      iconBg: 'bg-slate-900/90 dark:bg-white/15 text-white',
    },
    {
      icon: Users,
      titleZh: '宿廁任務限同生理性別（不可匿名）',
      titleEn: 'Same-Sex Lock for Dorms & Restrooms',
      descZh: '涉及宿舍與廁所空間時，限同生理性別接單且強制實名透明。',
      descEn: 'Dorm & restroom tasks enforce same-sex + real ID.',
      iconBg: 'bg-indigo-600 dark:bg-indigo-500/30 text-white dark:text-indigo-200',
    },
    {
      icon: ShieldCheck,
      titleZh: 'AI 即時攔截違規內容',
      titleEn: 'AI Auto-Moderation Shield',
      descZh: '發佈前自動過濾代考、不當交易與危險關鍵字，淨化大廳。',
      descEn: 'Blocks unsafe or policy-violating posts automatically.',
      iconBg: 'bg-emerald-600 dark:bg-emerald-500/30 text-white dark:text-emerald-200',
    },
    {
      icon: Scale,
      titleZh: '第三方公正監督仲裁',
      titleEn: 'Fair Third-Party Arbitration',
      descZh: '遇糾紛一鍵隱形凍結對話，由平台管理員介入裁決與平反誤判。',
      descEn: 'Stealth freeze & admin mediation for disputes or appeals.',
      iconBg: 'bg-amber-600 dark:bg-amber-500/30 text-white dark:text-amber-200',
    },
    {
      icon: Ban,
      titleZh: '低於 60 分自動限制功能',
      titleEn: 'Auto-Restriction Below 60 Trust',
      descZh: '信用分數低於 60 分立即鎖定發單、接單與私訊權限，守護品質。',
      descEn: 'Posting, claiming & chat lock automatically under 60.',
      iconBg: 'bg-rose-600 dark:bg-rose-500/30 text-white dark:text-rose-200',
    },
  ];

  const pageMeta = [
    {
      titleZh: '地圖秒找周邊，關鍵字主動通知',
      titleEn: 'Explore Campus Map, Get Keyword Alerts',
      bodyZh: '依政大地標與任務分類精準篩選，設定追蹤關鍵字，新任務上架立刻推播。',
      bodyEn: 'Filter by NCCU landmarks and categories; subscribe to keywords for instant alerts.',
    },
    {
      titleZh: '貼上長文，AI 秒速自動填表',
      titleEn: 'Paste Text, AI Fills the Form Instantly',
      bodyZh: '把交流版落落長的求助文直接貼上，AI 自動拆解分類、地點與酬勞，一鍵發佈。',
      bodyEn: 'Paste any long campus post and AI extracts category, location, and reward in one tap.',
    },
    {
      titleZh: '雙向確認履約，賺取酬勞與信用',
      titleEn: 'Two-Way Fulfillment, Earn Rewards & Trust',
      bodyZh: '接單才解鎖私訊、雙方確認才結案，完成互助同時累積接單收益與校園信用。',
      bodyEn: 'Unlock chat upon claiming, confirm together to close, and build income & trust.',
    },
    {
      titleZh: '五重校園防護網，每一次互助都安心',
      titleEn: 'Five-Layer Campus Safety Net',
      bodyZh: '從匿名隱私、同性安全鎖、AI 審查到第三方仲裁與信用門檻，全方位守護政大人。',
      bodyEn: 'From anonymity and same-sex locks to AI moderation, arbitration & trust thresholds.',
    },
  ][pageIndex];

  const content = (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[99990] w-screen h-[100dvh] bg-gradient-to-b from-[#FFFFFF] via-[#FCFDFF] to-[#F8FAFC] dark:from-[#0E1014] dark:via-[#12141A] dark:to-[#161920] flex flex-col justify-between px-4 sm:px-8 pt-[max(env(safe-area-inset-top),18px)] pb-[max(env(safe-area-inset-bottom),18px)] overflow-y-auto select-none transition-colors"
    >
      {/* Ultra-minimal pure-white ambient mist highlight */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-52 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(241,245,249,0.75),transparent)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,255,255,0.03),transparent)]"
        aria-hidden="true"
      />

      {/* Top Bar: Logo + Step Counter + Skip */}
      <header className="relative z-10 w-full max-w-xl mx-auto flex items-center justify-between gap-3 pt-1">
        <NccuLoopLogo size="sm" />
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-neutral-300 tabular-nums px-3 py-1.5 rounded-full bg-white/90 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/12 shadow-[0_2px_10px_rgba(15,23,42,0.03)] backdrop-blur-xl">
            {stepLabel}
          </span>
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white bg-white/90 dark:bg-white/[0.06] hover:bg-slate-100/90 dark:hover:bg-white/12 border border-slate-200/80 dark:border-white/12 shadow-[0_2px_10px_rgba(15,23,42,0.03)] backdrop-blur-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            {lang === 'zh' ? '跳過' : 'Skip'}
          </button>
        </div>
      </header>

      {/* Center Dynamic Fullscreen Stage */}
      <main className="relative z-10 w-full max-w-xl mx-auto flex-1 flex flex-col justify-center py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={pageIndex}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full space-y-5 flex flex-col items-center"
          >
            {/* PAGE 1: LBS 政大地圖探索 × 關鍵字即時推播 */}
            {pageIndex === 0 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[284px] rounded-[32px] bg-white/80 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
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
                        repeatDelay: 1.5,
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
                <div className="relative w-full h-[182px] sm:h-[192px] rounded-2xl bg-[#F8FAFC] dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 overflow-hidden">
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
                    <path d="M 145 14 L 178 164" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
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

                  <div className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-neutral-400 bg-white/90 dark:bg-[#171920]/90 px-2 py-0.5 rounded-lg border border-slate-200/70 dark:border-white/10">
                    <MapPin className="w-3 h-3 text-slate-600 dark:text-neutral-300" />
                    <span>{lang === 'zh' ? '政治大學校區' : 'NCCU Campus'}</span>
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 2: AI 一鍵發文（擬真發佈任務解析 UI 模擬） */}
            {pageIndex === 1 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[284px] rounded-[32px] bg-white/80 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {/* Mini Realistic "發佈任務貼文解析框" */}
                <div className="w-full rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/85 dark:border-white/12 p-3 space-y-2.5 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-neutral-400">
                      {lang === 'zh' ? '貼上交流版／Dcard 求助長文' : 'Paste Campus Post'}
                    </span>
                    <motion.button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setAiParsedStep((prev) => !prev);
                      }}
                      animate={
                        aiParsedStep
                          ? { scale: [1, 1.04, 1] }
                          : { scale: 1 }
                      }
                      transition={{ duration: 0.45 }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                        aiParsedStep
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-[0_4px_14px_rgba(15,23,42,0.16)]'
                          : 'bg-amber-100/90 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 border border-amber-300/80 dark:border-amber-400/35'
                      }`}
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>{lang === 'zh' ? 'AI 智慧解析' : 'AI Smart Parse'}</span>
                    </motion.button>
                  </div>

                  <div className="relative rounded-xl bg-white/95 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 px-3 py-2 text-xs text-slate-700 dark:text-neutral-200 leading-relaxed overflow-hidden">
                    {lang === 'zh'
                      ? '「徵好心人幫忙從麥側買一杯大冰拿送到莊敬九舍門口，酬勞 50 元，18:30 前」'
                      : '"Need someone to grab a large iced latte from McDonald\'s side to Zhuangjing 9th Dorm before 18:30, NT$ 50"'}
                    {/* Animated light sweep during AI parsing */}
                    <AnimatePresence>
                      {aiParsedStep && (
                        <motion.div
                          initial={{ x: '-100%', opacity: 0.7 }}
                          animate={{ x: '220%', opacity: 0 }}
                          transition={{ duration: 0.75, ease: 'easeOut' }}
                          className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-amber-200/45 to-transparent"
                        />
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Auto-Populated Real Form Fields */}
                <div className="w-full space-y-1.5 text-left">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                      <Sparkles
                        className={`w-3.5 h-3.5 transition-colors ${
                          aiParsedStep ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      />
                      <span>
                        {aiParsedStep
                          ? lang === 'zh'
                            ? '已自動填入任務表單'
                            : 'Auto-filled into Task Form'
                          : lang === 'zh'
                            ? '等待解析自動填表...'
                            : 'Waiting for AI fill...'}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {/* Field 1: Category */}
                    <motion.div
                      animate={{
                        scale: aiParsedStep ? [0.97, 1.02, 1] : 1,
                        borderColor: aiParsedStep
                          ? 'rgba(251, 146, 60, 0.55)'
                          : 'rgba(226, 232, 240, 0.85)',
                      }}
                      transition={{ duration: 0.35 }}
                      className="rounded-xl bg-white/95 dark:bg-white/[0.07] border border-slate-200/85 dark:border-white/14 p-2.5 shadow-2xs"
                    >
                      <div className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mb-1">
                        {lang === 'zh' ? '任務類別' : 'Category'}
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                            aiParsedStep ? 'bg-orange-500' : 'bg-slate-300 dark:bg-white/20'
                          }`}
                        />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {aiParsedStep
                            ? lang === 'zh'
                              ? '跑腿代買'
                              : 'Errand'
                            : '—'}
                        </span>
                      </div>
                    </motion.div>

                    {/* Field 2: Location */}
                    <motion.div
                      animate={{
                        scale: aiParsedStep ? [0.97, 1.02, 1] : 1,
                        borderColor: aiParsedStep
                          ? 'rgba(16, 185, 129, 0.55)'
                          : 'rgba(226, 232, 240, 0.85)',
                      }}
                      transition={{ duration: 0.35, delay: 0.08 }}
                      className="rounded-xl bg-white/95 dark:bg-white/[0.07] border border-slate-200/85 dark:border-white/14 p-2.5 shadow-2xs"
                    >
                      <div className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mb-1">
                        {lang === 'zh' ? '指定地點' : 'Location'}
                      </div>
                      <div className="flex items-center gap-1 min-w-0">
                        <MapPin
                          className={`w-3 h-3 shrink-0 transition-colors ${
                            aiParsedStep
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-300 dark:text-white/20'
                          }`}
                        />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {aiParsedStep
                            ? lang === 'zh'
                              ? '莊敬九舍'
                              : 'Zhuangjing 9'
                            : '—'}
                        </span>
                      </div>
                    </motion.div>

                    {/* Field 3: Reward */}
                    <motion.div
                      animate={{
                        scale: aiParsedStep ? [0.97, 1.02, 1] : 1,
                        borderColor: aiParsedStep
                          ? 'rgba(245, 158, 11, 0.55)'
                          : 'rgba(226, 232, 240, 0.85)',
                      }}
                      transition={{ duration: 0.35, delay: 0.16 }}
                      className="rounded-xl bg-white/95 dark:bg-white/[0.07] border border-slate-200/85 dark:border-white/14 p-2.5 shadow-2xs"
                    >
                      <div className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mb-1">
                        {lang === 'zh' ? '任務酬勞' : 'Reward'}
                      </div>
                      <div className="text-xs font-extrabold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                        {aiParsedStep ? 'NT$ 50' : 'NT$ —'}
                      </div>
                    </motion.div>
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 3: 完成任務賺取酬勞 × 信用分數雙成長動畫 */}
            {pageIndex === 2 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[284px] rounded-[32px] bg-white/80 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {/* Top: Animated Liquid Glass Swipe-to-Complete Capsule */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setIsOrderDoneDemo((prev) => !prev);
                  }}
                  className={`relative w-full h-12 rounded-full border overflow-hidden flex items-center px-1.5 transition-all duration-500 cursor-pointer ${
                    isOrderDoneDemo
                      ? 'bg-emerald-50/90 dark:bg-emerald-500/18 border-emerald-300/90 dark:border-emerald-400/40 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                      : 'bg-slate-100/90 dark:bg-white/[0.06] border-slate-200/90 dark:border-white/15'
                  }`}
                >
                  <motion.div
                    animate={{ width: isOrderDoneDemo ? '100%' : '18%' }}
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
                        ? '雙方確認 · 訂單已完成'
                        : 'Order Confirmed & Completed'
                      : lang === 'zh'
                        ? '滑動完成訂單 ➔'
                        : 'Swipe to Complete ➔'}
                  </span>
                </button>

                {/* Bottom: Dual Growth Cards (Wallet Earnings + Trust Score) */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 w-full">
                  {/* 1. 接單累積金額上升動畫 */}
                  <div
                    className={`relative rounded-2xl border p-3.5 sm:p-4 text-left transition-all duration-500 ${
                      isOrderDoneDemo
                        ? 'bg-amber-50/70 dark:bg-amber-500/12 border-amber-300/85 dark:border-amber-400/35 shadow-[0_10px_28px_rgba(245,158,11,0.12)]'
                        : 'bg-white/95 dark:bg-white/[0.06] border-slate-200/85 dark:border-white/12 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-neutral-400 truncate">
                        <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">{lang === 'zh' ? '接單收益' : 'Earnings'}</span>
                      </span>
                      <AnimatePresence>
                        {isOrderDoneDemo && (
                          <motion.span
                            initial={{ opacity: 0, y: 8, scale: 0.8 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.35, ease: [0.34, 1.56, 0.64, 1] }}
                            className="text-[10px] sm:text-[11px] font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-200 bg-amber-100/95 dark:bg-amber-500/25 border border-amber-300/80 dark:border-amber-400/40 px-1.5 py-0.5 rounded-full shadow-[0_0_14px_rgba(245,158,11,0.28)] shrink-0"
                          >
                            +50
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                    <motion.div
                      animate={isOrderDoneDemo ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                      transition={{ duration: 0.45, delay: 0.4 }}
                      className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight ${
                        isOrderDoneDemo
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      NT$ {displayEarned}
                    </motion.div>
                  </div>

                  {/* 2. 動態信用分數上升動畫 */}
                  <div
                    className={`relative rounded-2xl border p-3.5 sm:p-4 text-left transition-all duration-500 ${
                      isOrderDoneDemo
                        ? 'bg-emerald-50/75 dark:bg-emerald-500/12 border-emerald-300/85 dark:border-emerald-400/35 shadow-[0_10px_28px_rgba(16,185,129,0.12)]'
                        : 'bg-white/95 dark:bg-white/[0.06] border-slate-200/85 dark:border-white/12 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-neutral-400 truncate">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate">{lang === 'zh' ? '信用指數' : 'Trust'}</span>
                      </span>
                      <AnimatePresence>
                        {isOrderDoneDemo && (
                          <motion.span
                            initial={{ opacity: 0, y: 8, scale: 0.8 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.35, ease: [0.34, 1.56, 0.64, 1] }}
                            className="text-[10px] sm:text-[11px] font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-200 bg-emerald-100/95 dark:bg-emerald-500/25 border border-emerald-300/80 dark:border-emerald-400/40 px-1.5 py-0.5 rounded-full shadow-[0_0_14px_rgba(16,185,129,0.3)] shrink-0"
                          >
                            +1
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                    <motion.div
                      key={isOrderDoneDemo ? 'trust-91' : 'trust-90'}
                      initial={{ scale: 0.9, opacity: 0.6 }}
                      animate={{ scale: isOrderDoneDemo ? [1, 1.14, 1] : 1, opacity: 1 }}
                      transition={{ duration: 0.48, ease: [0.34, 1.56, 0.64, 1] }}
                      className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight ${
                        isOrderDoneDemo
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isOrderDoneDemo
                        ? lang === 'zh'
                          ? '91 分'
                          : '91 pts'
                        : lang === 'zh'
                          ? '90 分'
                          : '90 pts'}
                    </motion.div>
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 4: 全方位安心使用設計（5 大校園安全守護機制依序亮燈） */}
            {pageIndex === 3 && (
              <div className="relative w-full rounded-[32px] bg-white/80 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-3.5 sm:p-5 space-y-2 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {safetyShields.map((item, idx) => {
                  const Icon = item.icon;
                  const isSpotlit = activeShieldIdx === idx;
                  return (
                    <motion.button
                      key={item.titleZh}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setActiveShieldIdx(idx);
                      }}
                      animate={{
                        scale: isSpotlit ? 1.012 : 1,
                      }}
                      transition={{ duration: 0.25 }}
                      className={`w-full rounded-2xl px-3 py-2 flex items-center gap-3 text-left border transition-all duration-300 cursor-pointer ${
                        isSpotlit
                          ? 'bg-white dark:bg-white/[0.11] border-slate-300/95 dark:border-white/25 shadow-[0_8px_22px_rgba(15,23,42,0.07)]'
                          : 'bg-slate-50/75 dark:bg-white/[0.04] border-slate-200/65 dark:border-white/10 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs transition-transform duration-300 ${
                          item.iconBg
                        } ${isSpotlit ? 'scale-105' : ''}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                          {lang === 'zh' ? item.titleZh : item.titleEn}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-snug mt-0.5">
                          {lang === 'zh' ? item.descZh : item.descEn}
                        </p>
                      </div>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 transition-all duration-300 ${
                          isSpotlit
                            ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)] scale-110'
                            : 'bg-slate-300/70 dark:bg-white/15'
                        }`}
                        aria-hidden="true"
                      />
                    </motion.button>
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

      {/* Bottom Controls: 4 Elastic Capsule Dots + Nav Buttons */}
      <footer className="relative z-10 w-full max-w-xl mx-auto space-y-3.5 pt-2">
        <div
          className="flex items-center justify-center gap-2"
          role="tablist"
          aria-label="Onboarding pages"
        >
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
