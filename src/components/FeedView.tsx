import React, { useMemo, useState } from 'react';
import {
  PostItem,
  UserProfile,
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
  EIGHT_TASK_CATEGORIES,
} from '../utils/categories';
import { getCachedTranslation, isPostExpired } from '../utils/formatters';
import { I18N } from '../data/i18n';
import {
  ArrowLeft,
  Car,
  ChevronDown,
  GraduationCap,
  Layers,
  LayoutGrid,
  RotateCcw,
  Search,
  SearchCheck,
  Share2,
  ShoppingBag,
  Siren,
  Users,
  X,
} from 'lucide-react';

interface FeedViewProps {
  posts: PostItem[];
  currentUser: UserProfile;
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
type LobbyScopeTab = 'all' | 'claimed' | 'posted';

function getCategoryLineIcon(cat: PrimaryTaskCategory): React.ReactNode {
  switch (cat) {
    case 'leftovers':
      return <Share2 className="w-6 h-6 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'emergency':
      return <Siren className="w-6 h-6 text-rose-600 dark:text-rose-400" strokeWidth={1.8} />;
    case 'lost_found':
      return <SearchCheck className="w-6 h-6 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'marketplace':
      return <ShoppingBag className="w-6 h-6 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'traffic':
      return <Car className="w-6 h-6 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'group_buy':
      return <Users className="w-6 h-6 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'tutor':
      return <GraduationCap className="w-6 h-6 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
    case 'other':
      return <Layers className="w-6 h-6 text-slate-700 dark:text-slate-200" strokeWidth={1.8} />;
  }
}

export const FeedView: React.FC<FeedViewProps> = ({
  posts,
  currentUser,
  nowMs = Date.now(),
  onSelectPost,
  onUpdateLocation,
  underReviewTaskIds,
  myActiveOrderTaskIds,
  mode = 'tasks',
  lang,
}) => {
  const t = I18N[lang];

  const seenStorageKey = `nccu_loop_seen_tasks_${currentUser.id}`;
  const [seenTaskIds, setSeenTaskIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(seenStorageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [selectedCategory, setSelectedCategory] = useState<CategoryViewSelection>('menu');
  const [lobbyTab, setLobbyTab] = useState<LobbyScopeTab>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'latest' | 'closest'>('latest');

  // Base visible open tasks (respecting expiration, quota, & strict biological sex isolation)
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

  // Posts visible in "我接單" or "我發佈" scope tabs
  const scopeBasePosts = useMemo(() => {
    if (lobbyTab === 'claimed') {
      return posts.filter(
        (p) =>
          Boolean(myActiveOrderTaskIds?.has(p.id)) &&
          p.status !== 'cancelled' &&
          p.status !== 'refunded'
      );
    }
    if (lobbyTab === 'posted') {
      return posts.filter(
        (p) =>
          p.creatorId === currentUser.id &&
          p.status !== 'cancelled' &&
          p.status !== 'refunded'
      );
    }
    return visibleOpenPosts;
  }, [lobbyTab, posts, visibleOpenPosts, myActiveOrderTaskIds, currentUser.id]);

  // Live counts & unread counts per category
  const seenSet = useMemo(() => new Set(seenTaskIds), [seenTaskIds]);

  const categoryStats = useMemo(() => {
    const total: Record<PrimaryTaskCategory, number> = {
      leftovers: 0,
      emergency: 0,
      lost_found: 0,
      marketplace: 0,
      traffic: 0,
      group_buy: 0,
      tutor: 0,
      other: 0,
    };
    const unread: Record<PrimaryTaskCategory, number> = {
      leftovers: 0,
      emergency: 0,
      lost_found: 0,
      marketplace: 0,
      traffic: 0,
      group_buy: 0,
      tutor: 0,
      other: 0,
    };
    visibleOpenPosts.forEach((p) => {
      const norm = normalizeToPrimaryCategory(p.category);
      total[norm] += 1;
      if (!seenSet.has(p.id)) {
        unread[norm] += 1;
      }
    });
    const totalUnread = visibleOpenPosts.filter((p) => !seenSet.has(p.id)).length;
    return { total, unread, totalUnread };
  }, [visibleOpenPosts, seenSet]);

  const markCategoryAsSeen = (cat: 'all' | PrimaryTaskCategory) => {
    const idsToMark = visibleOpenPosts
      .filter((p) => cat === 'all' || normalizeToPrimaryCategory(p.category) === cat)
      .map((p) => p.id);
    if (idsToMark.length === 0) return;
    setSeenTaskIds((prev) => {
      const next = Array.from(new Set([...prev, ...idsToMark])).slice(-500);
      try {
        window.localStorage.setItem(seenStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleOpenCategory = (cat: 'all' | PrimaryTaskCategory) => {
    markCategoryAsSeen(cat);
    setSelectedCategory(cat);
  };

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

  // Tier 1: Full-Viewport Compact Category Grid (All Tasks + 8 Categories)
  if (selectedCategory === 'menu') {
    return (
      <div className="space-y-2.5 pb-24">
        {/* Top Full-Width "全部動態" Card */}
        <button
          type="button"
          onClick={() => handleOpenCategory('all')}
          className="w-full bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 active:scale-[0.99] rounded-2xl px-4 py-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 shadow-2xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <LayoutGrid className="w-6 h-6" strokeWidth={1.8} />
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
              {lang === 'zh' ? '全部動態' : 'All Tasks'}
            </div>
          </div>

          {categoryStats.totalUnread > 0 ? (
            <span className="min-w-[24px] h-6 px-1.5 rounded-full bg-rose-600 text-white text-xs font-mono font-bold flex items-center justify-center tabular-nums shrink-0">
              {categoryStats.totalUnread > 99 ? '99+' : categoryStats.totalUnread}
            </span>
          ) : (
            <span className="text-sm font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0 px-1">
              {visibleOpenPosts.length}
            </span>
          )}
        </button>

        {/* 2x4 Equal-Fill 8 Category Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          {EIGHT_TASK_CATEGORIES.map((cat) => {
            const totalCount = categoryStats.total[cat.id];
            const unreadCount = categoryStats.unread[cat.id];
            const isEmergency = cat.id === 'emergency';

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleOpenCategory(cat.id)}
                className={`bg-white dark:bg-slate-800 border active:scale-[0.98] rounded-2xl p-4 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[118px] shadow-2xs ${
                  isEmergency
                    ? 'border-rose-200/90 hover:border-rose-400 dark:border-rose-800/80 dark:hover:border-rose-600'
                    : 'border-slate-200/90 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                      isEmergency
                        ? 'bg-rose-50 border-rose-200/80 dark:bg-rose-950/50 dark:border-rose-800/80'
                        : 'bg-stone-50 border-slate-200/80 dark:bg-slate-900/70 dark:border-slate-700'
                    }`}
                  >
                    {getCategoryLineIcon(cat.id)}
                  </div>

                  {unreadCount > 0 ? (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-mono font-bold flex items-center justify-center tabular-nums shrink-0">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  ) : (
                    <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0 pt-0.5">
                      {totalCount}
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                    {lang === 'zh' ? cat.labelZh : cat.labelEn}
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

  const filtered = scopeBasePosts.filter((p) => {
    if (selectedCategory !== 'all') {
      if (normalizeToPrimaryCategory(p.category) !== selectedCategory) {
        return false;
      }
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

  const hasActiveFilters = searchQuery.trim().length > 0 || lobbyTab !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setLobbyTab('all');
  };

  return (
    <div className="space-y-3 pb-24">
      {/* Top Icon-Only Return + Category Switcher */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={lang === 'zh' ? '返回分類選單' : 'Back to Categories'}
          onClick={() => {
            setSelectedCategory('menu');
            setSearchQuery('');
            setLobbyTab('all');
          }}
          className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="relative flex-1">
          <select
            aria-label={lang === 'zh' ? '切換任務分類' : 'Switch task category'}
            value={selectedCategory}
            onChange={(e) => handleOpenCategory(e.target.value as 'all' | PrimaryTaskCategory)}
            className="w-full min-h-[40px] appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-xl pl-3.5 pr-9 py-2 text-xs font-bold text-slate-900 dark:text-slate-50 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
          >
            <option value="all">{lang === 'zh' ? '全部動態' : 'All Tasks'}</option>
            {EIGHT_TASK_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {lang === 'zh' ? cat.labelZh : cat.labelEn}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Sort Toggle */}
        <button
          type="button"
          onClick={() => setSortBy((prev) => (prev === 'latest' ? 'closest' : 'latest'))}
          className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {sortBy === 'latest' ? t.pillLatest : t.pillClosest}
        </button>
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
              ? '搜尋任務標題、內容或政大地標...'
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

      {/* 100%-Width Segmented Filter Bar: 全部大廳 / 我接單 / 我發佈 */}
      <div className="w-full grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700">
        {(
          [
            { id: 'all' as const, zh: '全部大廳', en: 'All Lobby' },
            { id: 'claimed' as const, zh: '我接單', en: 'Claimed' },
            { id: 'posted' as const, zh: '我發佈', en: 'Posted' },
          ] as const
        ).map((tab) => {
          const active = lobbyTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLobbyTab(tab.id)}
              className={`min-h-[36px] px-2 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'zh' ? tab.zh : tab.en}
            </button>
          );
        })}
      </div>

      {/* Filtered Task Cards */}
      {postsWithDistance.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center space-y-3 text-xs text-slate-500 dark:text-slate-400">
          <p className="font-bold text-sm text-slate-800 dark:text-slate-100">
            {hasActiveFilters
              ? lang === 'zh'
                ? '找不到符合條件的任務'
                : 'No matching tasks'
              : lang === 'zh'
                ? '此分類目前暫無開放中的任務'
                : 'No live tasks in this category right now.'}
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">
                  {lang === 'zh' ? '重置篩選' : 'Reset Filters'}
                </span>
              </button>
            )}
            <button
              type="button"
              aria-label={lang === 'zh' ? '返回分類選單' : 'Back to Categories'}
              onClick={() => setSelectedCategory('menu')}
              className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {postsWithDistance.map((post) => (
            <CleanTaskCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              nowMs={nowMs}
              isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
              showCategoryBadge={selectedCategory === 'all'}
              onClick={() => onSelectPost(post)}
              lang={lang}
            />
          ))}
        </div>
      )}
    </div>
  );
};
