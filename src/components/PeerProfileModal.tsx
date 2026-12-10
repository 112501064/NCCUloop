import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  CHARCOAL_MODAL_HEADER,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  MISTY_ICE_BLUE_GLOW,
  SPRING_PHYSICS,
} from '../utils/glass';
import { collection, query, where, limit, doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import {
  OrderItem,
  UserProfile,
  PublicProfileItem,
  ReviewItem,
  Language,
  SexRestriction,
} from '../types';
import { DEMO_USERS } from '../data/mockData';
import { localizeReviewTag } from '../utils/formatters';
import { isFemaleDormLocationName, isMaleDormLocationName } from '../utils/lbs';
import {
  useAutoTranslateText,
  useAutoTranslateArray,
} from '../hooks/useAutoTranslate';
import {
  X,
  ShieldCheck,
  UserCheck,
  Star,
  Loader2,
  CheckCircle2,
  XCircle,
  Lock,
  MessageSquare,
  GraduationCap,
  Ban,
} from 'lucide-react';

interface PeerProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: OrderItem;
  currentUser: UserProfile;
  useFirestoreRealtime: boolean;
  localReviews?: ReviewItem[];
  isPeerBlocked?: boolean;
  onApproveOrder?: (order: OrderItem) => Promise<void> | void;
  onDeclineOrder?: (order: OrderItem) => Promise<void> | void;
  onRequestMutualReveal?: (order: OrderItem) => Promise<void> | void;
  onBlockUser?: (uid: string, nickname: string) => Promise<void> | void;
  onUnblockUser?: (uid: string) => Promise<void> | void;
  onOpenChat?: (order: OrderItem) => void;
  lang: Language;
}

const ReviewRow: React.FC<{ rev: ReviewItem; lang: Language }> = ({ rev, lang }) => {
  const translatedTaskTitle = useAutoTranslateText(rev.taskTitle, lang);
  const translatedComment = useAutoTranslateText(rev.comment, lang);
  const translatedTags = useAutoTranslateArray(
    rev.tags.map((tg) => localizeReviewTag(tg, lang)),
    lang
  );

  return (
    <div className="p-3 rounded-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-slate-900 dark:text-neutral-50 truncate">{rev.reviewerName}</span>
          {translatedTaskTitle && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
              · {translatedTaskTitle}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {Array.from({ length: rev.rating }).map((_, idx) => (
            <Star key={idx} className="w-3 h-3 fill-amber-400 text-amber-500" />
          ))}
        </div>
      </div>

      {translatedTags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {translatedTags.map((tg, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 bg-white/60 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 border border-white/60 dark:border-white/15 rounded-full text-[10px] font-medium"
            >
              {tg}
            </span>
          ))}
        </div>
      )}

      {translatedComment && (
        <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">{translatedComment}</p>
      )}

      {rev.photoUrl && (
        <div className="pt-1">
          <img
            src={rev.photoUrl}
            alt="Review photo"
            className="w-full max-h-44 object-cover rounded-xl border border-white/60 dark:border-white/15"
          />
        </div>
      )}
    </div>
  );
};

export const PeerProfileModal: React.FC<PeerProfileModalProps> = ({
  isOpen,
  onClose,
  order,
  currentUser,
  useFirestoreRealtime,
  localReviews = [],
  isPeerBlocked = false,
  onApproveOrder,
  onDeclineOrder,
  onRequestMutualReveal,
  onBlockUser,
  onUnblockUser,
  onOpenChat,
  lang,
}) => {
  const [peerProfile, setPeerProfile] = useState<PublicProfileItem | null>(null);
  const [peerReviews, setPeerReviews] = useState<ReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [isDeclining, setIsDeclining] = useState<boolean>(false);
  const [isRevealing, setIsRevealing] = useState<boolean>(false);
  const [isBlocking, setIsBlocking] = useState<boolean>(false);
  void onBlockUser;

  const isCreator = currentUser.id === order.creatorUid;
  const peerUid = isCreator ? order.accepterUid : order.creatorUid;
  const effSex: SexRestriction =
    order.sexRestriction ??
    (order.isFemaleDormOnly || isFemaleDormLocationName(order.taskLocation)
      ? 'female'
      : isMaleDormLocationName(order.taskLocation)
        ? 'male'
        : 'none');
  const isDormRestricted = effSex === 'female' || effSex === 'male';
  const isNonAnonymousTask = !order.creatorAnonymous;
  const isUnderReview = order.status === 'under_review' || order.status === 'reported';
  const isTerminatedViolation = order.status === 'terminated_violation';
  const isReportedTarget = Boolean(
    (isUnderReview || isTerminatedViolation) &&
      (order.reportedTargetUid
        ? order.reportedTargetUid === currentUser.id
        : Boolean(order.reportedByUid && order.reportedByUid !== currentUser.id))
  );
  const isBlockedByReview = isReportedTarget;
  const bothRevealed = Boolean(
    !isBlockedByReview &&
      (isDormRestricted ||
        isNonAnonymousTask ||
        (order.revealCreator === true && order.revealAccepter === true))
  );
  const iRevealed = bothRevealed
    ? true
    : isCreator
      ? order.revealCreator === true
      : order.revealAccepter === true;

  const localReviewsRef = useRef(localReviews);
  localReviewsRef.current = localReviews;
  const fallbackPeerNameRef = useRef<string>(
    isCreator ? order.accepterName : order.creatorName
  );
  fallbackPeerNameRef.current = isCreator ? order.accepterName : order.creatorName;

  useEffect(() => {
    if (!isOpen || !bothRevealed || !peerUid || isBlockedByReview) {
      setPeerProfile(null);
      setPeerReviews([]);
      return;
    }

    if (!useFirestoreRealtime || !auth.currentUser) {
      const demoPeer = DEMO_USERS.find((u) => u.id === peerUid);
      const fallbackProf: PublicProfileItem = demoPeer
        ? {
            uid: demoPeer.id,
            nickname: demoPeer.nickname,
            biologicalSex: demoPeer.biologicalSex,
            department: demoPeer.department,
            year: demoPeer.year,
            majorGrade: demoPeer.majorGrade,
            doubleMajors: demoPeer.doubleMajors,
            minors: demoPeer.minors,
            programs: demoPeer.programs,
            dormLocation: demoPeer.dormLocation,
            zone: demoPeer.zone,
            bio: demoPeer.bio,
            canTutorSubjects: demoPeer.canTutorSubjects,
            trustScore: demoPeer.trustScore,
            helpCount: demoPeer.helpCount,
          }
        : {
            uid: peerUid,
            nickname: fallbackPeerNameRef.current,
            department: '政大學生',
            year: '在校生',
            trustScore: 90,
            helpCount: 0,
          };
      setPeerProfile(fallbackProf);
      setPeerReviews(
        localReviewsRef.current
          .filter((r) => r.revieweeUid === peerUid)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))
      );
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    let profileLoaded = false;
    let reviewsLoaded = false;
    const markReady = () => {
      if (profileLoaded && reviewsLoaded) {
        setIsLoading(false);
      }
    };

    const unsubProfile = onSnapshot(
      doc(db, 'public_profiles', peerUid),
      (profSnap) => {
        if (profSnap.exists()) {
          const d = profSnap.data();
          setPeerProfile({
            uid: String(d.uid || peerUid),
            nickname: String(d.nickname || fallbackPeerNameRef.current),
            avatar: d.avatar ? String(d.avatar) : undefined,
            biologicalSex:
              d.biologicalSex === 'female' || d.biologicalSex === 'male'
                ? d.biologicalSex
                : undefined,
            department: String(d.department || '政大學生'),
            year: String(d.year || '在校生'),
            majorGrade: d.majorGrade ? String(d.majorGrade) : undefined,
            doubleMajors: Array.isArray(d.doubleMajors)
              ? d.doubleMajors.map(String)
              : undefined,
            minors: Array.isArray(d.minors) ? d.minors.map(String) : undefined,
            programs: Array.isArray(d.programs) ? d.programs.map(String) : undefined,
            dormLocation: d.dormLocation ? String(d.dormLocation) : undefined,
            bio: d.bio ? String(d.bio) : undefined,
            canTutorSubjects: Array.isArray(d.canTutorSubjects)
              ? d.canTutorSubjects.map(String)
              : [],
            trustScore: typeof d.trustScore === 'number' ? d.trustScore : 90,
            helpCount: typeof d.helpCount === 'number' ? d.helpCount : 0,
          });
        } else {
          setPeerProfile({
            uid: peerUid,
            nickname: fallbackPeerNameRef.current,
            department: '政大驗證同學',
            year: '在校生',
            trustScore: 90,
            helpCount: 0,
          });
        }
        profileLoaded = true;
        markReady();
      },
      () => {
        setPeerProfile({
          uid: peerUid,
          nickname: fallbackPeerNameRef.current,
          department: '政大驗證同學',
          year: '在校生',
          trustScore: 90,
          helpCount: 0,
        });
        profileLoaded = true;
        markReady();
      }
    );

    const revQuery = query(
      collection(db, 'reviews'),
      where('revieweeUid', '==', peerUid),
      limit(50)
    );
    const unsubReviews = onSnapshot(
      revQuery,
      (revSnap) => {
        const revs: ReviewItem[] = revSnap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const ts = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
            return {
              id: docSnap.id,
              orderId: String(d.orderId || ''),
              taskId: String(d.taskId || ''),
              taskTitle: d.taskTitle ? String(d.taskTitle) : undefined,
              taskCategory: d.taskCategory || 'marketplace',
              reviewerUid: String(d.reviewerUid || ''),
              reviewerName: String(d.reviewerName || '政大同學'),
              revieweeUid: String(d.revieweeUid || ''),
              rating: typeof d.rating === 'number' ? d.rating : 5,
              tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
              comment: d.comment ? String(d.comment) : '',
              photoUrl: d.photoUrl ? String(d.photoUrl) : undefined,
              scoreDelta: typeof d.scoreDelta === 'number' ? d.scoreDelta : 0,
              createdAtMs: ts ? ts.getTime() : Date.now(),
            };
          })
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setPeerReviews(revs);
        reviewsLoaded = true;
        markReady();
      },
      () => {
        reviewsLoaded = true;
        markReady();
      }
    );

    return () => {
      unsubProfile();
      unsubReviews();
    };
  }, [
    isOpen,
    bothRevealed,
    peerUid,
    useFirestoreRealtime,
    isCreator,
    isBlockedByReview,
  ]);

  const displayTaskTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const displayDept = useAutoTranslateText(peerProfile?.department || '政大學生', lang);
  const displayYear = useAutoTranslateText(peerProfile?.year || '', lang);
  const displayBio = useAutoTranslateText(peerProfile?.bio, lang);
  const displaySkills = useAutoTranslateArray(peerProfile?.canTutorSubjects || [], lang);

  if (!isOpen) return null;

  const isPendingApproval =
    order.status === 'pending_approval' || order.status === 'pending_confirm';
  const peerNickname = isCreator ? order.accepterName : order.creatorName;
  const peerRealName = isCreator ? order.accepterRealName : order.creatorRealName;

  const avgStarRating =
    peerReviews.length > 0
      ? (
          peerReviews.reduce((acc, rev) => acc + (rev.rating || 0), 0) /
          peerReviews.length
        ).toFixed(1)
      : null;

  const peerDisplayName = isBlockedByReview
    ? lang === 'zh'
      ? '政大匿名同學'
      : 'Anonymous NCCU Peer'
    : bothRevealed
      ? peerRealName
        ? `${peerNickname}（${peerRealName}）`
        : peerNickname
      : lang === 'zh'
        ? '政大匿名同學'
        : 'Anonymous NCCU Peer';

  const handleApproveClick = async () => {
    if (!onApproveOrder || isApproving) return;
    setIsApproving(true);
    try {
      await onApproveOrder(order);
    } finally {
      setIsApproving(false);
    }
  };

  const handleDeclineClick = async () => {
    if (!onDeclineOrder || isDeclining) return;
    setIsDeclining(true);
    try {
      await onDeclineOrder(order);
    } finally {
      setIsDeclining(false);
    }
  };

  const handleRevealClick = async () => {
    if (!onRequestMutualReveal || isRevealing) return;
    setIsRevealing(true);
    try {
      await onRequestMutualReveal(order);
    } finally {
      setIsRevealing(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-[28px] max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[88vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-slate-500 dark:text-neutral-400 font-bold uppercase tracking-wider">
              {isPendingApproval && isCreator
                ? lang === 'zh'
                  ? '接單申請審核'
                  : 'APPLICANT REVIEW'
                : lang === 'zh'
                  ? '對方公開檔案與評價'
                  : 'PEER PROFILE & REVIEWS'}
            </div>
            <h3 className="text-sm font-bold truncate mt-0.5 text-slate-900 dark:text-neutral-50">{peerDisplayName}</h3>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">{displayTaskTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 flex items-center justify-center text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {isBlockedByReview ? (
            <div className="p-5 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 rounded-2xl text-center space-y-2.5">
              <Lock className="w-7 h-7 text-slate-600 dark:text-neutral-300 mx-auto" />
              <h4 className="font-bold text-slate-900 dark:text-neutral-100 text-xs">
                {isUnderReview
                  ? lang === 'zh'
                    ? '系統連線調整中，對話暫時凍結'
                    : 'System Adjusting — Temporarily Frozen'
                  : lang === 'zh'
                    ? '匿名保護中，無法檢視對方資料'
                    : 'Anonymous Protection Active'}
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-neutral-300 leading-relaxed">
                {isUnderReview
                  ? lang === 'zh'
                    ? '對話暫時凍結中，目前無法傳送新訊息或檢視檔案內容，請稍候。'
                    : 'Messaging and profile details are temporarily unavailable while the connection adjusts.'
                  : lang === 'zh'
                    ? '為保障匿名隱私安全，對方的姓名、頭像、系級、雙主修、輔系及歷史評價已全面隱藏。'
                    : 'For privacy protection, name, avatar, academic department, and review history are hidden.'}
              </p>
            </div>
          ) : !bothRevealed ? (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-2xl space-y-3">
              <div className="flex items-start gap-2.5">
                <Lock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-amber-950 dark:text-amber-200 text-xs">
                    {lang === 'zh'
                      ? '匿名保護中：尚未解除匿名'
                      : 'Anonymous Protection Active'}
                  </h4>
                  <p className="text-[11px] text-amber-900 dark:text-amber-300 leading-relaxed">
                    {iRevealed
                      ? lang === 'zh'
                        ? '您已同意解除匿名，等待對方於申請／聊天室同意後，即可同步查看對方本名、系級、信任指數與歷史評價。'
                        : 'You agreed to reveal your profile. Waiting for the peer to consent before details unlock.'
                      : lang === 'zh'
                        ? '此任務採用匿名發布。雙方皆同意解除匿名後，即可查看彼此真實姓名、系級與歷史互助評價紀錄。'
                        : 'This task is posted anonymously. Mutual consent unlocks real names, department, and past reviews.'}
                  </p>
                </div>
              </div>

              {!iRevealed && onRequestMutualReveal && (
                <button
                  type="button"
                  disabled={isRevealing}
                  onClick={() => void handleRevealClick()}
                  className={`w-full py-2.5 rounded-full font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                >
                  {isRevealing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UserCheck className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {lang === 'zh'
                      ? '發起 / 同意雙向解除匿名請求'
                      : 'Request / Consent to Mutual Reveal'}
                  </span>
                </button>
              )}
            </div>
          ) : isLoading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-neutral-400">
              <Loader2 className="w-6 h-6 animate-spin text-slate-700 dark:text-neutral-200" />
              <span>{lang === 'zh' ? '載入對方檔案與歷史評價中...' : 'Loading peer profile...'}</span>
            </div>
          ) : (
            <>
              {/* Profile Summary Card */}
              <div className="p-4 bg-white/50 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {peerProfile?.avatar ? (
                      <img
                        src={peerProfile.avatar}
                        alt={peerNickname}
                        className="w-11 h-11 rounded-full object-cover border border-white/75 dark:border-white/20 shrink-0"
                      />
                    ) : (
                      <div className={`w-11 h-11 rounded-full font-bold text-base flex items-center justify-center shrink-0 ${MISTY_ICE_BLUE_GLOW}`}>
                        {peerNickname.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900 dark:text-slate-50 text-sm truncate">
                        {peerDisplayName}
                      </h4>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {peerProfile?.majorGrade
                          ? peerProfile.majorGrade
                          : `${displayDept}${displayYear ? ` · ${displayYear}` : ''}`}
                      </p>
                      {(peerProfile?.doubleMajors?.length ||
                        peerProfile?.minors?.length ||
                        peerProfile?.programs?.length) ? (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {(peerProfile.doubleMajors || []).map((dm, idx) => (
                            <span
                              key={`dm-${idx}`}
                              className="px-1.5 py-0.5 rounded bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 text-[10px] text-slate-700 dark:text-neutral-200 font-medium"
                            >
                              {lang === 'zh' ? `雙主修：${dm}` : `2nd: ${dm}`}
                            </span>
                          ))}
                          {(peerProfile.minors || []).map((mn, idx) => (
                            <span
                              key={`mn-${idx}`}
                              className="px-1.5 py-0.5 rounded bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 text-[10px] text-slate-700 dark:text-neutral-200 font-medium"
                            >
                              {lang === 'zh' ? `輔系：${mn}` : `Minor: ${mn}`}
                            </span>
                          ))}
                          {(peerProfile.programs || []).map((pg, idx) => (
                            <span
                              key={`pg-${idx}`}
                              className="px-1.5 py-0.5 rounded bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 text-[10px] text-slate-700 dark:text-neutral-200 font-medium"
                            >
                              {pg}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <span className="px-2 py-0.5 rounded-md bg-white/60 dark:bg-white/[0.08] text-slate-800 dark:text-neutral-200 border border-white/60 dark:border-white/15 text-[10px] font-bold flex items-center gap-1 shrink-0">
                    <ShieldCheck className="w-3 h-3" />
                    <span>{lang === 'zh' ? '政大實名' : 'Verified'}</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white/65 dark:bg-white/[0.07] border border-white/60 dark:border-white/15 rounded-xl p-2.5">
                    <span className="text-[10px] text-slate-400 dark:text-neutral-400 block">
                      {lang === 'zh' ? '信任指數' : 'Trust Score'}
                    </span>
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-neutral-50 tabular-nums">
                      {peerProfile?.trustScore ?? 90}
                    </span>
                  </div>
                  <div className="bg-white/65 dark:bg-white/[0.07] border border-white/60 dark:border-white/15 rounded-xl p-2.5">
                    <span className="text-[10px] text-slate-400 dark:text-neutral-400 block">
                      {lang === 'zh' ? '平均星等' : 'Avg Rating'}
                    </span>
                    <span className="text-sm font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                      {avgStarRating ? `★ ${avgStarRating}` : '—'}
                    </span>
                  </div>
                  <div className="bg-white/65 dark:bg-white/[0.07] border border-white/60 dark:border-white/15 rounded-xl p-2.5">
                    <span className="text-[10px] text-slate-400 dark:text-neutral-400 block">
                      {lang === 'zh' ? '互助次數' : 'Help Count'}
                    </span>
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-neutral-50 tabular-nums">
                      {peerProfile?.helpCount ?? 0} {lang === 'zh' ? '次' : 'helps'}
                    </span>
                  </div>
                </div>

                {displayBio && (
                  <p className="text-[11px] text-slate-700 dark:text-neutral-200 bg-white/65 dark:bg-white/[0.07] border border-white/60 dark:border-white/15 rounded-xl px-3 py-2 leading-relaxed">
                    {displayBio}
                  </p>
                )}

                {displaySkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200 shrink-0" />
                    {displaySkills.map((sk, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-800 dark:text-neutral-200 text-[10px] font-medium"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Historical Reviews */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-neutral-50 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                    <span>{lang === 'zh' ? '歷史互助評價' : 'Historical Reviews'}</span>
                  </h4>
                  <span className="text-[11px] font-mono text-slate-600 dark:text-neutral-300 font-semibold">
                    {avgStarRating ? `★ ${avgStarRating} · ` : ''}
                    {peerReviews.length} {lang === 'zh' ? '則' : 'reviews'}
                  </span>
                </div>

                {peerReviews.length === 0 ? (
                  <div className="p-4 bg-white/50 dark:bg-white/[0.05] border border-white/75 dark:border-white/12 rounded-xl text-center text-slate-400 dark:text-neutral-500 text-[11px]">
                    {lang === 'zh'
                      ? '尚無過往互助評價紀錄（初始信任指數為 90 分）。'
                      : 'No prior reviews yet (baseline trust score: 90).'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {peerReviews.map((rev) => (
                      <ReviewRow key={rev.id} rev={rev} lang={lang} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white/35 dark:bg-white/[0.04] backdrop-blur-xl border-t border-white/60 dark:border-white/10 shrink-0 space-y-2">
          {!isBlockedByReview && isPendingApproval && isCreator && onApproveOrder && onDeclineOrder ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isDeclining || isApproving}
                  onClick={() => void handleDeclineClick()}
                  className="py-2.5 bg-white/65 dark:bg-white/[0.07] hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60 rounded-full font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isDeclining ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'zh' ? '婉拒申請' : 'Decline'}</span>
                </button>

                <button
                  type="button"
                  disabled={isApproving || isDeclining}
                  onClick={() => void handleApproveClick()}
                  className={`py-2.5 rounded-full font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                >
                  {isApproving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'zh' ? '確認由他接單' : 'Confirm Applicant'}</span>
                </button>
              </div>

              {onOpenChat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChat(order);
                  }}
                  className="w-full py-1.5 text-[11px] text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-100 font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>
                    {lang === 'zh' ? '先進入聊天室詢問細節' : 'Message in chat before deciding'}
                  </span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className={`w-full py-2.5 rounded-full font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
            >
              {lang === 'zh' ? '關閉並返回聊天室' : 'Close & Return to Chat'}
            </button>
          )}

          {peerUid && peerUid !== currentUser.id && isPeerBlocked && onUnblockUser && (
            <div className="pt-1">
              <button
                type="button"
                disabled={isBlocking}
                onClick={async () => {
                  setIsBlocking(true);
                  try {
                    await onUnblockUser(peerUid);
                  } finally {
                    setIsBlocking(false);
                  }
                }}
                className="w-full py-1.5 text-[11px] font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Ban className="w-3 h-3" />
                <span>{lang === 'zh' ? '已封鎖此用戶（點擊解除封鎖）' : 'Blocked (Tap to Unblock)'}</span>
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
