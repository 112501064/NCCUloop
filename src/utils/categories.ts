import { Language, PostCategory } from '../types';

export type PrimaryTaskCategory =
  | 'leftovers'
  | 'emergency'
  | 'lost_found'
  | 'marketplace'
  | 'traffic'
  | 'group_buy'
  | 'tutor'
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
}

export const EIGHT_TASK_CATEGORIES: CategoryMeta[] = [
  {
    id: 'leftovers',
    labelZh: '資源共享',
    labelEn: 'Resource Sharing',
    shortDescZh: '剩食、物資免費分享',
    shortDescEn: 'Meals, supplies & free sharing',
    defaultTitlePlaceholderZh: '例：總圖門口多出 3 份便當 / 文具免費分享',
    defaultTitlePlaceholderEn: 'e.g. 3 extra bento boxes / supplies at Main Library',
    macaronDotColor: '#5EEAD4',
    macaronGlowColor: 'rgba(94, 234, 212, 0.55)',
    pageTintLight: 'rgba(94, 234, 212, 0.13)',
    pageTintDark: 'rgba(45, 212, 191, 0.10)',
  },
  {
    id: 'emergency',
    labelZh: '緊急求救',
    labelEn: 'SOS / Urgent',
    shortDescZh: '急用物資、現場救援',
    shortDescEn: 'Urgent supplies & rapid aid',
    defaultTitlePlaceholderZh: '例：商學院急需借用延長線 / 備用傘',
    defaultTitlePlaceholderEn: 'e.g. Urgently need power strip at Commerce',
    macaronDotColor: '#FB923C',
    macaronGlowColor: 'rgba(251, 146, 60, 0.55)',
    pageTintLight: 'rgba(251, 146, 60, 0.12)',
    pageTintDark: 'rgba(249, 115, 22, 0.10)',
  },
  {
    id: 'lost_found',
    labelZh: '失物招領',
    labelEn: 'Lost & Found',
    shortDescZh: '遺失協尋、拾獲歸還',
    shortDescEn: 'Lost items & found returns',
    defaultTitlePlaceholderZh: '例：在綜院拾獲黑色 AirPods / 遺失學生證',
    defaultTitlePlaceholderEn: 'e.g. Found black AirPods at General Bldg',
    macaronDotColor: '#FCD34D',
    macaronGlowColor: 'rgba(252, 211, 77, 0.55)',
    pageTintLight: 'rgba(252, 211, 77, 0.13)',
    pageTintDark: 'rgba(251, 191, 36, 0.10)',
  },
  {
    id: 'marketplace',
    labelZh: '二手用品',
    labelEn: 'Second-hand',
    shortDescZh: '教科書、宿舍好物',
    shortDescEn: 'Textbooks & dorm essentials',
    defaultTitlePlaceholderZh: '例：出清微積分課本 / 九成新小電扇',
    defaultTitlePlaceholderEn: 'e.g. Calculus textbook / desk fan resale',
    macaronDotColor: '#86EFAC',
    macaronGlowColor: 'rgba(134, 239, 172, 0.55)',
    pageTintLight: 'rgba(134, 239, 172, 0.13)',
    pageTintDark: 'rgba(74, 222, 128, 0.10)',
  },
  {
    id: 'traffic',
    labelZh: '交通共乘',
    labelEn: 'Carpool / Ride',
    shortDescZh: '上下山、捷運共乘',
    shortDescEn: 'Campus shuttle & MRT rides',
    defaultTitlePlaceholderZh: '例：山下校門口出發至政大後山共乘',
    defaultTitlePlaceholderEn: 'e.g. Carpool from Main Gate to Uphill',
    macaronDotColor: '#7DD3FC',
    macaronGlowColor: 'rgba(125, 211, 252, 0.55)',
    pageTintLight: 'rgba(125, 211, 252, 0.14)',
    pageTintDark: 'rgba(56, 189, 248, 0.10)',
  },
  {
    id: 'group_buy',
    labelZh: '揪團',
    labelEn: 'Hangout / Group',
    shortDescZh: '團購分擔、揪伴同行',
    shortDescEn: 'Group orders & campus buddies',
    defaultTitlePlaceholderZh: '例：麥側飲料團購免運 / 晚上揪打羽球',
    defaultTitlePlaceholderEn: 'e.g. Group drink order / badminton tonight',
    macaronDotColor: '#F9A8D4',
    macaronGlowColor: 'rgba(249, 168, 212, 0.55)',
    pageTintLight: 'rgba(249, 168, 212, 0.13)',
    pageTintDark: 'rgba(244, 114, 182, 0.10)',
  },
  {
    id: 'tutor',
    labelZh: '家教伴讀',
    labelEn: 'Tutoring & Study',
    shortDescZh: '課業解惑、考前伴讀',
    shortDescEn: 'Course help & study partners',
    defaultTitlePlaceholderZh: '例：徵統計學期末重點解惑 / 總圖伴讀',
    defaultTitlePlaceholderEn: 'e.g. Statistics tutoring / library study',
    macaronDotColor: '#C4B5FD',
    macaronGlowColor: 'rgba(196, 181, 253, 0.55)',
    pageTintLight: 'rgba(196, 181, 253, 0.14)',
    pageTintDark: 'rgba(167, 139, 250, 0.10)',
  },
  {
    id: 'other',
    labelZh: '其他任務',
    labelEn: 'Other Tasks',
    shortDescZh: '問卷填答、校園雜項',
    shortDescEn: 'Surveys, errands & other aid',
    defaultTitlePlaceholderZh: '例：誠徵 5 分鐘問卷受試者 / 幫忙領包裹',
    defaultTitlePlaceholderEn: 'e.g. 5-min research survey / parcel pickup',
    macaronDotColor: '#CBD5E1',
    macaronGlowColor: 'rgba(203, 213, 225, 0.6)',
    pageTintLight: 'rgba(203, 213, 225, 0.14)',
    pageTintDark: 'rgba(161, 161, 170, 0.10)',
  },
];

export const SEVEN_TASK_CATEGORIES = EIGHT_TASK_CATEGORIES;

export function normalizeToPrimaryCategory(category: PostCategory): PrimaryTaskCategory {
  if (category === 'rental') return 'marketplace';
  if (category === 'skill') return 'tutor';
  if (
    category === 'leftovers' ||
    category === 'emergency' ||
    category === 'lost_found' ||
    category === 'marketplace' ||
    category === 'traffic' ||
    category === 'group_buy' ||
    category === 'tutor' ||
    category === 'other'
  ) {
    return category;
  }
  return 'other';
}

export function getCategoryMeta(category: PostCategory): CategoryMeta {
  const normalized = normalizeToPrimaryCategory(category);
  return (
    EIGHT_TASK_CATEGORIES.find((c) => c.id === normalized) || EIGHT_TASK_CATEGORIES[7]
  );
}

export function getCategoryLabel(category: PostCategory, lang: Language): string {
  const meta = getCategoryMeta(category);
  return lang === 'zh' ? meta.labelZh : meta.labelEn;
}
