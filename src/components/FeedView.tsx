import React, { useState } from 'react';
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
import {
  calculateHaversineDistanceMeters,
  findNearestLandmark,
  formatDistance,
  localizeLocationName,
  isFemaleDormLocationName,
  isMaleDormLocationName,
  Coordinates,
} from '../utils/lbs';
import { getCachedTranslation, isPostExpired } from '../utils/formatters';
import { I18N } from '../data/i18n';
import {
  MapPin,
  Navigation,
  Loader2,
  Search,
  X,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';

export type LocationZoneFilter = 'nearby' | 'downhill' | 'uphill_dorms' | 'zhinan';
export type TaskCategoryFilter =
  | 'all'
  | 'emergency'
  | 'errand_market'
  | 'leftovers_group'
  | 'tutor_traffic';

interface FeedViewProps {
  posts: PostItem[];
  currentUser: UserProfile;
  publicProfilesByUid?: Record<string, PublicProfileItem>;
  ratingStatsByUid?: Record<string, RatingStats>;
  nowMs?: number;
  onSelectPost: (post: PostItem) => void;
  onUpdateLocation: (coords: Coordinates, areaLabel: string, zone: CampusZone) => void;
  underReviewTaskIds?: Set<string>;
  myActiveOrderTaskIds?: Set<string>;
  mode?: 'tasks' | 'locations';
  lang: Language;
}

const DOWNHILL_KEYWORDS = [
  '總圖',
  '中正圖書',
  '商院',
  '商學院',
  '商館',
  '達賢',
  '麥側',
  '校門口',
  '山下',
  '行政',
  '綜院',
  '綜合院館',
  '季陶',
  '果夫',
  '百年',
  '藝文',
  '水岸',
];

const UPHILL_DORM_KEYWORDS = ['自強', '莊敬', '山上', '宿舍', '女宿', '男宿', '舍區'];

const ZHINAN_KEYWORDS = [
  '指南',
  '政大一街',
  '政大二街',
  '麥側',
  '商圈',
  '木柵',
  '道南',
  '校門口',
  '康是美',
  '全家',
  '7-11',
];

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

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<TaskCategoryFilter>('all');
  const [locationFilter, setLocationFilter] = useState<LocationZoneFilter>('nearby');
  const [availableOnly, setAvailableOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'latest' | 'closest'>('latest');
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'gps' | 'denied'>('idle');

  const nearest = findNearestLandmark(currentUser.currentCoordinates);

  const handleRequestGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('denied');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const closestLandmark = findNearestLandmark(coords);
        onUpdateLocation(
          coords,
          lang === 'zh' ? closestLandmark.landmark.name : closestLandmark.landmark.nameEn,
          closestLandmark.landmark.zone
        );
        setGeoStatus('gps');
        setIsLocating(false);
      },
      () => {
        setGeoStatus('denied');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const searchTerms = searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const matchesLocationZone = (post: PostItem, zoneFilter: LocationZoneFilter): boolean => {
    if (zoneFilter === 'nearby') return true;
    const locText = `${post.locationName} ${post.locationNameEn || ''}`.toLowerCase();
    if (zoneFilter === 'downhill') {
      return (
        post.locationZone === 'downhill' ||
        DOWNHILL_KEYWORDS.some((kw) => locText.includes(kw.toLowerCase()))
      );
    }
    if (zoneFilter === 'uphill_dorms') {
      return (
        post.locationZone === 'dorms' ||
        post.locationZone === 'uphill' ||
        UPHILL_DORM_KEYWORDS.some((kw) => locText.includes(kw.toLowerCase()))
      );
    }
    if (zoneFilter === 'zhinan') {
      return (
        post.locationZone === 'off_campus' ||
        ZHINAN_KEYWORDS.some((kw) => locText.includes(kw.toLowerCase()))
      );
    }
    return true;
  };

  const filtered = posts.filter((p) => {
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

    if (availableOnly) {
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

    if (mode === 'locations') {
      return matchesLocationZone(p, locationFilter);
    }

    if (activeFilter === 'all') return true;
    if (activeFilter === 'emergency') return p.category === 'emergency';
    if (activeFilter === 'errand_market') {
      return p.category === 'marketplace' || p.category === 'rental';
    }
    if (activeFilter === 'leftovers_group') {
      return p.category === 'leftovers' || p.category === 'group_buy';
    }
    if (activeFilter === 'tutor_traffic') {
      return p.category === 'tutor' || p.category === 'skill' || p.category === 'traffic';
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

  if (mode === 'locations' || sortBy === 'closest') {
    postsWithDistance.sort((a, b) => a.distanceMeters - b.distanceMeters);
  } else {
    postsWithDistance.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  }

  const categoryButtons: { id: TaskCategoryFilter; label: string }[] = [
    { id: 'all', label: lang === 'zh' ? '全部' : 'All' },
    { id: 'emergency', label: lang === 'zh' ? '🚨 緊急求救' : '🚨 Emergency' },
    { id: 'errand_market', label: lang === 'zh' ? '代買跑腿' : 'Errands & Market' },
    { id: 'leftovers_group', label: lang === 'zh' ? '剩食團購' : 'Leftovers & Group' },
    { id: 'tutor_traffic', label: lang === 'zh' ? '課業共乘' : 'Study & Ride' },
  ];

  const locationButtons: { id: LocationZoneFilter; label: string }[] = [
    { id: 'nearby', label: lang === 'zh' ? '📍 離我最近' : '📍 Nearest' },
    {
      id: 'downhill',
      label: lang === 'zh' ? '山下校區（總圖/商院/麥側）' : 'Downhill (Library/Commerce/McD)',
    },
    {
      id: 'uphill_dorms',
      label: lang === 'zh' ? '山上宿舍區（自強十舍/莊敬外舍）' : 'Uphill & Dorms (Ziqiang/Zhuangjing)',
    },
    { id: 'zhinan', label: lang === 'zh' ? '指南路商圈' : 'Zhinan Rd. Area' },
  ];

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    (mode === 'tasks' ? activeFilter !== 'all' : locationFilter !== 'nearby') ||
    availableOnly;

  const handleResetFilters = () => {
    setSearchQuery('');
    setActiveFilter('all');
    setLocationFilter('nearby');
    setAvailableOnly(false);
  };

  const nearestLabel = localizeLocationName(
    nearest.landmark.name,
    lang,
    nearest.landmark.nameEn
  );

  return (
    <div className="space-y-3.5 pb-24">
      {mode === 'tasks' ? (
        <>
          {/* Clean Top Search Bar */}
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'zh'
                  ? '搜尋任務標題、內容或政大地標（如：總圖、麥側、教科書）...'
                  : 'Search tasks, details, or NCCU landmarks...'
              }
              className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-slate-400 rounded-2xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs focus:outline-none transition-colors"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                aria-label={lang === 'zh' ? '清除搜尋' : 'Clear search'}
                onClick={() => setSearchQuery('')}
                className="absolute right-2 w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Minimalist Horizontal Category Capsules */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            {categoryButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActiveFilter(btn.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer font-semibold border ${
                  activeFilter === btn.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Subtle Single-Line Count & Inline Controls */}
          <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-500">
            <span className="font-mono font-semibold text-slate-600 tabular-nums">
              {postsWithDistance.length} {lang === 'zh' ? '則進行中任務' : 'live tasks'}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAvailableOnly((prev) => !prev)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  availableOnly
                    ? 'bg-emerald-700 text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{lang === 'zh' ? '僅顯示可接單' : 'Claimable'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSortBy((prev) => (prev === 'latest' ? 'closest' : 'latest'))}
                className="min-h-[32px] px-2.5 py-1 rounded-lg font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                {sortBy === 'latest' ? t.pillLatest : t.pillClosest}
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Dedicated Locations View: 4 Quick Campus Area Switchers */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            {locationButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setLocationFilter(btn.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs whitespace-nowrap shrink-0 transition-all cursor-pointer font-semibold border ${
                  locationFilter === btn.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Compact Slim LBS Status & GPS Locate Strip */}
          <div className="bg-white border border-slate-200/90 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
              <div className="min-w-0 flex items-center gap-1.5 flex-wrap text-xs">
                <span className="font-mono font-semibold text-emerald-800 tabular-nums truncate">
                  {lang === 'zh'
                    ? `距${nearestLabel} ${formatDistance(nearest.distanceMeters)}`
                    : `${formatDistance(nearest.distanceMeters)} from ${nearestLabel}`}
                </span>
                <span className="text-[11px] text-slate-400">
                  {geoStatus === 'gps'
                    ? lang === 'zh'
                      ? '· 已啟用 GPS'
                      : '· Live GPS'
                    : geoStatus === 'denied'
                      ? lang === 'zh'
                        ? '· 預設政大座標'
                        : '· Default campus coords'
                      : ''}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRequestGeolocation}
              disabled={isLocating}
              className="min-h-[36px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors whitespace-nowrap"
            >
              {isLocating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Navigation className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>
                {isLocating
                  ? lang === 'zh'
                    ? '定位中...'
                    : 'Locating...'
                  : lang === 'zh'
                    ? '更新定位'
                    : 'Locate Me'}
              </span>
            </button>
          </div>

          {/* Search & Availability Strip for Locations */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'zh'
                    ? '篩選此區域地標或任務關鍵字...'
                    : 'Filter tasks in this area...'
                }
                className="w-full min-h-[40px] bg-white border border-slate-200 focus:border-slate-400 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  aria-label={lang === 'zh' ? '清除搜尋' : 'Clear search'}
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1.5 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAvailableOnly((prev) => !prev)}
              className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                availableOnly
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '可接單' : 'Open'}</span>
            </button>
          </div>
        </>
      )}

      {/* Clean Cards Stream */}
      {postsWithDistance.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center space-y-3 text-xs text-slate-500">
          <p className="font-bold text-sm text-slate-800">
            {hasActiveFilters
              ? lang === 'zh'
                ? '找不到符合搜尋條件或篩選的任務'
                : 'No tasks match your search or active filters'
              : lang === 'zh'
                ? '目前暫無進行中任務'
                : 'No live tasks right now.'}
          </p>
          <p className="text-[11px] text-slate-400">
            {hasActiveFilters
              ? lang === 'zh'
                ? '試試更換關鍵字或區域分頁，或點擊下方重置所有篩選條件。'
                : 'Try another keyword or zone, or reset filters below.'
              : lang === 'zh'
                ? '點擊底部中間「+ 發布」即可發起校園互助需求！'
                : 'Tap + Post below to create a new task!'}
          </p>
          {hasActiveFilters && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'zh' ? '重置篩選' : 'Reset Filters'}</span>
              </button>
            </div>
          )}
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
