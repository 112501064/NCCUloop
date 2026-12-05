import { Language, PostCategory } from '../types';

export type PrimaryTaskCategory =
  | 'leftovers'
  | 'emergency'
  | 'lost_found'
  | 'marketplace'
  | 'traffic'
  | 'group_buy'
  | 'tutor';

export interface CategoryMeta {
  id: PrimaryTaskCategory;
  labelZh: string;
  labelEn: string;
  shortDescZh: string;
  shortDescEn: string;
  defaultTitlePlaceholderZh: string;
  defaultTitlePlaceholderEn: string;
}

export const SEVEN_TASK_CATEGORIES: CategoryMeta[] = [
  {
    id: 'leftovers',
    labelZh: '即時剩食',
    labelEn: 'Food Sharing',
    shortDescZh: '活動餐盒、惜食分享',
    shortDescEn: 'Extra meals & campus sharing',
    defaultTitlePlaceholderZh: '例：總圖門口多出 3 份便當免費自取',
    defaultTitlePlaceholderEn: 'e.g. 3 extra bento boxes at Main Library',
  },
  {
    id: 'emergency',
    labelZh: '緊急求救',
    labelEn: 'SOS / Urgent',
    shortDescZh: '急用物資、現場救援',
    shortDescEn: 'Urgent supplies & rapid aid',
    defaultTitlePlaceholderZh: '例：商學院急需借用延長線 / 備用傘',
    defaultTitlePlaceholderEn: 'e.g. Urgently need power strip at Commerce',
  },
  {
    id: 'lost_found',
    labelZh: '失物招領',
    labelEn: 'Lost & Found',
    shortDescZh: '遺失協尋、拾獲歸還',
    shortDescEn: 'Lost items & found returns',
    defaultTitlePlaceholderZh: '例：在綜院拾獲黑色 AirPods / 遺失學生證',
    defaultTitlePlaceholderEn: 'e.g. Found black AirPods at General Bldg',
  },
  {
    id: 'marketplace',
    labelZh: '二手用品',
    labelEn: 'Second-hand',
    shortDescZh: '教科書、宿舍好物',
    shortDescEn: 'Textbooks & dorm essentials',
    defaultTitlePlaceholderZh: '例：出清微積分課本 / 九成新小電扇',
    defaultTitlePlaceholderEn: 'e.g. Calculus textbook / desk fan resale',
  },
  {
    id: 'traffic',
    labelZh: '交通共乘',
    labelEn: 'Carpool / Ride',
    shortDescZh: '上下山、捷運共乘',
    shortDescEn: 'Campus shuttle & MRT rides',
    defaultTitlePlaceholderZh: '例：山下校門口出發至政大後山共乘',
    defaultTitlePlaceholderEn: 'e.g. Carpool from Main Gate to Uphill',
  },
  {
    id: 'group_buy',
    labelZh: '揪團',
    labelEn: 'Hangout / Group',
    shortDescZh: '團購分擔、揪伴同行',
    shortDescEn: 'Group orders & campus buddies',
    defaultTitlePlaceholderZh: '例：麥側飲料團購免運 / 晚上揪打羽球',
    defaultTitlePlaceholderEn: 'e.g. Group drink order / badminton tonight',
  },
  {
    id: 'tutor',
    labelZh: '家教伴讀',
    labelEn: 'Tutoring & Study',
    shortDescZh: '課業解惑、考前伴讀',
    shortDescEn: 'Course help & study partners',
    defaultTitlePlaceholderZh: '例：徵統計學期末重點解惑 / 總圖伴讀',
    defaultTitlePlaceholderEn: 'e.g. Statistics tutoring / library study',
  },
];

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
    category === 'tutor'
  ) {
    return category;
  }
  return 'marketplace';
}

export function getCategoryMeta(category: PostCategory): CategoryMeta {
  const normalized = normalizeToPrimaryCategory(category);
  return (
    SEVEN_TASK_CATEGORIES.find((c) => c.id === normalized) || SEVEN_TASK_CATEGORIES[3]
  );
}

export function getCategoryLabel(category: PostCategory, lang: Language): string {
  const meta = getCategoryMeta(category);
  return lang === 'zh' ? meta.labelZh : meta.labelEn;
}
