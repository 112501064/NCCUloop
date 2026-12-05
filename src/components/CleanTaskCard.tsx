import React from 'react';
import {
  PostItem,
  UserProfile,
  Language,
  SexRestriction,
} from '../types';
import {
  calculateHaversineDistanceMeters,
  formatDistance,
  isFemaleDormLocationName,
  isMaleDormLocationName,
} from '../utils/lbs';
import { formatRemainingMinutes, getLiveRemainingMinutes } from '../utils/formatters';
import { getCategoryLabel } from '../utils/categories';
import {
  useAutoTranslateText,
  useAutoTranslateLocation,
} from '../hooks/useAutoTranslate';
import { I18N } from '../data/i18n';
import { MapPin, Clock, Users, Lock } from 'lucide-react';

interface CleanTaskCardProps {
  post: PostItem;
  currentUser: UserProfile;
  nowMs?: number;
  isPausedByReview?: boolean;
  showCategoryBadge?: boolean;
  onClick: () => void;
  lang: Language;
}

export const CleanTaskCard: React.FC<CleanTaskCardProps> = ({
  post,
  currentUser,
  nowMs = Date.now(),
  isPausedByReview = false,
  showCategoryBadge = true,
  onClick,
  lang,
}) => {
  const t = I18N[lang];

  const distanceMeters = calculateHaversineDistanceMeters(
    currentUser.currentCoordinates,
    post.locationCoordinates
  );
  const formattedDist = formatDistance(distanceMeters);
  const displayLocation = useAutoTranslateLocation(
    post.locationName,
    lang,
    post.locationNameEn
  );
  const displayTitle = useAutoTranslateText(post.title, lang, post.titleEn);

  const isEmergency = post.category === 'emergency';

  const effSex: SexRestriction =
    post.sexRestriction ??
    (post.isFemaleDormOnly || isFemaleDormLocationName(post.locationName)
      ? 'female'
      : isMaleDormLocationName(post.locationName)
        ? 'male'
        : 'none');
  const isSexRestricted = effSex === 'female' || effSex === 'male';

  const liveMins = getLiveRemainingMinutes(post, nowMs);
  const displayTime = isPausedByReview
    ? lang === 'zh'
      ? '⏸️ 安全審查中'
      : '⏸️ Paused'
    : liveMins !== undefined
      ? formatRemainingMinutes(liveMins, lang)
      : post.timeRemainingText || post.expiresAt;

  const remainingSpots = post.remainingQuota ?? post.totalQuota ?? 1;

  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-slate-800 rounded-2xl border p-4 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between space-y-3 active:scale-[0.99] ${
        isEmergency
          ? 'border-rose-200 hover:border-rose-300 dark:border-rose-800/80 dark:hover:border-rose-600'
          : 'border-slate-200/90 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-500'
      }`}
    >
      {/* Optional Category Pill (ONLY shown in All Tasks) + Optional Dorm/Restroom Tag */}
      {(showCategoryBadge || isSexRestricted) && (
        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
          {showCategoryBadge && (
            <span
              className={`px-2 py-0.5 rounded-lg font-bold font-mono ${
                isEmergency
                  ? 'bg-rose-50 text-rose-800 border border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800/80'
                  : 'bg-slate-100 text-slate-700 border border-slate-200/80 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600'
              }`}
            >
              {getCategoryLabel(post.category, lang)}
            </span>
          )}
          {isSexRestricted && (
            <span className="px-2 py-0.5 rounded-lg bg-stone-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold border border-stone-300 dark:border-slate-600 inline-flex items-center gap-1">
              <Lock className="w-2.5 h-2.5 text-slate-600 dark:text-slate-300" />
              <span>{lang === 'zh' ? '限定宿舍／廁所' : 'Dorm / Restroom'}</span>
            </span>
          )}
        </div>
      )}

      {/* Item 1: Task Title */}
      <div>
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 line-clamp-2 leading-snug">
          {displayTitle}
        </h3>
      </div>

      {/* Items 2, 3, 4, 5: Landmark · Countdown · Remaining Spots · Price */}
      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 font-mono min-w-0 flex-wrap">
          {/* Item 4: Landmark Location */}
          <span className="inline-flex items-center gap-1 min-w-0">
            <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate max-w-[100px]">{displayLocation}</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
              {formattedDist}
            </span>
          </span>

          <span className="text-slate-300 dark:text-slate-600">·</span>

          {/* Item 2: Remaining Countdown */}
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
            <span>{displayTime}</span>
          </span>

          <span className="text-slate-300 dark:text-slate-600">·</span>

          {/* Item 5: Remaining Spots */}
          <span className="inline-flex items-center gap-1 tabular-nums text-slate-700 dark:text-slate-200 font-semibold">
            <Users className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
            <span>
              {remainingSpots > 0
                ? lang === 'zh'
                  ? `剩 ${remainingSpots} 名額`
                  : `${remainingSpots} left`
                : lang === 'zh'
                  ? '已額滿'
                  : 'Full'}
            </span>
          </span>
        </div>

        {/* Item 3: Price / Free */}
        <div className="text-right shrink-0">
          {post.rewardAmount === 0 ? (
            <span className="font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 px-2.5 py-0.5 rounded-lg text-xs whitespace-nowrap">
              {t.free}
            </span>
          ) : (
            <span className="font-mono font-extrabold text-slate-900 dark:text-slate-50 text-sm tabular-nums whitespace-nowrap">
              NT$ {post.rewardAmount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
