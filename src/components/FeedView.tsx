import React, { useMemo, useState } from 'react';
import {
  PostItem,
  UserProfile,
  PublicProfileItem,
  RatingStats,
  Language,
  CampusZone,
  SexRestriction,
} from '../types';
import { CleanTaskCard } from './CleanTaskCard';
import { CampusMapView } from './CampusMapView';
import {
  calculateHaversineDistanceMeters,
  localizeLocationName,
  isFemaleDormLocationName,
  isMaleDormLocationName,
  Coordinates,
} from '../utils/lbs';
import {
  normalizeToPrimaryCategory,
  PrimaryTaskCategory,
  SEVEN_TASK_CATEGORIES,
} from '../utils/categories';
import { getCachedTranslation, isPostExpired } from '../utils/formatters';
import { I18N } from '../data/i18n';
import {
  ArrowLeft,
  Car,
  ChevronDown,
  GraduationCap,
  LayoutGrid,
  RotateCcw,
  Search,
  SearchCheck,
  ShoppingBag,
  Siren,
  SlidersHorizontal,
  Users,
  Utensils,
  X,
} from 'lucide-react';

interface FeedViewProps {
  posts: PostItem[];
  currentUser: UserProfile;
  publicProfilesByUid?: Record<string, PublicProfileItem>;
  ratingStatsByUid?: Record<string, RatingStats>;
  nowMs?: number;
  onSelectPost: (post: PostItem) => void;
  onUpdateLocation: (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent?: boolean
  ) => void;
  underReviewTaskIds?: Set<string>;
  myActiveOrderTaskIds?: Set<string>;
  mode?: 'tasks' | 'locations';
  lang: Language;
}

type CategoryViewSelection = 'menu' | 'all' | PrimaryTaskCategory;

function getCategoryLineIcon(cat: PrimaryTaskCategory): React.ReactNode {
  switch (cat) {
    case 'leftovers':
      return <Utensils className="w-4 h-4 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'emergency':
      return <Siren className="w-4 h-4 text-rose-600 dark:text-rose-400" strokeWidth={1.8} />;
    case 'lost_found':
      return <SearchCheck className="w-4 h-4 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'marketplace':
      return <ShoppingBag className="w-4 h-4 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'traffic':
      return <Car className="w-4 h-4 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'group_buy':
      return <Users className="w-4 h-4 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'tutor':
      return <GraduationCap className="w-4 h-4 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
  }
}

export const FeedView: React.FC<FeedViewProps> = ({
  posts,
  currentUser,
  publicProfilesByUid,
  ratingStatsByUid,
  nowMs = Date.now(),
  onSelectPost,
  onUpdateLocation,
  underReviewTaskIds,
  myActiveOrderTaskIds,
  mode = 'tasks',
  lang,
}) => {
  const t = I18N[lang];

  const [selectedCategory, setSelectedCategory] = useState<CategoryViewSelection>('menu');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [availableOnly, setAvailableOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'latest' | 'closest'>('latest');

  // Step 1: Base visible open tasks (respecting expiration, quota, & strict biological sex isolation)
  const visibleOpenPosts = useMemo(() => {
    return posts.filter((p) => {
      const isPausedByReview = Boolean(underReviewTaskIds?.has(p.id));
      const isDelisted =
        isPostExpired(p, nowMs, isPausedByReview) ||
        p.status === 'completed' ||
        p.status === 'closed' ||
        p.status === 'refunded' ||
        p.status === 'cancelled' ||
        (p.remainingQuota !== undefined && p.remainingQuota <= 0);
      if (isDelisted) return false;

      // STRICT BIDIRECTIONAL BIOLOGICAL SEX ISOLATION FOR DORM/RESTRICTED TASKS
      const effSex: SexRestriction =
        p.sexRestriction ??
        (p.isFemaleDormOnly || isFemaleDormLocationName(p.locationName)
          ? 'female'
          : isMaleDormLocationName(p.locationName)
            ? 'male'
            : 'none');
      if (p.creatorId !== currentUser.id) {
        if (effSex === 'female' && currentUser.biologicalSex !== 'female') {
          return false;
        }
        if (effSex === 'male' && currentUser.biologicalSex !== 'male') {
          return false;
        }
      }
      return true;
    });
  }, [posts, underReviewTaskIds, nowMs, currentUser.id, currentUser.biologicalSex]);

  // Step 2: Live counts per category for the 2-column entry hub
  const categoryCounts = useMemo(() => {
    const counts: Record<PrimaryTaskCategory, number> = {
      leftovers: 0,
      emergency: 0,
      lost_found: 0,
      marketplace: 0,
      traffic: 0,
      group_buy: 0,
      tutor: 0,
    };
    visibleOpenPosts.forEach((p) => {
      const norm = normalizeToPrimaryCategory(p.category);
      counts[norm] += 1;
    });
    return counts;
  }, [visibleOpenPosts]);

  // Locations mode renders interactive Leaflet Campus Map
  if (mode === 'locations') {
    return (
      <CampusMapView
        posts={visibleOpenPosts}
        currentUser={currentUser}
        onSelectPost={onSelectPost}
        onUpdateLocation={onUpdateLocation}
        lang={lang}
      />
    );
  }

  // Tier 1: Clean 2-Column Category Hub (7 categories + 1 All Tasks card)
  if (selectedCategory === 'menu') {
    return (
      <div className="space-y-4 pb-24">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            {lang === 'zh' ? '任務類型' : 'Task Categories'}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {lang === 'zh'
              ? `共 ${visibleOpenPosts.length} 件開放中`
              : `${visibleOpenPosts.length} open`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Card 1: All Live Tasks */}
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className="bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 active:scale-[0.98] rounded-2xl p-4 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[112px] shadow-2xs"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <LayoutGrid className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="mt-3 space-y-0.5">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                {lang === 'zh' ? '全部動態' : 'All Tasks'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {lang === 'zh'
                  ? `${visibleOpenPosts.length} 件開放中`
                  : `${visibleOpenPosts.length} open`}
              </div>
            </div>
          </button>

          {/* Cards 2–8: 7 Independent Task Categories */}
          {SEVEN_TASK_CATEGORIES.map((cat) => {
            const count = categoryCounts[cat.id];
            const isEmergency = cat.id === 'emergency';
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`bg-white dark:bg-slate-800 border active:scale-[0.98] rounded-2xl p-4 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[112px] shadow-2xs ${
                  isEmergency
                    ? 'border-rose-200/90 hover:border-rose-400 dark:border-rose-800/80 dark:hover:border-rose-600'
                    : 'border-slate-200/90 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    isEmergency
                      ? 'bg-rose-50 border-rose-200/80 dark:bg-rose-950/50 dark:border-rose-800/80'
                      : 'bg-stone-50 border-slate-200/80 dark:bg-slate-900/70 dark:border-slate-700'
                  }`}
                >
                  {getCategoryLineIcon(cat.id)}
                </div>
                <div className="mt-3 space-y-0.5">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                    {lang === 'zh' ? cat.labelZh : cat.labelEn}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {lang === 'zh' ? `${count} 件開放中` : `${count} open`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Tier 2: Drill-down Category Task List
  const searchTerms = searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = visibleOpenPosts.filter((p) => {
    if (selectedCategory !== 'all') {
      if (normalizeToPrimaryCategory(p.category) !== selectedCategory) {
        return false;
      }
    }

    if (availableOnly) {
      const isPausedByReview = Boolean(underReviewTaskIds?.has(p.id));
      const isClaimable =
        p.creatorId !== currentUser.id &&
        !myActiveOrderTaskIds?.has(p.id) &&
        p.status === 'open' &&
        (p.remainingQuota ?? 1) > 0 &&
        !isPausedByReview;
      if (!isClaimable) return false;
    }

    if (searchTerms.length > 0) {
      const haystack = [
        p.title,
        p.titleEn || '',
        getCachedTranslation(p.title) || '',
        p.description,
        p.descriptionEn || '',
        getCachedTranslation(p.description) || '',
        p.locationName,
        p.locationNameEn || '',
        localizeLocationName(p.locationName, 'en', p.locationNameEn),
        ...p.tags,
      ]
        .join(' ')
        .toLowerCase();

      if (!searchTerms.every((term) => haystack.includes(term))) {
        return false;
      }
    }

    return true;
  });

  const postsWithDistance = filtered.map((p) => ({
    ...p,
    distanceMeters: calculateHaversineDistanceMeters(
      currentUser.currentCoordinates,
      p.locationCoordinates
    ),
  }));

  if (sortBy === 'closest') {
    postsWithDistance.sort((a, b) => a.distanceMeters - b.distanceMeters);
  } else {
    postsWithDistance.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  }

  const hasActiveFilters = searchQuery.trim().length > 0 || availableOnly;

  const handleResetFilters = () => {
    setSearchQuery('');
    setAvailableOnly(false);
  };

  return (
    <div className="space-y-3.5 pb-24">
      {/* Top Return-to-Menu & Quick Category Switcher Dropdown */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('menu');
            setSearchQuery('');
            setAvailableOnly(false);
          }}
          className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === 'zh' ? '返回分類選單' : 'Categories'}</span>
        </button>

        <div className="relative shrink-0">
          <select
            aria-label={lang === 'zh' ? '切換任務分類' : 'Switch task category'}
            value={selectedCategory}
            onChange={(e) =>
              setSelectedCategory(e.target.value as 'all' | PrimaryTaskCategory)
            }
            className="min-h-[40px] appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-xl pl-3 pr-8 py-2 text-xs font-bold text-slate-900 dark:text-slate-50 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
          >
            <option value="all">
              {lang === 'zh'
                ? `全部動態 (${visibleOpenPosts.length})`
                : `All Tasks (${visibleOpenPosts.length})`}
            </option>
            {SEVEN_TASK_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {lang === 'zh'
                  ? `${cat.labelZh} (${categoryCounts[cat.id]})`
                  : `${cat.labelEn} (${categoryCounts[cat.id]})`}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Keyword Search Input */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'zh'
              ? '搜尋任務標題、內容或政大地標（如：總圖、麥側、教科書）...'
              : 'Search tasks, details, or NCCU landmarks...'
          }
          className="w-full min-h-[44px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-slate-400 dark:focus:border-slate-500 rounded-2xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-2xs focus:outline-none transition-colors"
        />
        {searchQuery.length > 0 && (
          <button
            type="button"
            aria-label={lang === 'zh' ? '清除搜尋' : 'Clear search'}
            onClick={() => setSearchQuery('')}
            className="absolute right-2 w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Subtle Single-Line Count & Inline Controls */}
      <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          {postsWithDistance.length} {lang === 'zh' ? '則進行中任務' : 'live tasks'}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAvailableOnly((prev) => !prev)}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              availableOnly
                ? 'bg-emerald-700 text-white font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>{lang === 'zh' ? '僅顯示可接單' : 'Claimable'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === 'latest' ? 'closest' : 'latest'))}
            className="min-h-[32px] px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {sortBy === 'latest' ? t.pillLatest : t.pillClosest}
          </button>
        </div>
      </div>

      {/* Filtered Task Cards */}
      {postsWithDistance.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 sm:p-10 text-center space-y-3 text-xs text-slate-500 dark:text-slate-400">
          <p className="font-bold text-sm text-slate-800 dark:text-slate-100">
            {hasActiveFilters
              ? lang === 'zh'
                ? '找不到符合搜尋條件或篩選的任務'
                : 'No tasks match your search or filters'
              : lang === 'zh'
                ? '此分類目前暫無開放中的任務'
                : 'No live tasks in this category right now.'}
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            {hasActiveFilters
              ? lang === 'zh'
                ? '試試更換關鍵字，或重置篩選條件。'
                : 'Try another keyword or reset filters below.'
              : lang === 'zh'
                ? '點擊底部「發布」按鈕發起任務，或切換其他分類查看！'
                : 'Tap Post below to create one, or browse another category.'}
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'zh' ? '重置篩選' : 'Reset Filters'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedCategory('menu')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '返回分類選單' : 'All Categories'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {postsWithDistance.map((post) => (
            <CleanTaskCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              creatorProfile={publicProfilesByUid?.[post.creatorId]}
              creatorRating={ratingStatsByUid?.[post.creatorId]}
              nowMs={nowMs}
              isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
              onClick={() => onSelectPost(post)}
              lang={lang}
            />
          ))}
        </div>
      )}
    </div>
  );
};
