import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  SHIMMER_CAPSULE_BUTTON,
  SPRING_PHYSICS,
} from '../utils/glass';
import {
  PostItem,
  OrderItem,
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
  resolveLandmarkCoordinates,
} from '../utils/lbs';
import {
  formatPaymentMethodLabel,
  formatRemainingMinutes,
  getLiveRemainingMinutes,
  isPostExpired,
  localizeTimeString,
} from '../utils/formatters';
import { getCategoryLabel, getCategoryMeta } from '../utils/categories';
import {
  useAutoTranslateText,
  useAutoTranslateLocation,
  useAutoTranslateArray,
} from '../hooks/useAutoTranslate';
import { I18N } from '../data/i18n';
import {
  X,
  MapPin,
  Clock,
  ShieldAlert,
  MessageSquare,
  CreditCard,
  Users,
  Loader2,
  Flag,
  Pencil,
  Trash2,
  Siren,
  Lock,
  UserCheck,
  GraduationCap,
  RotateCcw,
  Bookmark,
  Globe,
} from 'lucide-react';

interface TaskDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: PostItem;
  currentUser: UserProfile;
  creatorProfile?: PublicProfileItem;
  creatorRating?: RatingStats;
  nowMs?: number;
  isPausedByReview?: boolean;
  isCreatorBlocked?: boolean;
  isBookmarked?: boolean;
  onToggleBookmark?: (postId: string) => void;
  existingOrder?: OrderItem | null;
  onApplyAcceptPost: (
    postId: string
  ) => Promise<{ success: boolean; message: string; order?: OrderItem }>;
  onOpenOrderChat: (order: OrderItem) => void;
  onViewCreatorProfile?: (post: PostItem) => void;
  onReportPost: (post: PostItem) => void;
  onEditPost: (post: PostItem) => void;
  onDeletePost: (post: PostItem) => void;
  onRepublishPost?: (postId: string) => void;
  lang: Language;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  isOpen,
  onClose,
  post,
  currentUser,
  creatorProfile,
  creatorRating,
  nowMs = Date.now(),
  isPausedByReview = false,
  isCreatorBlocked = false,
  isBookmarked = false,
  onToggleBookmark,
  existingOrder,
  onApplyAcceptPost,
  onOpenOrderChat,
  onViewCreatorProfile,
  onReportPost,
  onEditPost,
  onDeletePost,
  onRepublishPost,
  lang,
}) => {
  const [isApplying, setIsApplying] = useState<boolean>(false);

  const displayTitle = useAutoTranslateText(post.title, lang, post.titleEn);
  const displayDesc = useAutoTranslateText(post.description, lang, post.descriptionEn);
  const displayPaymentNote = useAutoTranslateText(post.paymentNote, lang);
  const displayLocation = useAutoTranslateLocation(
    post.locationName,
    lang,
    post.locationNameEn
  );
  const displayTags = useAutoTranslateArray(post.tags, lang);

  if (!isOpen) return null;
  const t = I18N[lang];

  const targetCoordinates = resolveLandmarkCoordinates(post.locationName, post.locationCoordinates);
  const distanceMeters = calculateHaversineDistanceMeters(
    currentUser.currentCoordinates,
    targetCoordinates
  );
  const formattedDist = formatDistance(distanceMeters);

  const isMyPost = post.creatorId === currentUser.id;
  const isEmergency = post.category === 'emergency';
  const isOnlineTask = post.category === 'online_survey' || Boolean(post.isOnline);
  const isLeftovers = post.category === 'leftovers';
  const isGroupBuy = post.category === 'group_buy';
  const effSex: SexRestriction =
    post.sexRestriction ??
    (post.isFemaleDormOnly || isFemaleDormLocationName(post.locationName)
      ? 'female'
      : isMaleDormLocationName(post.locationName)
        ? 'male'
        : 'none');
  const isSexRestricted = effSex === 'female' || effSex === 'male';
  const isBlockedBySex =
    (effSex === 'female' && currentUser.biologicalSex !== 'female') ||
    (effSex === 'male' && currentUser.biologicalSex !== 'male');
  const isLowTrustLocked = currentUser.trustScore < 60;

  const showQuotaPanel =
    (isLeftovers || isGroupBuy) &&
    post.totalQuota !== undefined &&
    post.remainingQuota !== undefined;
  const isSoldOut = showQuotaPanel && (post.remainingQuota ?? 0) <= 0;
  const isExpired = isPostExpired(post, nowMs, isPausedByReview);
  const liveMins = getLiveRemainingMinutes(post, nowMs);
  const displayTime = isPausedByReview
    ? lang === 'zh'
      ? '暫停開放'
      : 'Paused'
    : liveMins !== undefined
      ? formatRemainingMinutes(liveMins, lang)
      : post.timeRemainingText || post.expiresAt;
  const isCreatorAnonMasked = post.isCreatorAnonymous === true && !isSexRestricted;
  const resolvedCreatorName = isCreatorAnonMasked
    ? lang === 'zh'
      ? '政大匿名同學'
      : 'Anonymous NCCU Peer'
    : creatorProfile?.nickname || post.creatorName;
  const resolvedTrustScore = creatorProfile?.trustScore ?? post.creatorTrustScore;
  const categoryMeta = getCategoryMeta(post.category);

  const paymentLabel = formatPaymentMethodLabel(post.paymentMethod, lang);
  const directionLabel =
    post.rewardAmount === 0 || post.paymentDirection === 'free'
      ? lang === 'zh'
        ? '0 元免費互助'
        : 'Free Mutual Aid'
      : post.paymentDirection === 'creator_pays' || post.payerRole === 'creator'
        ? lang === 'zh'
          ? '應付款方：發布者'
          : 'Payer: Creator'
        : lang === 'zh'
          ? '應付款方：接單者'
          : 'Payer: Accepter';

  const handleClaim = async () => {
    setIsApplying(true);
    try {
      const res = await onApplyAcceptPost(post.id);
      if (res.success) {
        onClose();
        if (res.order) {
          onOpenOrderChat(res.order);
        }
      }
    } finally {
      setIsApplying(false);
    }
  };

  const categoryBadgeLabel = getCategoryLabel(post.category, lang);

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-[28px] max-w-lg w-full overflow-hidden text-xs flex flex-col max-h-[90vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div
          className={`px-4 sm:px-5 pb-4 sm:pb-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-5 border-b flex items-center justify-between shrink-0 backdrop-blur-xl ${
            isEmergency
              ? 'bg-rose-50/90 dark:bg-rose-950/85 border-rose-200/80 dark:border-rose-800/70 text-rose-950 dark:text-rose-50'
              : 'bg-white/82 dark:bg-[#141519]/92 border-white/65 dark:border-white/12 text-slate-900 dark:text-neutral-50'
          }`}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`font-mono text-[10px] px-2 py-0.5 rounded-lg font-bold flex items-center gap-1.5 ${categoryMeta.badgeClass}`}
            >
              {isEmergency ? (
                <Siren className="w-3 h-3 shrink-0" />
              ) : (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: categoryMeta.macaronDotColor }}
                  aria-hidden="true"
                />
              )}
              <span>{categoryBadgeLabel}</span>
            </span>
            {isSexRestricted && (
              <span className="text-[10px] bg-white/75 dark:bg-white/10 text-slate-700 dark:text-neutral-100 border border-white/85 dark:border-white/15 px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" />
                <span>
                  {isFemaleDormLocationName(post.locationName) ||
                  isMaleDormLocationName(post.locationName) ||
                  post.locationName.includes('宿舍') ||
                  post.locationName.includes('廁所')
                    ? effSex === 'female'
                      ? lang === 'zh'
                        ? '限定宿舍／廁所（生理女）'
                        : 'Dorm / Restroom (Bio Female)'
                      : lang === 'zh'
                        ? '限定宿舍／廁所（生理男）'
                        : 'Dorm / Restroom (Bio Male)'
                    : effSex === 'female'
                      ? lang === 'zh'
                        ? '限定同生理性別（生理女）'
                        : 'Same-Sex Only (Bio Female)'
                      : lang === 'zh'
                        ? '限定同生理性別（生理男）'
                        : 'Same-Sex Only (Bio Male)'}
                </span>
              </span>
            )}
            {post.isCreatorAnonymous === true && !isSexRestricted && (
              <span className="text-[10px] bg-white/75 dark:bg-white/10 text-slate-700 dark:text-neutral-200 border border-white/85 dark:border-white/15 px-2 py-0.5 rounded font-semibold">
                {lang === 'zh' ? '匿名防護中' : 'Anonymous'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {!isMyPost && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReportPost(post);
                }}
                className="px-2.5 py-1 bg-rose-50/90 hover:bg-rose-100 dark:bg-rose-900/60 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-200 border border-rose-200/80 dark:border-rose-500/40 rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Flag className="w-3 h-3 text-rose-600 dark:text-rose-300" />
                <span>{t.reportDispute}</span>
              </button>
            )}
            {onToggleBookmark && (
              <button
                type="button"
                onClick={() => onToggleBookmark(post.id)}
                aria-label={
                  isBookmarked
                    ? lang === 'zh'
                      ? '取消收藏'
                      : 'Remove bookmark'
                    : lang === 'zh'
                      ? '加入收藏'
                      : 'Bookmark task'
                }
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 active:scale-125 transition-transform duration-150 cursor-pointer text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              >
                <Bookmark
                  className={`w-4 h-4 transition-colors ${
                    isBookmarked ? 'fill-[#18191D] text-[#18191D] dark:fill-white dark:text-white' : 'text-slate-500 dark:text-slate-300'
                  }`}
                />
              </button>
            )}
            <button
              onClick={onClose}
              aria-label={lang === 'zh' ? '關閉' : 'Close'}
              className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-white dark:hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {/* Creator Header Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 dark:text-slate-50 text-sm">
                {isSexRestricted
                  ? post.creatorRealName
                    ? `${resolvedCreatorName}（${post.creatorRealName}）`
                    : resolvedCreatorName
                  : resolvedCreatorName}
              </span>
              {!isCreatorAnonMasked && creatorProfile?.majorGrade && (
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/60 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 font-medium border border-white/75 dark:border-white/12">
                  {creatorProfile.majorGrade}
                </span>
              )}
              <span className="text-slate-700 dark:text-neutral-200 font-mono font-semibold">
                {lang === 'zh' ? `信任 ${resolvedTrustScore}` : `Trust ${resolvedTrustScore}`}
              </span>
              {creatorRating && creatorRating.count > 0 && creatorRating.avgRating !== null && (
                <span className="text-amber-600 dark:text-amber-400 font-mono font-semibold">
                  ★ {creatorRating.avgRating.toFixed(1)} ({creatorRating.count})
                </span>
              )}
              <span className="text-slate-400 dark:text-neutral-500">·</span>
              <span className="text-slate-500 dark:text-neutral-400">
                {localizeTimeString(post.createdAt, lang)}
              </span>
            </div>

            <span className="font-mono text-xs text-slate-900 dark:text-neutral-100 bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 px-2.5 py-1 rounded-lg font-bold shrink-0 tabular-nums">
              {post.rewardAmount === 0 ? t.free : `NT$ ${post.rewardAmount}`}
            </span>
          </div>

          {isEmergency && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-2 text-rose-900 dark:text-rose-200 text-xs font-semibold">
              <Siren className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                {lang === 'zh'
                  ? '校園緊急求助：若您在附近且能提供協助，請點擊下方按鈕立刻聯絡！'
                  : 'Urgent Campus SOS: Tap below to help immediately if you are nearby!'}
              </span>
            </div>
          )}

          {isSexRestricted && (
            <div className="p-3 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl flex items-center gap-2 text-slate-800 dark:text-neutral-200 text-xs font-semibold">
              <Lock className="w-4 h-4 text-slate-600 dark:text-neutral-400 shrink-0" />
              <span>{effSex === 'female' ? t.femaleLockNotice : t.maleLockNotice}</span>
            </div>
          )}

          {/* Auto-translated Title */}
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 leading-snug">
              {displayTitle}
            </h2>
          </div>

          {/* Tutor / Study Threshold Badge (#16) */}
          {post.tutorThreshold && post.tutorThreshold.trim().length > 0 && (
            <div className="p-3 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 rounded-xl flex items-start gap-2 text-xs text-slate-900 dark:text-neutral-100">
              <GraduationCap className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">
                  {lang === 'zh' ? '家教／伴讀門檻條件' : 'Tutoring Threshold'}
                </div>
                <div className="font-mono text-[11px]">{post.tutorThreshold}</div>
              </div>
            </div>
          )}

          {/* Quota Panel */}
          {showQuotaPanel && (
            <div className="p-3 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl flex items-center justify-between text-xs text-amber-950 dark:text-amber-200">
              <div className="flex items-center gap-2 font-bold">
                <Users className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>
                  {isSoldOut
                    ? lang === 'zh'
                      ? '名額已額滿'
                      : 'All spots claimed'
                    : lang === 'zh'
                      ? `剩餘 ${post.remainingQuota} 個開放名額`
                      : `${post.remainingQuota} spots left`}
                </span>
              </div>
              <span className="text-[11px] font-mono text-amber-800 dark:text-amber-300">
                {lang === 'zh' ? `總名額 ${post.totalQuota}` : `${post.totalQuota} total`}
              </span>
            </div>
          )}

          {/* Auto-translated Description */}
          <div className="bg-white/55 dark:bg-white/[0.06] backdrop-blur-md border border-white/75 dark:border-white/15 rounded-xl p-4 text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
            {displayDesc}
          </div>

          {post.imageUrl && (
            <div className="rounded-2xl overflow-hidden border border-white/75 dark:border-white/15 bg-black/5">
              <img
                src={post.imageUrl}
                alt={displayTitle}
                className="w-full max-h-60 object-cover"
              />
            </div>
          )}

          {/* 2 Split Side-by-Side Stat Cards: Distance & Countdown (#39) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 bg-white/55 dark:bg-white/[0.06] backdrop-blur-md border border-white/75 dark:border-white/15 rounded-xl flex items-center gap-2.5 text-slate-900 dark:text-neutral-100">
              {isOnlineTask ? (
                <Globe className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
              ) : (
                <MapPin className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-bold text-xs truncate">
                  {isOnlineTask ? (lang === 'zh' ? '線上進行' : 'Online') : displayLocation}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400 font-mono tabular-nums">
                  {isOnlineTask
                    ? lang === 'zh'
                      ? '免實體面交'
                      : 'No meetup'
                    : lang === 'zh'
                      ? `距離 ${formattedDist}`
                      : `${formattedDist} away`}
                </div>
              </div>
            </div>

            <div className="p-3 bg-white/55 dark:bg-white/[0.06] backdrop-blur-md border border-white/75 dark:border-white/15 rounded-xl flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
              <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  {lang === 'zh' ? '截止倒數' : 'Time Remaining'}
                </div>
                <div className="font-mono font-bold text-xs tabular-nums truncate">
                  {displayTime}
                </div>
              </div>
            </div>
          </div>

          {/* Payment Info */}
          <div className="p-3 bg-white/55 dark:bg-white/[0.06] backdrop-blur-md border border-white/75 dark:border-white/15 rounded-xl space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
                <CreditCard className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>
                  {lang === 'zh' ? '付款方式：' : 'Payment: '}
                  {paymentLabel}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-slate-800 dark:text-neutral-100 bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 px-2 py-0.5 rounded-md">
                {directionLabel}
              </span>
            </div>
            {displayPaymentNote && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 pl-5">
                {lang === 'zh' ? '收款備註：' : 'Payment note: '}
                {displayPaymentNote}
              </p>
            )}
          </div>

          {post.femaleOnlyRecommended && !isSexRestricted && (
            <div className="p-2.5 bg-white/55 dark:bg-white/[0.06] backdrop-blur-md border border-white/75 dark:border-white/15 rounded-xl flex items-center gap-2 text-slate-800 dark:text-slate-200 text-xs">
              <ShieldAlert className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
              <span>
                {lang === 'zh'
                  ? '提醒標籤：發布者勾選「建議女性接單」。'
                  : 'Reminder Tag: Female participant recommended.'}
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 pt-1">
            {displayTags.map((tg, i) => (
              <span
                key={i}
                className="text-[11px] font-mono text-slate-500 dark:text-neutral-300 bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/12 px-2 py-0.5 rounded-md"
              >
                {tg}
              </span>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/50 dark:border-white/10 flex items-center justify-between gap-2 shrink-0 bg-white/45 dark:bg-white/[0.04] backdrop-blur-xl">
          {!isMyPost && onViewCreatorProfile ? (
            <button
              type="button"
              onClick={() => onViewCreatorProfile(post)}
              className="min-h-[40px] px-3 py-2 rounded-full border border-white/80 dark:border-white/15 bg-white/60 dark:bg-white/[0.08] hover:bg-white/85 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 backdrop-blur-md"
            >
              <UserCheck className="w-3.5 h-3.5 text-slate-600 dark:text-neutral-300" />
              <span>{lang === 'zh' ? '查看發佈者檔案' : 'Creator Profile'}</span>
            </button>
          ) : (
            <div className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
              {post.rewardAmount === 0
                ? lang === 'zh'
                  ? '免費校園互助'
                  : 'Free Mutual Aid'
                : `${paymentLabel} · ${directionLabel}`}
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {isMyPost ? (
              <>
                {isExpired && onRepublishPost && (
                    <button
                      type="button"
                      onClick={() => {
                        onRepublishPost(post.id);
                        onClose();
                      }}
                      className="px-3 py-2 bg-white/80 dark:bg-white/14 hover:bg-white dark:hover:bg-white/22 text-slate-900 dark:text-neutral-50 border border-white/85 dark:border-white/20 font-bold rounded-full text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{lang === 'zh' ? '重新上架' : 'Republish'}</span>
                    </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditPost(post);
                  }}
                  className={`px-3.5 py-2 font-bold rounded-full text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap ${HIGH_CONTRAST_BUTTON}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{lang === 'zh' ? '編輯任務' : 'Edit Task'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDeletePost(post);
                  }}
                  className="px-3 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold rounded-full text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'zh' ? '刪除任務' : 'Delete'}</span>
                </button>
              </>
            ) : existingOrder ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOrderChat(existingOrder);
                }}
                className={`px-4 py-2.5 font-bold rounded-full transition-colors cursor-pointer text-xs flex items-center gap-1.5 whitespace-nowrap ${HIGH_CONTRAST_BUTTON}`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{lang === 'zh' ? '進入聊天室' : 'Open Chat'}</span>
              </button>
            ) : isCreatorBlocked ? (
              <span className="px-3 py-2 bg-rose-50/80 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 border border-rose-200/80 dark:border-rose-700/50 font-bold rounded-xl text-[11px] whitespace-nowrap">
                {lang === 'zh' ? '已封鎖或遭對方封鎖' : 'Blocked'}
              </span>
            ) : isBlockedBySex ? (
              <span className="px-3 py-2 bg-white/60 dark:bg-white/[0.08] text-slate-800 dark:text-neutral-200 border border-white/75 dark:border-white/12 font-bold rounded-xl text-[11px] whitespace-nowrap">
                {effSex === 'female'
                  ? lang === 'zh'
                    ? '限定生理女接單'
                    : 'Bio Female Only'
                  : lang === 'zh'
                    ? '限定生理男接單'
                    : 'Bio Male Only'}
              </span>
            ) : isLowTrustLocked && post.status === 'open' && !isSoldOut && !isExpired ? (
              <span className="px-3 py-2 bg-rose-50/80 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 border border-rose-200/80 dark:border-rose-700/50 font-bold rounded-xl text-[11px] whitespace-nowrap">
                {lang === 'zh' ? '信任指數低於 60，暫停接單' : 'Trust < 60: Claiming Locked'}
              </span>
            ) : post.status === 'open' && !isSoldOut && !isExpired ? (
              <button
                type="button"
                disabled={isApplying}
                onClick={handleClaim}
                className={`px-5 py-2.5 disabled:opacity-50 text-xs flex items-center gap-1.5 whitespace-nowrap ${
                  isEmergency
                    ? 'bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-full shadow-xs'
                    : SHIMMER_CAPSULE_BUTTON
                }`}
              >
                {isApplying && (
                  <Loader2
                    className={`w-3.5 h-3.5 animate-spin ${
                      isEmergency ? 'text-white' : 'text-slate-900 dark:text-neutral-900'
                    }`}
                  />
                )}
                <span>
                  {isEmergency
                    ? lang === 'zh'
                      ? '前往協助'
                      : 'Help Now'
                    : lang === 'zh'
                      ? '申請接單'
                      : 'Apply to Claim'}
                </span>
              </button>
            ) : isExpired ? (
              <span className="px-3 py-2 bg-white/60 dark:bg-white/[0.08] text-slate-600 dark:text-neutral-300 font-bold rounded-xl text-[11px] whitespace-nowrap">
                {lang === 'zh' ? '任務已過期' : 'Task Expired'}
              </span>
            ) : null}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
