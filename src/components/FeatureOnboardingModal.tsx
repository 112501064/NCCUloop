import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { triggerHaptic } from '../utils/haptics';
import {
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  ChevronDown,
  BellRing,
  CheckCircle2,
  Sparkles,
  MapPin,
  BookOpen,
  ShoppingBag,
  Package,
  Coins,
  Wand2,
} from 'lucide-react';
import { Language } from '../types';
import { NccuLoopLogo } from './NccuLoopLogo';

interface FeatureOnboardingModalProps {
  lang: Language;
  onComplete: () => void;
}

const TOTAL_PAGES = 4;

type DemoCategoryId = 'all' | 'errand' | 'borrow' | 'study';

export const FeatureOnboardingModal: React.FC<FeatureOnboardingModalProps> = ({
  lang,
  onComplete,
}) => {
  const [pageIndex, setPageIndex] = useState<number>(0);

  // Page 1 state: 0 = category filter, 1 = map location filter, 2 = map + keyword push alert
  const [page1Phase, setPage1Phase] = useState<0 | 1 | 2>(0);
  const [selectedCategory, setSelectedCategory] = useState<DemoCategoryId>('errand');
  const [activeMapPin, setActiveMapPin] = useState<number>(1);

  // Page 2 state: AI parse toggle
  const [aiParsedStep, setAiParsedStep] = useState<boolean>(true);

  // Page 3 state: Swipe-to-complete + dual count-up
  const [isOrderDoneDemo, setIsOrderDoneDemo] = useState<boolean>(false);
  const [displayEarned, setDisplayEarned] = useState<number>(350);

  // Page 4 state: Tap-to-expand accordion (strictly collapsed by default)
  const [expandedShieldIdx, setExpandedShieldIdx] = useState<number | null>(null);

  const touchStartXRef = useRef<number | null>(null);

  // Page 1: Auto-cycle Category Filter -> Map Location Filter -> Keyword Push Notification
  useEffect(() => {
    if (pageIndex !== 0) return;
    setPage1Phase(0);
    setSelectedCategory('errand');
    setActiveMapPin(1);

    let t1 = 0;
    let t2 = 0;
    let t3 = 0;

    const runCycle = () => {
      setPage1Phase(0);
      setSelectedCategory('errand');
      t1 = window.setTimeout(() => {
        setPage1Phase(1);
        setActiveMapPin(1);
      }, 2100);
      t2 = window.setTimeout(() => {
        setPage1Phase(2);
        setActiveMapPin(0);
      }, 4200);
      t3 = window.setTimeout(() => {
        runCycle();
      }, 7200);
    };

    runCycle();

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [pageIndex]);

  // Page 2: Cycle raw long text -> AI auto-filled task form fields
  useEffect(() => {
    if (pageIndex !== 1) return;
    setAiParsedStep(false);
    const initial = window.setTimeout(() => setAiParsedStep(true), 650);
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

  // Page 4: Always start with all 5 accordion cards collapsed for clean whitespace
  useEffect(() => {
    if (pageIndex === 3) {
      setExpandedShieldIdx(null);
    }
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

  const demoCategories: {
    id: DemoCategoryId;
    labelZh: string;
    labelEn: string;
    activeClass: string;
  }[] = [
    {
      id: 'all',
      labelZh: '全部',
      labelEn: 'All',
      activeClass:
        'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white shadow-[0_6px_16px_rgba(15,23,42,0.16)]',
    },
    {
      id: 'errand',
      labelZh: '跑腿代買',
      labelEn: 'Errands',
      activeClass:
        'bg-amber-500 text-white border-amber-400 shadow-[0_6px_18px_rgba(245,158,11,0.34)]',
    },
    {
      id: 'borrow',
      labelZh: '借物互助',
      labelEn: 'Borrow',
      activeClass:
        'bg-emerald-500 text-white border-emerald-400 shadow-[0_6px_18px_rgba(16,185,129,0.32)]',
    },
    {
      id: 'study',
      labelZh: '課業伴讀',
      labelEn: 'Study',
      activeClass:
        'bg-violet-500 text-white border-violet-400 shadow-[0_6px_18px_rgba(139,92,246,0.32)]',
    },
  ];

  const categoryPreviewTasks: Record<
    DemoCategoryId,
    { titleZh: string; titleEn: string; metaZh: string; metaEn: string; reward: string }[]
  > = {
    all: [
      {
        titleZh: '麥側代買大冰拿',
        titleEn: 'McDonald’s Iced Latte',
        metaZh: '莊敬九舍 · 剛剛',
        metaEn: 'Zhuangjing 9 · Now',
        reward: 'NT$ 50',
      },
      {
        titleZh: '總圖三樓借工程計算機',
        titleEn: 'Borrow Calculator @ Library',
        metaZh: '中正圖書館 · 2 分鐘前',
        metaEn: 'Main Library · 2m ago',
        reward: '無酬互助',
      },
    ],
    errand: [
      {
        titleZh: '麥側代買大冰拿',
        titleEn: 'McDonald’s Iced Latte',
        metaZh: '莊敬九舍 · 跑腿代買',
        metaEn: 'Zhuangjing 9 · Errand',
        reward: 'NT$ 50',
      },
      {
        titleZh: '山下全家領取小包裹',
        titleEn: 'FamilyMart Parcel Pickup',
        metaZh: '自強十舍 · 跑腿代買',
        metaEn: 'Ziqiang 10 · Errand',
        reward: 'NT$ 40',
      },
    ],
    borrow: [
      {
        titleZh: '急借 Type-C 電腦充電器',
        titleEn: 'Borrow Type-C Laptop Charger',
        metaZh: '達賢圖書館 · 借物互助',
        metaEn: 'Dah Hsian Library · Borrow',
        reward: '無酬互助',
      },
      {
        titleZh: '期中考借工程計算機 2 小時',
        titleEn: 'Borrow Scientific Calculator',
        metaZh: '商學院 · 借物互助',
        metaEn: 'College of Commerce · Borrow',
        reward: 'NT$ 30',
      },
    ],
    study: [
      {
        titleZh: '微積分考古題討論伴讀',
        titleEn: 'Calculus Exam Study Session',
        metaZh: '總圖二樓 · 課業伴讀',
        metaEn: 'Library 2F · Study',
        reward: '無酬互助',
      },
      {
        titleZh: '統計學 R 語言除錯交流',
        titleEn: 'R Statistics Debug Help',
        metaZh: '逸仙樓 · 課業伴讀',
        metaEn: 'Yixian Bldg · Study',
        reward: 'NT$ 150',
      },
    ],
  };

  const mapPins = [
    {
      id: 0,
      labelZh: '總圖',
      labelEn: 'Library',
      spotSummaryZh: '總圖周邊 · 3 筆伴讀與借物任務',
      spotSummaryEn: 'Main Library · 3 study & borrow tasks',
      dotColor: 'bg-violet-500',
      ringColor: 'ring-violet-400/40',
      badgeBg:
        'bg-violet-50/95 dark:bg-violet-500/20 border-violet-200/80 dark:border-violet-400/35 text-violet-900 dark:text-violet-100',
      iconColor: 'text-violet-600 dark:text-violet-300',
      Icon: BookOpen,
      posClass: 'top-[22%] left-[12%] sm:left-[16%]',
    },
    {
      id: 1,
      labelZh: '麥側',
      labelEn: 'Front Gate',
      spotSummaryZh: '麥側周邊 · 4 筆即時跑腿代買',
      spotSummaryEn: 'Front Gate · 4 live errand tasks',
      dotColor: 'bg-amber-500',
      ringColor: 'ring-amber-400/40',
      badgeBg:
        'bg-amber-50/95 dark:bg-amber-500/20 border-amber-200/80 dark:border-amber-400/35 text-amber-900 dark:text-amber-100',
      iconColor: 'text-amber-600 dark:text-amber-300',
      Icon: ShoppingBag,
      posClass: 'bottom-[18%] left-[34%] sm:left-[38%]',
    },
    {
      id: 2,
      labelZh: '山上宿舍',
      labelEn: 'Hilltop Dorms',
      spotSummaryZh: '山上宿舍區 · 2 筆急用借物互助',
      spotSummaryEn: 'Hilltop Dorms · 2 dorm borrow tasks',
      dotColor: 'bg-emerald-500',
      ringColor: 'ring-emerald-400/40',
      badgeBg:
        'bg-emerald-50/95 dark:bg-emerald-500/20 border-emerald-200/80 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-100',
      iconColor: 'text-emerald-600 dark:text-emerald-300',
      Icon: Package,
      posClass: 'top-[18%] right-[10%] sm:right-[14%]',
    },
  ];

  const safetyShields = [
    {
      emoji: '🎭',
      titleZh: '可選匿名發佈',
      titleEn: 'Optional Anonymity',
      detailZh: '一般任務可自由選擇匿名發佈與隱藏系級，接單前不公開個資，保護隱私不尷尬。',
      detailEn:
        'Post general tasks anonymously with department info hidden until both sides accept.',
    },
    {
      emoji: '🔒',
      titleZh: '宿廁限同性＆實名',
      titleEn: 'Same-Sex & Real-ID Lock',
      detailZh:
        '涉及宿舍、廁所等私密空間時，系統強制實名並自動鎖定僅限同生理性別接單，守護人身安全。',
      detailEn:
        'Dorm and restroom tasks require real-name verification and restrict claims to the same biological sex.',
    },
    {
      emoji: '🛡️',
      titleZh: 'AI 自動攔截違規',
      titleEn: 'AI Safety Moderation',
      detailZh: '發佈前由 AI 即時審查，自動阻擋代考、違法或騷擾內容，從源頭淨化大廳。',
      detailEn:
        'AI screens posts before publishing to block exam cheating, illegal requests, or harassment.',
    },
    {
      emoji: '⚖️',
      titleZh: '第三方公正仲裁',
      titleEn: 'Third-Party Arbitration',
      detailZh:
        '遇騷擾或交易糾紛可一鍵單向隱形凍結對話，由平台管理員第三方介入裁決與平反誤判。',
      detailEn:
        'Trigger a one-click stealth freeze during disputes for neutral platform admin arbitration and appeals.',
    },
    {
      emoji: '🚫',
      titleZh: '低於 60 分鎖權限',
      titleEn: 'Below-60 Trust Lock',
      detailZh: '信用指數低於 60 分將自動鎖定發單、接單與私訊功能，確保政大互助圈高信任品質。',
      detailEn:
        'Trust scores under 60 automatically pause posting, claiming, and messaging to protect community quality.',
    },
  ];

  const pageMeta = [
    {
      titleZh: '先篩分類或切地圖，關鍵字主動推播',
      titleEn: 'Filter by Category or Campus Map & Alerts',
      bodyZh: '大廳頂部膠囊秒篩任務類別，一鍵切換政大地圖挑地點，追蹤關鍵字上架立刻通知。',
      bodyEn: 'Filter categories in a tap, switch to NCCU Map by spot, and get instant keyword alerts.',
    },
    {
      titleZh: '貼上長文，AI 秒速自動填表',
      titleEn: 'Paste Text, AI Fills the Form Instantly',
      bodyZh: '把交流版落落長的求助文直接貼上，AI 自動拆解標題、地點與酬勞，一鍵發佈。',
      bodyEn: 'Paste any long campus post and AI extracts title, location, and reward in one tap.',
    },
    {
      titleZh: '雙向確認履約，賺取酬勞與信用',
      titleEn: 'Two-Way Fulfillment, Earn Rewards & Trust',
      bodyZh: '接單才解鎖私訊、雙方確認才結案，完成互助同時累積接單收益與校園信用。',
      bodyEn: 'Unlock chat upon claiming, confirm together to close, and build income & trust.',
    },
    {
      titleZh: '五重校園防護網，互助更安心',
      titleEn: 'Five-Layer Campus Safety Net',
      bodyZh: '從可選匿名、同性安全鎖到第三方仲裁，全方位守護政大人。',
      bodyEn: 'From optional anonymity and same-sex locks to third-party arbitration.',
    },
  ][pageIndex];

  const isMapMode = page1Phase >= 1;
  const activePinObj = mapPins[activeMapPin] ?? mapPins[0];
  const visibleDemoTasks = categoryPreviewTasks[selectedCategory];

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
            {/* PAGE 1: 階段一(類別篩選) -> 階段二(切換政大地圖篩選) -> 階段三(關鍵字推播) */}
            {pageIndex === 0 && (
              <div className="relative w-full min-h-[278px] sm:min-h-[292px] rounded-[32px] bg-white/85 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {/* Top Header: Segmented View Switcher + Optional Keyword Push Banner */}
                <div className="relative flex items-center justify-between gap-2">
                  <div className="inline-flex items-center p-0.5 rounded-full bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/12">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setPage1Phase(0);
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        !isMapMode
                          ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-neutral-400'
                      }`}
                    >
                      {lang === 'zh' ? '分類大廳' : 'Lobby'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setPage1Phase(1);
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                        isMapMode
                          ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-neutral-400'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      <span>{lang === 'zh' ? '政大地圖' : 'NCCU Map'}</span>
                    </button>
                  </div>

                  <span className="text-[11px] font-semibold text-slate-400 dark:text-neutral-400 tabular-nums whitespace-nowrap">
                    {page1Phase === 0
                      ? lang === 'zh'
                        ? '① 類別篩選'
                        : '1. Categories'
                      : page1Phase === 1
                        ? lang === 'zh'
                          ? '② 地圖篩選'
                          : '2. Map Filter'
                        : lang === 'zh'
                          ? '③ 主動推播'
                          : '3. Live Alert'}
                  </span>
                </div>

                {/* Stage 3 Overlay Push Notification Banner */}
                <AnimatePresence>
                  {page1Phase === 2 && (
                    <motion.div
                      initial={{ y: -14, opacity: 0, scale: 0.96 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -10, opacity: 0 }}
                      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                      className="w-full rounded-2xl bg-white/95 dark:bg-white/[0.1] border border-slate-200/90 dark:border-white/15 px-3.5 py-2 flex items-center justify-between gap-2.5 shadow-[0_10px_24px_rgba(15,23,42,0.08)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <motion.div
                          animate={{ rotate: [0, -14, 14, -10, 10, 0] }}
                          transition={{
                            repeat: Infinity,
                            repeatDelay: 1.1,
                            duration: 0.65,
                            ease: 'easeInOut',
                          }}
                          className="w-6 h-6 rounded-lg bg-amber-100/90 dark:bg-amber-400/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                        </motion.div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {lang === 'zh'
                            ? '🔔 追蹤關鍵字「計算機」有新任務！'
                            : '🔔 Keyword alert: "Calculator" task posted!'}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 shrink-0">
                        {lang === 'zh' ? '剛剛' : 'Now'}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Stage Content: Category Filter Mode OR NCCU Campus Map Mode */}
                <AnimatePresence mode="wait">
                  {!isMapMode ? (
                    <motion.div
                      key="lobby-category-stage"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.24 }}
                      className="flex-1 flex flex-col justify-between gap-3"
                    >
                      {/* Liquid Glass Category Bubbles */}
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                        {demoCategories.map((cat) => {
                          const isSelected = selectedCategory === cat.id;
                          return (
                            <motion.button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setSelectedCategory(cat.id);
                              }}
                              animate={{ scale: isSelected ? 1.03 : 1 }}
                              transition={{ duration: 0.2 }}
                              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                isSelected
                                  ? cat.activeClass
                                  : 'bg-white/90 dark:bg-white/[0.06] text-slate-600 dark:text-neutral-300 border-slate-200/85 dark:border-white/12'
                              }`}
                            >
                              {lang === 'zh' ? cat.labelZh : cat.labelEn}
                            </motion.button>
                          );
                        })}
                      </div>

                      {/* Filtered Task Preview Cards */}
                      <div className="space-y-2">
                        {visibleDemoTasks.map((task) => (
                          <motion.div
                            key={task.titleZh}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.22 }}
                            className="rounded-2xl bg-white/95 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/12 px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-[0_4px_14px_rgba(15,23,42,0.04)] text-left"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {lang === 'zh' ? task.titleZh : task.titleEn}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                                {lang === 'zh' ? task.metaZh : task.metaEn}
                              </div>
                            </div>
                            <span className="text-xs font-extrabold font-mono tabular-nums text-slate-900 dark:text-white shrink-0">
                              {task.reward}
                            </span>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="campus-map-stage"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.24 }}
                      className="relative w-full flex-1 min-h-[176px] rounded-2xl bg-[#F8FAFC] dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 overflow-hidden"
                    >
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

                      {/* 3 Landmark Pins */}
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
                            initial={{ scale: 0.75, opacity: 0, y: 8 }}
                            animate={{
                              scale: isSpotlit ? 1.07 : 0.96,
                              opacity: 1,
                              y: isSpotlit ? -3 : 0,
                            }}
                            transition={{
                              duration: 0.28,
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

                      {/* Active Landmark Filtered Summary */}
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-neutral-100 bg-white/95 dark:bg-[#171920]/95 px-2.5 py-1 rounded-xl border border-slate-200/80 dark:border-white/12 shadow-xs truncate">
                          <MapPin className="w-3 h-3 shrink-0 text-slate-600 dark:text-neutral-300" />
                          <span className="truncate">
                            {lang === 'zh' ? activePinObj.spotSummaryZh : activePinObj.spotSummaryEn}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* PAGE 2: AI 貼文一鍵解析（僅呈現真實解析欄位：任務標題、任務地點、酬勞金額，純白細框無彩色底） */}
            {pageIndex === 1 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[284px] rounded-[32px] bg-white/85 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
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
                      animate={aiParsedStep ? { scale: [1, 1.04, 1] } : { scale: 1 }}
                      transition={{ duration: 0.45 }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                        aiParsedStep
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-[0_4px_14px_rgba(15,23,42,0.16)]'
                          : 'bg-white/90 text-slate-700 dark:bg-white/12 dark:text-neutral-200 border border-slate-200/90 dark:border-white/15'
                      }`}
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>{lang === 'zh' ? 'AI 智慧解析' : 'AI Smart Parse'}</span>
                    </motion.button>
                  </div>

                  <div className="relative rounded-xl bg-white/95 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 px-3 py-2 text-xs text-slate-700 dark:text-neutral-200 leading-relaxed overflow-hidden">
                    {lang === 'zh'
                      ? '「徵好心人幫忙從麥側買一杯大冰拿送到莊敬九舍門口，酬勞 50 元」'
                      : '"Need someone to grab a large iced latte from McDonald\'s side to Zhuangjing 9th Dorm, NT$ 50"'}
                    {/* Subtle monochrome liquid-glass sweep during AI parsing */}
                    <AnimatePresence>
                      {aiParsedStep && (
                        <motion.div
                          initial={{ x: '-100%', opacity: 0.7 }}
                          animate={{ x: '220%', opacity: 0 }}
                          transition={{ duration: 0.75, ease: 'easeOut' }}
                          className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-slate-200/60 dark:via-white/20 to-transparent"
                        />
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Auto-Populated Real Form Fields (Strictly 任務標題, 任務地點, 酬勞金額 — zero category/time, zero color fills) */}
                <div className="w-full space-y-1.5 text-left">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                      <Sparkles className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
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
                    {/* Field 1: Task Title */}
                    <div className="rounded-xl bg-white/90 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/14 backdrop-blur-xl p-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                      <div className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mb-1">
                        {lang === 'zh' ? '任務標題' : 'Title'}
                      </div>
                      <motion.div
                        key={aiParsedStep ? 'title-filled' : 'title-empty'}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25 }}
                        className="text-xs font-bold text-slate-900 dark:text-white truncate"
                      >
                        {aiParsedStep
                          ? lang === 'zh'
                            ? '麥側代買大冰拿'
                            : 'Iced Latte Errand'
                          : '—'}
                      </motion.div>
                    </div>

                    {/* Field 2: Task Location */}
                    <div className="rounded-xl bg-white/90 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/14 backdrop-blur-xl p-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                      <div className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mb-1">
                        {lang === 'zh' ? '任務地點' : 'Location'}
                      </div>
                      <motion.div
                        key={aiParsedStep ? 'loc-filled' : 'loc-empty'}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: 0.06 }}
                        className="flex items-center gap-1 min-w-0"
                      >
                        {aiParsedStep && (
                          <MapPin className="w-3 h-3 shrink-0 text-slate-700 dark:text-neutral-200" />
                        )}
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {aiParsedStep ? (lang === 'zh' ? '莊敬九舍' : 'Zhuangjing 9') : '—'}
                        </span>
                      </motion.div>
                    </div>

                    {/* Field 3: Reward Amount */}
                    <div className="rounded-xl bg-white/90 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/14 backdrop-blur-xl p-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                      <div className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mb-1">
                        {lang === 'zh' ? '酬勞金額' : 'Reward'}
                      </div>
                      <motion.div
                        key={aiParsedStep ? 'amt-filled' : 'amt-empty'}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: 0.12 }}
                        className="text-xs font-extrabold font-mono tabular-nums text-slate-900 dark:text-white truncate"
                      >
                        {aiParsedStep ? 'NT$ 50' : 'NT$ —'}
                      </motion.div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 3: 完成任務賺取酬勞 × 信用分數雙成長動畫 */}
            {pageIndex === 2 && (
              <div className="relative w-full min-h-[268px] sm:min-h-[284px] rounded-[32px] bg-white/85 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-4 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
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

            {/* PAGE 4: 五重校園防護網（極簡圖標＋標題，點按展開細節手風琴微卡片） */}
            {pageIndex === 3 && (
              <div className="relative w-full rounded-[32px] bg-white/85 dark:bg-[#171920]/82 border border-slate-200/80 dark:border-white/14 backdrop-blur-2xl backdrop-saturate-[160%] p-3.5 sm:p-4 space-y-2 shadow-[0_22px_54px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.5)] overflow-hidden">
                {safetyShields.map((item, idx) => {
                  const isExpanded = expandedShieldIdx === idx;
                  return (
                    <div
                      key={item.titleZh}
                      className={`w-full rounded-2xl border transition-colors duration-200 overflow-hidden ${
                        isExpanded
                          ? 'bg-white dark:bg-white/[0.1] border-slate-300/90 dark:border-white/24 shadow-[0_6px_18px_rgba(15,23,42,0.06)]'
                          : 'bg-white/65 dark:bg-white/[0.04] border-slate-200/75 dark:border-white/10 hover:bg-white/95 dark:hover:bg-white/[0.07]'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => {
                          triggerHaptic('light');
                          setExpandedShieldIdx((prev) => (prev === idx ? null : idx));
                        }}
                        className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base leading-none shrink-0" aria-hidden="true">
                            {item.emoji}
                          </span>
                          <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white truncate">
                            {lang === 'zh' ? item.titleZh : item.titleEn}
                          </span>
                        </div>
                        <motion.span
                          animate={{ rotate: isExpanded ? 180 : 0 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          className="text-slate-400 dark:text-neutral-400 shrink-0 flex items-center justify-center"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </motion.span>
                      </button>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                            className="overflow-hidden"
                          >
                            <p className="px-3.5 pb-3 pt-0.5 text-xs text-slate-600 dark:text-neutral-300 leading-relaxed text-left">
                              {lang === 'zh' ? item.detailZh : item.detailEn}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}

                <p className="text-[11px] font-medium text-slate-400 dark:text-neutral-400 text-center pt-1">
                  {lang === 'zh'
                    ? '點擊任一項目查看防護細節'
                    : 'Tap any item to view protection details'}
                </p>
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
