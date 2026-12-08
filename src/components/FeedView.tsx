import React, { useEffect, useMemo, useState } from 'react';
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
import { getEffectiveMutualDirection } from '../config/appConfig';
import { I18N } from '../data/i18n';
import {
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  LIQUID_GLASS_CARD,
} from '../utils/glass';
import {
  ArrowLeft,
  CalendarDays,
  Car,
  ChevronDown,
  Globe,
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
  blockedPeerUids?: Set<string>;
  bookmarkedTaskIds?: string[];
  onToggleBookmark?: (postId: string) => void;
  onActiveCategoryChange?: (cat: 'menu' | 'all' | PrimaryTaskCategory) => void;
  mode?: 'tasks' | 'locations';
  lang: Language;
}

type CategoryViewSelection = 'menu' | 'all' | PrimaryTaskCategory;
type DirectionFilter = 'all' | 'seeking_help' | 'offering_help';
type FeedDisplayMode = 'grid' | 'timeline';

function getCategoryLineIcon(cat: PrimaryTaskCategory): React.ReactNode {
  switch (cat) {
    case 'leftovers':
      return <Share2 className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
    case 'emergency':
      return <Siren className="w-6 h-6 text-rose-600 dark:text-rose-400" strokeWidth={1.8} />;
    case 'lost_found':
      return <SearchCheck className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
    case 'marketplace':
      return <ShoppingBag className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
    case 'traffic':
      return <Car className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
    case 'group_buy':
      return <Users className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
    case 'tutor':
      return <GraduationCap className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
    case 'online_survey':
      return <Globe className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
    case 'other':
      return <Layers className="w-6 h-6 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />;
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
  blockedPeerUids,
  bookmarkedTaskIds = [],
  onToggleBookmark,
  onActiveCategoryChange,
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
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'latest' | 'closest'>('latest');
  const [displayMode, setDisplayMode] = useState<FeedDisplayMode>('grid');

  useEffect(() => {
    if (mode === 'tasks') {
      onActiveCategoryChange?.(selectedCategory);
    } else {
      onActiveCategoryChange?.('menu');
    }
  }, [selectedCategory, mode, onActiveCategoryChange]);

  // Base visible posts (respecting strict biological sex isolation & bidirectional user blocking, excluding drafts)
  const allVisiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (p.status === 'draft') {
        return false;
      }
      if (p.creatorId !== currentUser.id && blockedPeerUids?.has(p.creatorId)) {
        return false;
      }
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
  }, [posts, currentUser.id, currentUser.biologicalSex, blockedPeerUids]);

  const visibleOpenPosts = useMemo(() => {
    return allVisiblePosts.filter((p) => {
      const isPausedByReview = Boolean(underReviewTaskIds?.has(p.id));
      const isDelisted =
        isPostExpired(p, nowMs, isPausedByReview) ||
        p.status === 'completed' ||
        p.status === 'closed' ||
        p.status === 'refunded' ||
        p.status === 'cancelled' ||
        (p.remainingQuota !== undefined && p.remainingQuota <= 0);
      return !isDelisted;
    });
  }, [allVisiblePosts, underReviewTaskIds, nowMs]);

  // Keep optional prop reference cleanly acknowledged for backward compatibility
  void myActiveOrderTaskIds;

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
      online_survey: 0,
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
      online_survey: 0,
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

  // Hoisted above early returns to keep React hook count invariant across menu <-> category transitions
  const postsWithDistance = useMemo(() => {
    const searchTerms = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const filtered = allVisiblePosts.filter((p) => {
      if (selectedCategory !== 'all' && selectedCategory !== 'menu') {
        if (normalizeToPrimaryCategory(p.category) !== selectedCategory) {
          return false;
        }
      }

      if (directionFilter !== 'all') {
        if (getEffectiveMutualDirection(p) !== directionFilter) {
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

    const mapped = filtered.map((p) => {
      const isPausedByReview = Boolean(underReviewTaskIds?.has(p.id));
      const isExpired = isPostExpired(p, nowMs, isPausedByReview);
      const isCompleted =
        p.status === 'completed' ||
        p.status === 'closed' ||
        p.status === 'refunded' ||
        p.status === 'cancelled' ||
        (p.remainingQuota !== undefined && p.remainingQuota <= 0);
      const statusPriority = isCompleted ? 2 : isExpired ? 1 : 0;
      const isOnlineTask = p.category === 'online_survey' || Boolean(p.isOnline);
      return {
        ...p,
        isExpired,
        isCompleted,
        statusPriority,
        distanceMeters: isOnlineTask
          ? 0
          : calculateHaversineDistanceMeters(
              currentUser.currentCoordinates,
              p.locationCoordinates
            ),
      };
    });

    mapped.sort((a, b) => {
      if (a.statusPriority !== b.statusPriority) {
        return a.statusPriority - b.statusPriority;
      }
      if (sortBy === 'closest') {
        return a.distanceMeters - b.distanceMeters;
      }
      return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
    });

    return mapped;
  }, [
    allVisiblePosts,
    selectedCategory,
    directionFilter,
    searchQuery,
    underReviewTaskIds,
    nowMs,
    currentUser.currentCoordinates,
    sortBy,
  ]);

  const timelineGroups = useMemo(() => {
    const chronoSorted = [...postsWithDistance].sort(
      (a, b) => (b.createdAtMs ?? nowMs) - (a.createdAtMs ?? nowMs)
    );
    const map = new Map<
      string,
      {
        dateKey: string;
        dayNum: string;
        monthLabel: string;
        weekdayLabel: string;
        items: typeof postsWithDistance;
      }
    >();
    const weekdayNamesZh = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    const weekdayNamesEn = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    chronoSorted.forEach((post) => {
      const ts = post.createdAtMs ?? nowMs;
      const d = new Date(ts);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      if (!map.has(key)) {
        map.set(key, {
          dateKey: key,
          dayNum: day,
          monthLabel: `${d.getMonth() + 1}月`,
          weekdayLabel:
            lang === 'zh' ? weekdayNamesZh[d.getDay()] : weekdayNamesEn[d.getDay()],
          items: [],
        });
      }
      map.get(key)!.items.push(post);
    });
    return Array.from(map.values());
  }, [postsWithDistance, nowMs, lang]);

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
        nowMs={nowMs}
        underReviewTaskIds={underReviewTaskIds}
        blockedPeerUids={blockedPeerUids}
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
          className={`relative w-full overflow-hidden hover:border-slate-900/20 dark:hover:border-white/30 active:scale-[0.99] rounded-2xl px-4 py-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${LIQUID_GLASS_CARD}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15">
              <LayoutGrid className="w-5 h-5 text-slate-700 dark:text-neutral-200" strokeWidth={1.8} />
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-neutral-50 truncate">
              {lang === 'zh' ? '全部動態' : 'All Tasks'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 px-1">
            {categoryStats.totalUnread > 0 && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#18191D] dark:bg-white shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="text-xs font-medium text-slate-400 dark:text-neutral-500 tabular-nums">
              {visibleOpenPosts.length}
            </span>
          </div>
        </button>

        {/* True Circular Macaron Liquid Glass Bubbles (2 cols mobile, 4 cols sm+) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 px-1 pt-1">
          {EIGHT_TASK_CATEGORIES.map((cat) => {
            const totalCount = categoryStats.total[cat.id];
            const unreadCount = categoryStats.unread[cat.id];
            const isEmergency = cat.id === 'emergency';

            return (
              <div
                key={cat.id}
                className="relative w-full max-w-[144px] mx-auto aspect-square"
              >
                <button
                  type="button"
                  onClick={() => handleOpenCategory(cat.id)}
                  className={`relative w-full h-full rounded-full overflow-hidden active:scale-[0.95] transition-all cursor-pointer flex flex-col items-center justify-center gap-2 p-3 text-center ${LIQUID_GLASS_CARD} ${
                    isEmergency
                      ? 'hover:border-rose-300/80 dark:hover:border-rose-400/40'
                      : 'hover:border-slate-900/20 dark:hover:border-white/30'
                  }`}
                >
                  {/* Soft Radial Macaron Halo */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full opacity-40 dark:opacity-22"
                    style={{
                      background: `radial-gradient(circle at 35% 30%, ${cat.macaronGlowColor} 0%, transparent 72%)`,
                    }}
                  />

                  <div
                    className={`relative z-10 w-11 h-11 rounded-full border backdrop-blur-md flex items-center justify-center shrink-0 ${
                      isEmergency
                        ? 'bg-rose-50/85 border-rose-200/80 dark:bg-rose-500/18 dark:border-rose-400/30'
                        : 'bg-white/70 border-white/85 dark:bg-white/[0.08] dark:border-white/15'
                    }`}
                  >
                    {getCategoryLineIcon(cat.id)}
                  </div>

                  <span className="relative z-10 text-xs font-bold text-slate-900 dark:text-neutral-50 leading-tight truncate max-w-[110px]">
                    {lang === 'zh' ? cat.labelZh : cat.labelEn}
                  </span>
                </button>

                {/* Floating Matching-Color Translucent Mini Circular Badge */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 right-1 z-20 min-w-[28px] h-7 px-1.5 rounded-full backdrop-blur-xl border border-white/85 dark:border-white/25 shadow-sm flex items-center justify-center gap-1"
                  style={{
                    backgroundColor: cat.macaronGlowColor,
                    boxShadow: `0 4px 12px ${cat.macaronGlowColor}`,
                  }}
                >
                  {unreadCount > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#18191D] shrink-0" />
                  )}
                  <span className="text-[11px] font-mono font-extrabold text-slate-900 dark:text-slate-950 tabular-nums leading-none">
                    {totalCount}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Tier 2: Drill-down Category Task List
  const hasActiveFilters = searchQuery.trim().length > 0 || directionFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setDirectionFilter('all');
  };

  return (
    <div className="space-y-3 pb-24">
      {/* Top Icon-Only Return + Category Switcher + View Mode & Sort */}
      <div className="flex items-center justify-between gap-2 pt-[max(env(safe-area-inset-top),4px)]">
        <button
          type="button"
          aria-label={lang === 'zh' ? '返回分類選單' : 'Back to Categories'}
          onClick={() => {
            setSelectedCategory('menu');
            setSearchQuery('');
            setDirectionFilter('all');
          }}
          className="w-10 h-10 rounded-full bg-white/55 dark:bg-white/[0.08] backdrop-blur-xl border border-white/75 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/[0.14] text-slate-700 dark:text-neutral-200 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="relative flex-1 min-w-0">
          <select
            aria-label={lang === 'zh' ? '切換任務分類' : 'Switch task category'}
            value={selectedCategory}
            onChange={(e) => handleOpenCategory(e.target.value as 'all' | PrimaryTaskCategory)}
            className="w-full min-h-[40px] appearance-none bg-white/55 dark:bg-white/[0.08] backdrop-blur-xl border border-white/75 dark:border-white/15 hover:border-slate-900/20 dark:hover:border-white/25 rounded-full pl-4 pr-8 py-2 text-xs font-bold text-slate-900 dark:text-neutral-50 focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="all" className="dark:bg-[#18191D]">
              {lang === 'zh' ? `全部動態 · ${visibleOpenPosts.length}` : `All Tasks · ${visibleOpenPosts.length}`}
            </option>
            {EIGHT_TASK_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id} className="dark:bg-[#18191D]">
                {lang === 'zh'
                  ? `${cat.labelZh} · ${categoryStats.total[cat.id]}`
                  : `${cat.labelEn} · ${categoryStats.total[cat.id]}`}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Chronological Sticky Date Rail vs Grid View Toggle */}
        <button
          type="button"
          onClick={() => setDisplayMode((prev) => (prev === 'grid' ? 'timeline' : 'grid'))}
          title={lang === 'zh' ? '切換卡片／時間軸檢視' : 'Toggle Grid / Timeline'}
          className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            displayMode === 'timeline'
              ? `${HIGH_CONTRAST_BUTTON} border-transparent`
              : 'bg-white/50 dark:bg-white/[0.06] backdrop-blur-xl border-white/75 dark:border-white/12 text-slate-700 dark:text-neutral-200 hover:bg-white/75 dark:hover:bg-white/[0.12]'
          }`}
        >
          {displayMode === 'timeline' ? (
            <>
              <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'zh' ? '時間軸' : 'Timeline'}</span>
            </>
          ) : (
            <>
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'zh' ? '卡片' : 'Grid'}</span>
            </>
          )}
        </button>

        {/* Sort Toggle */}
        {displayMode === 'grid' && (
          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === 'latest' ? 'closest' : 'latest'))}
            className="min-h-[40px] px-3 rounded-xl bg-white/50 dark:bg-white/[0.06] backdrop-blur-xl border border-white/75 dark:border-white/12 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-white/75 dark:hover:bg-white/[0.12] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
          >
            {sortBy === 'latest' ? t.pillLatest : t.pillClosest}
          </button>
        )}
      </div>

      {/* Keyword Search Input */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 pointer-events-none z-10" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'zh'
              ? '搜尋任務標題、內容或政大地標...'
              : 'Search tasks, details, or NCCU landmarks...'
          }
          className="w-full min-h-[44px] bg-white/50 dark:bg-white/[0.06] backdrop-blur-xl border border-white/75 dark:border-white/12 focus:border-slate-900/40 dark:focus:border-white/40 rounded-2xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 shadow-2xs focus:outline-none transition-colors"
        />
        {searchQuery.length > 0 && (
          <button
            type="button"
            aria-label={lang === 'zh' ? '清除搜尋' : 'Clear search'}
            onClick={() => setSearchQuery('')}
            className="absolute right-2 w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white/70 dark:hover:text-neutral-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 100%-Width Segmented Filter Bar: 全部 / 對方求助 / 對方提供 */}
      <div className={`w-full grid grid-cols-3 gap-1 p-1 rounded-2xl ${GLASS_SEGMENTED_BAR}`}>
        {(
          [
            { id: 'all' as const, zh: '全部', en: 'All' },
            { id: 'seeking_help' as const, zh: '對方求助', en: 'Seeking Help' },
            { id: 'offering_help' as const, zh: '對方提供', en: 'Offering' },
          ] as const
        ).map((tab) => {
          const active = directionFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDirectionFilter(tab.id)}
              className={`min-h-[36px] px-2 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? GLASS_SEGMENTED_PILL_ACTIVE
                  : 'font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200 border border-transparent'
              }`}
            >
              {lang === 'zh' ? tab.zh : tab.en}
            </button>
          );
        })}
      </div>

      {/* Filtered Task Cards (Grid or Chronological Sticky Date Rail) */}
      {postsWithDistance.length === 0 ? (
        <div className={`relative overflow-hidden rounded-2xl p-8 text-center space-y-3 text-xs text-slate-500 dark:text-neutral-400 ${LIQUID_GLASS_CARD}`}>
          <p className="font-bold text-sm text-slate-800 dark:text-neutral-100">
            {hasActiveFilters
              ? lang === 'zh'
                ? '找不到符合條件的任務'
                : 'No matching tasks'
              : lang === 'zh'
                ? '此分類目前暫無開放中的任務'
                : 'No live tasks in this category right now.'}
          </p>
          <div className="pt-1 flex items-center justify-center">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className={`min-h-[40px] px-4 py-2 rounded-full font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">
                  {lang === 'zh' ? '重置篩選' : 'Reset Filters'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedCategory('menu')}
                className={`min-h-[40px] px-4 py-2 rounded-full font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">
                  {lang === 'zh' ? '返回分類選單' : 'Back to Categories'}
                </span>
              </button>
            )}
          </div>
        </div>
      ) : displayMode === 'timeline' ? (
        <div className="space-y-5">
          {timelineGroups.map((group) => (
            <div key={group.dateKey} className="flex items-start gap-3">
              {/* Borderless Sticky Oversized Date Rail */}
              <div className="sticky top-[68px] z-10 w-14 sm:w-16 self-start shrink-0 flex flex-col items-center justify-center py-2 text-center select-none">
                <span className="text-[10px] font-bold tracking-wide text-slate-500 dark:text-neutral-400">
                  {group.monthLabel}
                </span>
                <span className="text-2xl font-extrabold font-mono leading-tight text-slate-900 dark:text-neutral-50 tabular-nums">
                  {group.dayNum}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-neutral-400">
                  {group.weekdayLabel}
                </span>
              </div>

              {/* Right Chronological Task Cards */}
              <div className="flex-1 min-w-0 space-y-2.5">
                {group.items.map((post) => (
                  <CleanTaskCard
                    key={post.id}
                    post={post}
                    currentUser={currentUser}
                    nowMs={nowMs}
                    isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
                    showCategoryBadge={selectedCategory === 'all'}
                    isBookmarked={bookmarkedTaskIds.includes(post.id)}
                    onToggleBookmark={onToggleBookmark}
                    onClick={() => onSelectPost(post)}
                    lang={lang}
                  />
                ))}
              </div>
            </div>
          ))}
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
              isBookmarked={bookmarkedTaskIds.includes(post.id)}
              onToggleBookmark={onToggleBookmark}
              onClick={() => onSelectPost(post)}
              lang={lang}
            />
          ))}
        </div>
      )}
    </div>
  );
};
