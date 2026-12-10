import { Language, PostCategory } from '../types';

export type PrimaryTaskCategory =
  | 'leftovers'
  | 'emergency'
  | 'lost_found'
  | 'marketplace'
  | 'traffic'
  | 'group_buy'
  | 'tutor'
  | 'online_survey'
  | 'other';

export interface CategoryMeta {
  id: PrimaryTaskCategory;
  labelZh: string;
  labelEn: string;
  shortDescZh: string;
  shortDescEn: string;
  defaultTitlePlaceholderZh: string;
  defaultTitlePlaceholderEn: string;
  /** Ambient Macaron Glow Dot & Page Mesh Sync colors */
  macaronDotColor: string;
  macaronGlowColor: string;
  pageTintLight: string;
  pageTintDark: string;
  /** Unified Liquid Glass category badge & multi-color floating bubble classes */
  badgeClass: string;
  bubbleIdleClass: string;
  bubbleSelectedClass: string;
  iconColorClass: string;
  iconHolderClass: string;
  /** Map pin accent colors */
  pinBg: string;
  pinText: string;
}

export const PRIMARY_TASK_CATEGORIES: CategoryMeta[] = [
  {
    id: 'leftovers',
    labelZh: '資源共享',
    labelEn: 'Resource Sharing',
    shortDescZh: '剩食、物資免費分享',
    shortDescEn: 'Meals, supplies & free sharing',
    defaultTitlePlaceholderZh: '例：總圖門口多出 3 份便當 / 文具免費分享',
    defaultTitlePlaceholderEn: 'e.g. 3 extra bento boxes / supplies at Main Library',
    macaronDotColor: '#34D399',
    macaronGlowColor: 'rgba(52, 211, 153, 0.52)',
    pageTintLight: 'rgba(52, 211, 153, 0.13)',
    pageTintDark: 'rgba(16, 185, 129, 0.10)',
    badgeClass:
      'bg-emerald-500/15 dark:bg-emerald-400/18 text-emerald-800 dark:text-emerald-200 border border-emerald-400/45 dark:border-emerald-400/35',
    bubbleIdleClass:
      'bg-emerald-400/16 dark:bg-emerald-400/12 hover:bg-emerald-400/26 dark:hover:bg-emerald-400/20 border border-emerald-400/40 dark:border-emerald-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(52,211,153,0.14),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-emerald-400/42 dark:bg-emerald-500/36 border border-emerald-500/80 dark:border-emerald-300/70 text-emerald-950 dark:text-white shadow-[0_12px_28px_rgba(52,211,153,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-emerald-600 dark:text-emerald-300',
    iconHolderClass:
      'bg-emerald-50/85 border-emerald-200/80 dark:bg-emerald-500/18 dark:border-emerald-400/30',
    pinBg: '#10B981',
    pinText: '#FFFFFF',
  },
  {
    id: 'emergency',
    labelZh: '緊急求救',
    labelEn: 'SOS / Urgent',
    shortDescZh: '急用物資、現場救援',
    shortDescEn: 'Urgent supplies & rapid aid',
    defaultTitlePlaceholderZh: '例：商學院急需借用延長線 / 備用傘',
    defaultTitlePlaceholderEn: 'e.g. Urgently need power strip at Commerce',
    macaronDotColor: '#FB7185',
    macaronGlowColor: 'rgba(251, 113, 133, 0.55)',
    pageTintLight: 'rgba(251, 113, 133, 0.12)',
    pageTintDark: 'rgba(244, 63, 94, 0.10)',
    badgeClass:
      'bg-rose-500/16 dark:bg-rose-400/20 text-rose-800 dark:text-rose-200 border border-rose-400/50 dark:border-rose-400/40',
    bubbleIdleClass:
      'bg-rose-400/16 dark:bg-rose-400/12 hover:bg-rose-400/26 dark:hover:bg-rose-400/20 border border-rose-400/40 dark:border-rose-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(251,113,133,0.16),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-rose-400/42 dark:bg-rose-500/36 border border-rose-500/80 dark:border-rose-300/70 text-rose-950 dark:text-white shadow-[0_12px_28px_rgba(251,113,133,0.36),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-rose-600 dark:text-rose-400',
    iconHolderClass:
      'bg-rose-50/85 border-rose-200/80 dark:bg-rose-500/18 dark:border-rose-400/30',
    pinBg: '#E11D48',
    pinText: '#FFFFFF',
  },
  {
    id: 'lost_found',
    labelZh: '失物招領',
    labelEn: 'Lost & Found',
    shortDescZh: '遺失協尋、拾獲歸還',
    shortDescEn: 'Lost items & found returns',
    defaultTitlePlaceholderZh: '例：在綜院拾獲黑色 AirPods / 遺失學生證',
    defaultTitlePlaceholderEn: 'e.g. Found black AirPods at General Bldg',
    macaronDotColor: '#FACC15',
    macaronGlowColor: 'rgba(250, 204, 21, 0.52)',
    pageTintLight: 'rgba(250, 204, 21, 0.13)',
    pageTintDark: 'rgba(234, 179, 8, 0.10)',
    badgeClass:
      'bg-amber-400/20 dark:bg-amber-400/18 text-amber-800 dark:text-amber-200 border border-amber-400/50 dark:border-amber-400/35',
    bubbleIdleClass:
      'bg-amber-400/16 dark:bg-amber-400/12 hover:bg-amber-400/26 dark:hover:bg-amber-400/20 border border-amber-400/42 dark:border-amber-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(250,204,21,0.15),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-amber-400/44 dark:bg-amber-500/36 border border-amber-500/80 dark:border-amber-300/70 text-amber-950 dark:text-white shadow-[0_12px_28px_rgba(250,204,21,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-amber-600 dark:text-amber-300',
    iconHolderClass:
      'bg-amber-50/85 border-amber-200/80 dark:bg-amber-500/18 dark:border-amber-400/30',
    pinBg: '#D97706',
    pinText: '#FFFFFF',
  },
  {
    id: 'marketplace',
    labelZh: '二手用品',
    labelEn: 'Second-hand',
    shortDescZh: '教科書、宿舍好物',
    shortDescEn: 'Textbooks & dorm essentials',
    defaultTitlePlaceholderZh: '例：出清微積分課本 / 九成新小電扇',
    defaultTitlePlaceholderEn: 'e.g. Calculus textbook / desk fan resale',
    macaronDotColor: '#2DD4BF',
    macaronGlowColor: 'rgba(45, 212, 191, 0.52)',
    pageTintLight: 'rgba(45, 212, 191, 0.13)',
    pageTintDark: 'rgba(20, 184, 166, 0.10)',
    badgeClass:
      'bg-teal-400/18 dark:bg-teal-400/18 text-teal-800 dark:text-teal-200 border border-teal-400/45 dark:border-teal-400/35',
    bubbleIdleClass:
      'bg-teal-400/16 dark:bg-teal-400/12 hover:bg-teal-400/26 dark:hover:bg-teal-400/20 border border-teal-400/40 dark:border-teal-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(45,212,191,0.14),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-teal-400/42 dark:bg-teal-500/36 border border-teal-500/80 dark:border-teal-300/70 text-teal-950 dark:text-white shadow-[0_12px_28px_rgba(45,212,191,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-teal-600 dark:text-teal-300',
    iconHolderClass:
      'bg-teal-50/85 border-teal-200/80 dark:bg-teal-500/18 dark:border-teal-400/30',
    pinBg: '#0D9488',
    pinText: '#FFFFFF',
  },
  {
    id: 'traffic',
    labelZh: '交通共乘',
    labelEn: 'Carpool / Ride',
    shortDescZh: '上下山、捷運共乘',
    shortDescEn: 'Campus shuttle & MRT rides',
    defaultTitlePlaceholderZh: '例：山下校門口出發至政大後山共乘',
    defaultTitlePlaceholderEn: 'e.g. Carpool from Main Gate to Uphill',
    macaronDotColor: '#38BDF8',
    macaronGlowColor: 'rgba(56, 189, 248, 0.54)',
    pageTintLight: 'rgba(56, 189, 248, 0.13)',
    pageTintDark: 'rgba(14, 165, 233, 0.10)',
    badgeClass:
      'bg-sky-400/18 dark:bg-sky-400/18 text-sky-800 dark:text-sky-200 border border-sky-400/45 dark:border-sky-400/35',
    bubbleIdleClass:
      'bg-sky-400/16 dark:bg-sky-400/12 hover:bg-sky-400/26 dark:hover:bg-sky-400/20 border border-sky-400/40 dark:border-sky-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(56,189,248,0.15),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-sky-400/42 dark:bg-sky-500/36 border border-sky-500/80 dark:border-sky-300/70 text-sky-950 dark:text-white shadow-[0_12px_28px_rgba(56,189,248,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-sky-600 dark:text-sky-300',
    iconHolderClass:
      'bg-sky-50/85 border-sky-200/80 dark:bg-sky-500/18 dark:border-sky-400/30',
    pinBg: '#0284C7',
    pinText: '#FFFFFF',
  },
  {
    id: 'group_buy',
    labelZh: '揪團',
    labelEn: 'Hangout / Group',
    shortDescZh: '團購分擔、揪伴同行',
    shortDescEn: 'Group orders & campus buddies',
    defaultTitlePlaceholderZh: '例：麥側飲料團購免運 / 晚上揪打羽球',
    defaultTitlePlaceholderEn: 'e.g. Group drink order / badminton tonight',
    macaronDotColor: '#FB923C',
    macaronGlowColor: 'rgba(251, 146, 60, 0.52)',
    pageTintLight: 'rgba(251, 146, 60, 0.13)',
    pageTintDark: 'rgba(249, 115, 22, 0.10)',
    badgeClass:
      'bg-orange-400/18 dark:bg-orange-400/18 text-orange-800 dark:text-orange-200 border border-orange-400/45 dark:border-orange-400/35',
    bubbleIdleClass:
      'bg-orange-400/16 dark:bg-orange-400/12 hover:bg-orange-400/26 dark:hover:bg-orange-400/20 border border-orange-400/40 dark:border-orange-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(251,146,60,0.14),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-orange-400/42 dark:bg-orange-500/36 border border-orange-500/80 dark:border-orange-300/70 text-orange-950 dark:text-white shadow-[0_12px_28px_rgba(251,146,60,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-orange-600 dark:text-orange-300',
    iconHolderClass:
      'bg-orange-50/85 border-orange-200/80 dark:bg-orange-500/18 dark:border-orange-400/30',
    pinBg: '#EA580C',
    pinText: '#FFFFFF',
  },
  {
    id: 'tutor',
    labelZh: '家教伴讀',
    labelEn: 'Tutoring & Study',
    shortDescZh: '課業解惑、考前伴讀',
    shortDescEn: 'Course help & study partners',
    defaultTitlePlaceholderZh: '例：徵統計學期末重點解惑 / 總圖伴讀',
    defaultTitlePlaceholderEn: 'e.g. Statistics tutoring / library study',
    macaronDotColor: '#C084FC',
    macaronGlowColor: 'rgba(192, 132, 252, 0.52)',
    pageTintLight: 'rgba(192, 132, 252, 0.13)',
    pageTintDark: 'rgba(168, 85, 247, 0.10)',
    badgeClass:
      'bg-purple-400/18 dark:bg-purple-400/18 text-purple-800 dark:text-purple-200 border border-purple-400/45 dark:border-purple-400/35',
    bubbleIdleClass:
      'bg-purple-400/16 dark:bg-purple-400/12 hover:bg-purple-400/26 dark:hover:bg-purple-400/20 border border-purple-400/40 dark:border-purple-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(192,132,252,0.14),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-purple-400/42 dark:bg-purple-500/36 border border-purple-500/80 dark:border-purple-300/70 text-purple-950 dark:text-white shadow-[0_12px_28px_rgba(192,132,252,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-purple-600 dark:text-purple-300',
    iconHolderClass:
      'bg-purple-50/85 border-purple-200/80 dark:bg-purple-500/18 dark:border-purple-400/30',
    pinBg: '#9333EA',
    pinText: '#FFFFFF',
  },
  {
    id: 'online_survey',
    labelZh: '線上互助',
    labelEn: 'Online & Surveys',
    shortDescZh: '填問卷、線上諮詢、免面交',
    shortDescEn: 'Surveys & online help (no meetup)',
    defaultTitlePlaceholderZh: '例：誠徵 3 分鐘政大研究問卷受試者 / 線上程式解惑',
    defaultTitlePlaceholderEn: 'e.g. 3-min research survey / online coding help',
    macaronDotColor: '#F472B6',
    macaronGlowColor: 'rgba(244, 114, 182, 0.52)',
    pageTintLight: 'rgba(244, 114, 182, 0.13)',
    pageTintDark: 'rgba(236, 72, 153, 0.10)',
    badgeClass:
      'bg-pink-400/18 dark:bg-pink-400/18 text-pink-800 dark:text-pink-200 border border-pink-400/45 dark:border-pink-400/35',
    bubbleIdleClass:
      'bg-pink-400/16 dark:bg-pink-400/12 hover:bg-pink-400/26 dark:hover:bg-pink-400/20 border border-pink-400/40 dark:border-pink-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(244,114,182,0.14),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-pink-400/42 dark:bg-pink-500/36 border border-pink-500/80 dark:border-pink-300/70 text-pink-950 dark:text-white shadow-[0_12px_28px_rgba(244,114,182,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-pink-600 dark:text-pink-300',
    iconHolderClass:
      'bg-pink-50/85 border-pink-200/80 dark:bg-pink-500/18 dark:border-pink-400/30',
    pinBg: '#DB2777',
    pinText: '#FFFFFF',
  },
  {
    id: 'other',
    labelZh: '其他任務',
    labelEn: 'Other Tasks',
    shortDescZh: '校內跑腿、各式互助',
    shortDescEn: 'Errands & miscellaneous campus aid',
    defaultTitlePlaceholderZh: '例：幫忙總圖領取預約書 / 代領校內包裹',
    defaultTitlePlaceholderEn: 'e.g. Library hold pickup / parcel favor',
    macaronDotColor: '#818CF8',
    macaronGlowColor: 'rgba(129, 140, 248, 0.50)',
    pageTintLight: 'rgba(129, 140, 248, 0.13)',
    pageTintDark: 'rgba(99, 102, 241, 0.10)',
    badgeClass:
      'bg-indigo-400/18 dark:bg-indigo-400/18 text-indigo-800 dark:text-indigo-200 border border-indigo-400/45 dark:border-indigo-400/35',
    bubbleIdleClass:
      'bg-indigo-400/16 dark:bg-indigo-400/12 hover:bg-indigo-400/26 dark:hover:bg-indigo-400/20 border border-indigo-400/40 dark:border-indigo-400/28 text-slate-800 dark:text-neutral-100 shadow-[0_6px_18px_rgba(129,140,248,0.14),inset_0_1px_0_rgba(255,255,255,0.75)]',
    bubbleSelectedClass:
      'bg-indigo-400/42 dark:bg-indigo-500/36 border border-indigo-500/80 dark:border-indigo-300/70 text-indigo-950 dark:text-white shadow-[0_12px_28px_rgba(129,140,248,0.34),inset_0_1px_1px_rgba(255,255,255,0.92)]',
    iconColorClass: 'text-indigo-600 dark:text-indigo-300',
    iconHolderClass:
      'bg-indigo-50/85 border-indigo-200/80 dark:bg-indigo-500/18 dark:border-indigo-400/30',
    pinBg: '#4F46E5',
    pinText: '#FFFFFF',
  },
];

export const EIGHT_TASK_CATEGORIES = PRIMARY_TASK_CATEGORIES;
export const SEVEN_TASK_CATEGORIES = PRIMARY_TASK_CATEGORIES;

export function normalizeToPrimaryCategory(category: PostCategory | string): PrimaryTaskCategory {
  if (category === 'rental') return 'marketplace';
  if (category === 'skill') return 'tutor';
  if (category === '資源共享' || category === 'leftovers') return 'leftovers';
  if (category === '緊急求救' || category === 'emergency') return 'emergency';
  if (category === '失物招領' || category === 'lost_found') return 'lost_found';
  if (category === '二手用品' || category === 'marketplace') return 'marketplace';
  if (category === '交通共乘' || category === 'traffic') return 'traffic';
  if (category === '揪團' || category === 'group_buy') return 'group_buy';
  if (category === '家教伴讀' || category === 'tutor') return 'tutor';
  if (
    category === '線上互助' ||
    category === '互相填問卷' ||
    category === '填問卷' ||
    category === 'online_survey'
  ) {
    return 'online_survey';
  }
  if (category === '其他任務' || category === 'other') return 'other';
  return 'other';
}

export function getCategoryMeta(category: PostCategory): CategoryMeta {
  const normalized = normalizeToPrimaryCategory(category);
  return (
    PRIMARY_TASK_CATEGORIES.find((c) => c.id === normalized) ||
    PRIMARY_TASK_CATEGORIES[PRIMARY_TASK_CATEGORIES.length - 1]
  );
}

export function getCategoryLabel(category: PostCategory, lang: Language): string {
  const meta = getCategoryMeta(category);
  return lang === 'zh' ? meta.labelZh : meta.labelEn;
}
