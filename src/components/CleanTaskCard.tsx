import React from 'react';
import {
  PostItem,
  UserProfile,
  PublicProfileItem,
  RatingStats,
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
import {
  useAutoTranslateText,
  useAutoTranslateLocation,
} from '../hooks/useAutoTranslate';
import { I18N } from '../data/i18n';
import { MapPin, Clock, User, Lock } from 'lucide-react';

interface CleanTaskCardProps {
  post: PostItem;
  currentUser: UserProfile;
  creatorProfile?: PublicProfileItem;
  creatorRating?: RatingStats;
  nowMs?: number;
  isPausedByReview?: boolean;
  onClick: () => void;
  lang: Language;
}

export const CleanTaskCard: React.FC<CleanTaskCardProps> = ({
  post,
  currentUser,
  creatorProfile,
  creatorRating,
  nowMs = Date.now(),
  isPausedByReview = false,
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

  const categoryConfig: Record<string, { label: string; bg: string; text: string }> = {
    leftovers: {
      label: lang === 'zh' ? '即時剩食' : 'Food Sharing',
      bg: 'bg-amber-50 border border-amber-200/80',
      text: 'text-amber-900',
    },
    emergency: {
      label: lang === 'zh' ? '緊急求救' : 'SOS / Urgent',
      bg: 'bg-rose-50 border border-rose-200/80',
      text: 'text-rose-800',
    },
    lost_found: {
      label: lang === 'zh' ? '失物招領' : 'Lost & Found',
      bg: 'bg-stone-100 border border-stone-200',
      text: 'text-slate-800',
    },
    marketplace: {
      label: lang === 'zh' ? '二手用品' : 'Second-hand',
      bg: 'bg-slate-100 border border-slate-200',
      text: 'text-slate-800',
    },
    traffic: {
      label: lang === 'zh' ? '交通共乘' : 'Carpool / Ride',
      bg: 'bg-slate-100 border border-slate-200',
      text: 'text-slate-800',
    },
    group_buy: {
      label: lang === 'zh' ? '揪團' : 'Hangout / Group',
      bg: 'bg-slate-100 border border-slate-200',
      text: 'text-slate-800',
    },
    tutor: {
      label: lang === 'zh' ? '家教伴讀' : 'Tutoring & Study',
      bg: 'bg-slate-100 border border-slate-200',
      text: 'text-slate-800',
    },
    rental: {
      label: lang === 'zh' ? '二手用品' : 'Second-hand',
      bg: 'bg-slate-100 border border-slate-200',
      text: 'text-slate-800',
    },
    skill: {
      label: lang === 'zh' ? '家教伴讀' : 'Tutoring & Study',
      bg: 'bg-slate-100 border border-slate-200',
      text: 'text-slate-800',
    },
  };

  const catStyle = categoryConfig[post.category] || categoryConfig.marketplace;

  // STRICT CATEGORY SEPARATION: Emergency tasks NEVER display quota / group-buy badges
  const showQuotaBadge =
    (post.category === 'leftovers' || post.category === 'group_buy') &&
    post.remainingQuota !== undefined;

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
      ? '⏸️ 安全確認中'
      : '⏸️ Paused'
    : liveMins !== undefined
      ? formatRemainingMinutes(liveMins, lang)
      : post.timeRemainingText || post.expiresAt;
  const resolvedCreatorName = creatorProfile?.nickname || post.creatorName;
  const resolvedTrustScore = creatorProfile?.trustScore ?? post.creatorTrustScore;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl border p-4 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between space-y-3 active:scale-[0.99] ${
        post.category === 'emergency'
          ? 'border-rose-200 hover:border-rose-300'
          : 'border-slate-200/90 hover:border-slate-300'
      }`}
    >
      {/* Row 1: Category + Quota (Leftovers/GroupBuy only) + Identity + Distance */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] font-mono ${catStyle.bg} ${catStyle.text}`}
          >
            {catStyle.label}
          </span>

          {showQuotaBadge && (
            <span
              className={`px-2 py-0.5 rounded-lg font-mono text-[11px] font-bold border ${
                (post.remainingQuota || 0) > 0
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {post.category === 'leftovers' ? '🍱' : '🛒'}{' '}
              {(post.remainingQuota || 0) > 0
                ? post.category === 'leftovers'
                  ? lang === 'zh'
                    ? `剩餘 ${post.remainingQuota} 份`
                    : `${post.remainingQuota} left`
                  : lang === 'zh'
                    ? `剩 ${post.remainingQuota} 名額`
                    : `${post.remainingQuota} spots`
                : lang === 'zh'
                  ? '已額滿'
                  : 'Full'}
            </span>
          )}

          {isSexRestricted && (
            <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-slate-800 font-bold text-[10px] border border-stone-300 inline-flex items-center gap-1">
              <Lock className="w-2.5 h-2.5 text-slate-600" />
              <span>
                {effSex === 'female'
                  ? lang === 'zh'
                    ? '限生理女 · 實名'
                    : 'Bio Female · Real-ID'
                  : lang === 'zh'
                    ? '限生理男 · 實名'
                    : 'Bio Male · Real-ID'}
              </span>
            </span>
          )}

          {post.isCreatorAnonymous === true && !isSexRestricted ? (
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[10px] border border-slate-200">
              {lang === 'zh' ? '🛡️ 匿名防護中' : '🛡️ Anonymous'}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-lg bg-slate-50 text-slate-700 font-medium text-[11px] border border-slate-200/80 inline-flex items-center gap-1 max-w-[115px] truncate">
              <User className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">
                {isSexRestricted && post.creatorRealName
                  ? `${resolvedCreatorName}（${post.creatorRealName}）`
                  : resolvedCreatorName}
              </span>
            </span>
          )}
        </div>

        {/* Distance Badge */}
        <div className="flex items-center gap-1 bg-slate-50 border border-slate-200/80 text-slate-700 px-2 py-1 rounded-lg text-[11px] font-mono font-medium shrink-0">
          <MapPin className="w-3 h-3 text-emerald-600" />
          <span className="truncate max-w-[90px]">{displayLocation}</span>
          <span className="text-slate-400">·</span>
          <span className="text-emerald-700 font-bold tabular-nums">{formattedDist}</span>
        </div>
      </div>

      {/* Row 2: Auto-translated Title */}
      <div>
        <h3 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-2 leading-snug">
          {displayTitle}
        </h3>
      </div>

      {/* Row 3: Time remaining + Trust/Rating + Price */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs gap-2">
        <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-mono tabular-nums min-w-0 truncate">
          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
          <span>{displayTime}</span>
          <span className="text-slate-300">·</span>
          <span className="text-emerald-700 font-semibold">
            {lang === 'zh' ? `信任 ${resolvedTrustScore}` : `Trust ${resolvedTrustScore}`}
          </span>
          {creatorRating && creatorRating.count > 0 && creatorRating.avgRating !== null && (
            <>
              <span className="text-slate-300">·</span>
              <span className="text-amber-600 font-semibold">
                ★{creatorRating.avgRating.toFixed(1)}
              </span>
            </>
          )}
        </div>

        <div className="text-right">
          {post.rewardAmount === 0 ? (
            <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg text-xs">
              {t.free}
            </span>
          ) : (
            <span className="font-mono font-extrabold text-slate-900 text-sm tabular-nums">
              NT$ {post.rewardAmount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
