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
    macaronDotColor: '#6EE7B7',
    macaronGlowColor: 'rgba(110, 231, 183, 0.55)',
    pageTintLight: 'rgba(110, 231, 183, 0.13)',
    pageTintDark: 'rgba(52, 211, 153, 0.10)',
  },
  {
    id: 'group_buy',
    labelZh: '揪團',
    labelEn: 'Hangout / Group',
    shortDescZh: '團購分擔、揪伴同行',
    shortDescEn: 'Group orders & campus buddies',
    defaultTitlePlaceholderZh: '例：麥側飲料團購免運 / 晚上揪打羽球',
    defaultTitlePlaceholderEn: 'e.g. Group drink order / badminton tonight',
    macaronDotColor: '#FDA4AF',
    macaronGlowColor: 'rgba(253, 164, 175, 0.55)',
    pageTintLight: 'rgba(253, 164, 175, 0.13)',
    pageTintDark: 'rgba(251, 113, 133, 0.10)',
  },
  {
    id: 'tutor',
    labelZh: '家教伴讀',
    labelEn: 'Tutoring & Study',
    shortDescZh: '課業解惑、考前伴讀',
    shortDescEn: 'Course help & study partners',
    defaultTitlePlaceholderZh: '例：徵統計學期末重點解惑 / 總圖伴讀',
    defaultTitlePlaceholderEn: 'e.g. Statistics tutoring / library study',
    macaronDotColor: '#FDBA74',
    macaronGlowColor: 'rgba(253, 186, 116, 0.55)',
    pageTintLight: 'rgba(253, 186, 116, 0.13)',
    pageTintDark: 'rgba(251, 146, 60, 0.10)',
  },
  {
    id: 'online_survey',
    labelZh: '線上互助',
    labelEn: 'Online & Surveys',
    shortDescZh: '填問卷、線上諮詢、免面交',
    shortDescEn: 'Surveys & online help (no meetup)',
    defaultTitlePlaceholderZh: '例：誠徵 3 分鐘政大研究問卷受試者 / 線上程式解惑',
    defaultTitlePlaceholderEn: 'e.g. 3-min research survey / online coding help',
    macaronDotColor: '#FDE68A',
    macaronGlowColor: 'rgba(253, 230, 138, 0.55)',
    pageTintLight: 'rgba(253, 230, 138, 0.14)',
    pageTintDark: 'rgba(250, 204, 21, 0.10)',
  },
  {
    id: 'other',
    labelZh: '其他任務',
    labelEn: 'Other Tasks',
    shortDescZh: '校內跑腿、各式互助',
    shortDescEn: 'Errands & miscellaneous campus aid',
    defaultTitlePlaceholderZh: '例：幫忙總圖領取預約書 / 代領校內包裹',
    defaultTitlePlaceholderEn: 'e.g. Library hold pickup / parcel favor',
    macaronDotColor: '#CBD5E1',
    macaronGlowColor: 'rgba(203, 213, 225, 0.6)',
    pageTintLight: 'rgba(203, 213, 225, 0.14)',
    pageTintDark: 'rgba(161, 161, 170, 0.10)',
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
