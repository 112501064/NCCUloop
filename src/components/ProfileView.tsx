import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  CHARCOAL_MODAL_HEADER,
  FOLDER_TAB_ACTIVE,
  FOLDER_TAB_INACTIVE,
  FOLDER_TAB_RAIL,
  GLASS_MODAL_BACKDROP,
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  LIQUID_GLASS_CARD,
  SPRING_PHYSICS,
} from '../utils/glass';
import { moderateProfileContent } from '../utils/aiModeration';
import {
  UserProfile,
  Language,
  PostItem,
  OrderItem,
  CampusZone,
  ReviewItem,
  ReportItem,
  FeedbackItem,
  BiologicalSex,
  ThemePreference,
  UserBlockItem,
  ModerationPenaltyItem,
} from '../types';
import {
  formatRemainingMinutes,
  localizeReviewTag,
  isPostExpired,
  getLiveRemainingMinutes,
} from '../utils/formatters';
import {
  useAutoTranslateText,
  useAutoTranslateLocation,
  useAutoTranslateArray,
} from '../hooks/useAutoTranslate';
import { CleanTaskCard } from './CleanTaskCard';
import { DevicePermissionsCard } from './DevicePermissionsCard';
import { LiquidTrustScore } from './LiquidTrustScore';
import { Coordinates } from '../utils/lbs';
import {
  ShieldCheck,
  GraduationCap,
  Bell,
  CheckCircle2,
  CreditCard,
  LogOut,
  Clock,
  Plus,
  ClipboardList,
  Pencil,
  X,
  Check,
  Upload,
  Star,
  Lock,
  Smartphone,
  Send,
  Headphones,
  Sun,
  Moon,
  Monitor,
  ChevronLeft,
  ChevronRight,
  Settings,
  Languages,
  Award,
  Calendar,
  MapPin,
  Sparkles,
  Wallet,
  Ban,
  Camera,
  Loader2,
  FileEdit,
  Rocket,
  ZoomIn,
  AlertTriangle,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ProfileViewProps {
  currentUser: UserProfile;
  myPosts: PostItem[];
  orders?: OrderItem[];
  receivedReviews: ReviewItem[];
  reportsAgainstMe?: ReportItem[];
  myFeedbacks?: FeedbackItem[];
  moderationPenalties?: ModerationPenaltyItem[];
  onSubmitReviewAppeal?: (params: {
    review: ReviewItem;
    explanation: string;
    evidenceUrl?: string;
  }) => Promise<boolean> | boolean;
  onSubmitPenaltyAppeal?: (params: {
    penaltyEventId?: string;
    reportId?: string;
    points: number;
    title: string;
    explanation: string;
    evidenceUrl?: string;
  }) => Promise<boolean> | boolean;
  isAdmin?: boolean;
  pendingReportsCount?: number;
  unreadNotificationsCount?: number;
  underReviewTaskIds?: Set<string>;
  myFeedbacksCount?: number;
  themePreference?: ThemePreference;
  onChangeThemePreference?: (pref: ThemePreference) => void;
  onToggleLang?: () => void;
  onOpenFeedbackSupport?: () => void;
  onOpenNotifications?: () => void;
  onOpenAdminReview?: () => void;
  onOpenCalendar?: () => void;
  onResetOnboardingExperience?: () => void;
  onOpenOrder?: (order: OrderItem) => void;
  onGoToLobby?: () => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onRequestSexChange?: (requestedSex: BiologicalSex, reason: string) => Promise<void> | void;
  onOpenPwaGuide?: () => void;
  onAddTutorSkill: (skill: string) => void;
  onRemoveTutorSkill: (skill: string) => void;
  onAddFollowedTag: (tag: string) => void;
  onRemoveFollowedTag: (tag: string) => void;
  onAddReward?: (postId: string, delta: number) => void;
  onExtendTime?: (postId: string, minutes: number) => void;
  onRepublishPost?: (postId: string) => void;
  onPublishDraft?: (post: PostItem) => Promise<void> | void;
  onSelectPost: (post: PostItem) => void;
  onEditPost?: (post: PostItem) => void;
  onDeletePost?: (post: PostItem) => void;
  onAdjustRemainingQuota?: (postId: string, nextRemaining: number) => Promise<void> | void;
  onUpdateLocation?: (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent?: boolean
  ) => void;
  onToggleAutoCalendarSync?: (enabled: boolean) => void;
  onShowToast?: (msg: string) => void;
  onModerationFlagged?: (reason: string, contextLabel: string) => void;
  onOpenTranscriptVerify: () => void;
  allPosts?: PostItem[];
  onToggleBookmark?: (postId: string) => void;
  blockedUsersList?: UserBlockItem[];
  onUnblockUser?: (uid: string) => Promise<void> | void;
  onLogout: () => void;
  nowMs?: number;
  lang: Language;
}

type ProfileSubView = 'main' | 'my_tasks' | 'edit_profile' | 'settings';
type EditProfileTab = 'basic' | 'payment' | 'tags';
type MyTasksTopTab = 'posted' | 'accepted' | 'completed' | 'bookmarked';
type PostedSubTab = 'lobby' | 'closed' | 'expired' | 'draft';
type AcceptedSubTab = 'pending' | 'in_progress';
type CompletedSubTab = 'claimed' | 'posted';

const PROGRAM_SUGGESTIONS = ['金融科技學程', '創意實驗室', '人工智慧微學程', '大數據分析學程'];

const PAYMENT_GATEWAY_PRESETS: { id: string; zh: string; en: string }[] = [
  { id: 'cash_meetup', zh: '現金面交', en: 'Cash Meetup' },
  { id: 'line_pay', zh: 'LINE Pay', en: 'LINE Pay' },
  { id: 'pre_transfer', zh: '銀行轉帳', en: 'Bank Transfer' },
  { id: 'jko_pay', zh: '街口支付', en: 'JKOPAY' },
  { id: 'taiwan_pay', zh: '台灣 Pay', en: 'Taiwan Pay' },
];

function formatGatewayDisplay(gate: string, lang: Language): string {
  const preset = PAYMENT_GATEWAY_PRESETS.find((p) => p.id === gate);
  if (preset) return lang === 'zh' ? preset.zh : preset.en;
  return gate;
}

function formatTimestampDateTime(ms?: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

async function compressAppealEvidenceImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_ERROR'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('LOAD_ERROR'));
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_ERROR'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let quality = 0.78;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > 235000 && quality > 0.35) {
          quality -= 0.1;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const ReceivedReviewCard: React.FC<{
  rev: ReviewItem;
  appealFeedback?: FeedbackItem;
  onOpenAppeal?: (rev: ReviewItem) => void;
  onPreviewPhoto?: (url: string) => void;
  lang: Language;
}> = ({ rev, appealFeedback, onOpenAppeal, onPreviewPhoto, lang }) => {
  const displayTaskTitle = useAutoTranslateText(rev.taskTitle, lang);
  const displayComment = useAutoTranslateText(rev.comment, lang);
  const displayTags = useAutoTranslateArray(
    rev.tags.map((tg) => localizeReviewTag(tg, lang)),
    lang
  );

  return (
    <div className="p-3.5 rounded-xl bg-white/45 dark:bg-white/[0.05] border border-white/70 dark:border-white/10 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
            {rev.reviewerName}
          </span>
          {displayTaskTitle && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
              · {displayTaskTitle}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {Array.from({ length: rev.rating }).map((_, idx) => (
            <Star key={idx} className="w-3 h-3 fill-amber-400 text-amber-500" />
          ))}
        </div>
      </div>

      {displayTags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {displayTags.map((tg, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 bg-white/60 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 border border-white/60 dark:border-white/15 rounded-full text-[10px] font-medium"
            >
              {tg}
            </span>
          ))}
        </div>
      )}

      {displayComment && (
        <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
          {displayComment}
        </p>
      )}

      {rev.photoUrl && (
        <button
          type="button"
          onClick={() => onPreviewPhoto?.(rev.photoUrl!)}
          className="block rounded-xl overflow-hidden border border-white/80 dark:border-white/15 cursor-zoom-in"
        >
          <img
            src={rev.photoUrl}
            alt={lang === 'zh' ? '互助評價照片' : 'Review photo'}
            className="max-h-36 w-auto object-cover"
          />
        </button>
      )}

      {rev.rating <= 3 && (
        <div className="pt-1 flex items-center justify-between gap-2 border-t border-black/5 dark:border-white/10">
          <span className="text-[10px] font-mono text-rose-600 dark:text-rose-400">
            {appealFeedback?.appealRestored
              ? lang === 'zh'
                ? '扣分已撤銷 (+1)'
                : 'Deduction waived (+1)'
              : lang === 'zh'
                ? `低星評價扣分 (${rev.scoreDelta < 0 ? rev.scoreDelta : -1} 分)`
                : `Low-rating deduction (${rev.scoreDelta < 0 ? rev.scoreDelta : -1} pt)`}
          </span>
          {appealFeedback ? (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                appealFeedback.appealRestored
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : appealFeedback.status === 'resolved'
                    ? 'bg-slate-500/15 text-slate-600 dark:text-neutral-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {appealFeedback.appealRestored
                ? lang === 'zh'
                  ? '上訴核准已撤銷'
                  : 'Appeal Approved'
                : appealFeedback.status === 'resolved'
                  ? lang === 'zh'
                    ? '上訴已結案'
                    : 'Appeal Closed'
                  : lang === 'zh'
                    ? '評價上訴審核中'
                    : 'Appeal Pending'}
            </span>
          ) : (
            onOpenAppeal && (
              <button
                type="button"
                onClick={() => onOpenAppeal(rev)}
                className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/[0.1] border border-slate-300/80 dark:border-white/20 text-[10px] font-bold text-slate-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/20 cursor-pointer"
              >
                {lang === 'zh' ? '對此評價提出上訴' : 'Appeal Review'}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
};

// Clean 5-Element Card for Order items (matches CleanTaskCard #12 & #33)
const CleanOrderCard: React.FC<{
  order: OrderItem;
  currentUserId?: string;
  nowMs: number;
  onSelect?: (order: OrderItem) => void;
  lang: Language;
}> = ({ order, currentUserId, nowMs, onSelect, lang }) => {
  const displayTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const localizedLoc = useAutoTranslateLocation(
    order.taskLocation,
    lang,
    order.taskLocationEn
  );
  const isCreator = currentUserId ? order.creatorUid === currentUserId : false;
  const stage1BothConfirmed = Boolean(order.creatorPaidConfirmed && order.accepterPaidConfirmed);
  const myStage1Confirmed = isCreator ? order.creatorPaidConfirmed : order.accepterPaidConfirmed;
  const peerStage1Confirmed = isCreator ? order.accepterPaidConfirmed : order.creatorPaidConfirmed;

  const isEmergency = order.taskCategory === 'emergency';
  const liveMins = getLiveRemainingMinutes({ expireAtMs: order.taskExpireAt }, nowMs);
  const timeText =
    order.status === 'completed'
      ? lang === 'zh'
        ? '已結案'
        : 'Completed'
      : order.status === 'cancelled'
        ? lang === 'zh'
          ? '已取消'
          : 'Cancelled'
        : order.status === 'terminated_violation'
          ? lang === 'zh'
            ? '已終止'
            : 'Terminated'
          : order.status === 'under_review' || order.status === 'reported'
            ? lang === 'zh'
              ? '暫時凍結'
              : 'Frozen'
            : order.status === 'pending_approval' || order.status === 'pending_confirm'
              ? lang === 'zh'
                ? '待確認'
                : 'Pending'
              : liveMins !== undefined
                ? formatRemainingMinutes(liveMins, lang)
                : lang === 'zh'
                  ? '進行中'
                  : 'Active';

  return (
    <button
      type="button"
      onClick={() => onSelect?.(order)}
      className={`relative overflow-hidden w-full text-left rounded-2xl p-4 sm:p-5 transition-all cursor-pointer active:scale-[0.99] ${
        isEmergency
          ? 'bg-rose-50/55 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60 hover:border-rose-300 dark:hover:border-rose-700 backdrop-blur-xl shadow-2xs'
          : LIQUID_GLASS_CARD
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 leading-snug line-clamp-2 min-w-0 flex-1">
          {displayTitle}
        </h3>
        <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
          {order.taskPrice === 0 ? (lang === 'zh' ? '免費' : 'Free') : `NT$ ${order.taskPrice}`}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
          <span className="truncate">{localizedLoc}</span>
        </div>

        <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums shrink-0 text-slate-500 dark:text-slate-400">
          <Clock className="w-3 h-3" />
          <span>{timeText}</span>
        </span>
      </div>

      {order.status === 'in_progress' && (
        <div className="mt-2.5 pt-2 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
          <span
            className={`font-semibold ${
              stage1BothConfirmed
                ? 'text-emerald-700 dark:text-emerald-300'
                : myStage1Confirmed
                  ? 'text-slate-600 dark:text-neutral-300'
                  : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {stage1BothConfirmed
              ? lang === 'zh'
                ? '雙方已完成第一階段確認 · 可點擊「完成訂單」'
                : 'Stage 1 complete — ready to finish order'
              : myStage1Confirmed
                ? lang === 'zh'
                  ? '已確認（等待對方確認中）'
                  : 'Confirmed (awaiting peer)'
                : peerStage1Confirmed
                  ? lang === 'zh'
                    ? '對方已確認 · 請進聊天室完成第一階段確認'
                    : 'Peer confirmed — open chat to confirm'
                  : lang === 'zh'
                    ? '進行中 · 請於聊天室先完成第一階段確認'
                    : 'Stage 1 fulfillment pending in chat'}
          </span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-neutral-400 shrink-0">
            {lang === 'zh' ? '進入聊天室 →' : 'Open Chat →'}
          </span>
        </div>
      )}
    </button>
  );
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  myPosts,
  orders = [],
  receivedReviews,
  reportsAgainstMe = [],
  myFeedbacks = [],
  moderationPenalties = [],
  onSubmitReviewAppeal,
  onSubmitPenaltyAppeal,
  unreadNotificationsCount = 0,
  underReviewTaskIds,
  themePreference = 'system',
  onChangeThemePreference,
  onToggleLang,
  onOpenFeedbackSupport,
  onOpenNotifications,
  onOpenCalendar,
  onResetOnboardingExperience,
  onOpenOrder,
  onGoToLobby,
  onUpdateProfile,
  onRequestSexChange,
  onOpenPwaGuide,
  onAddTutorSkill,
  onRemoveTutorSkill,
  onAddFollowedTag,
  onRemoveFollowedTag,
  onRepublishPost,
  onPublishDraft,
  onSelectPost,
  onEditPost,
  onUpdateLocation,
  onToggleAutoCalendarSync,
  onShowToast,
  onModerationFlagged,
  onOpenTranscriptVerify,
  allPosts = [],
  onToggleBookmark,
  blockedUsersList = [],
  onUnblockUser,
  onLogout,
  nowMs = Date.now(),
  lang,
}) => {
  const { isInstalled } = usePWAInstall();

  const [activeSubView, setActiveSubView] = useState<ProfileSubView>('main');
  const [editProfileTab, setEditProfileTab] = useState<EditProfileTab>('basic');
  const [myTasksTopTab, setMyTasksTopTab] = useState<MyTasksTopTab>('posted');
  const [postedSubTab, setPostedSubTab] = useState<PostedSubTab>('lobby');
  const [acceptedSubTab, setAcceptedSubTab] = useState<AcceptedSubTab>('pending');
  const [completedSubTab, setCompletedSubTab] = useState<CompletedSubTab>('claimed');
  const [showTrustScoreModal, setShowTrustScoreModal] = useState<boolean>(false);
  const [showReviewsModal, setShowReviewsModal] = useState<boolean>(false);
  const [previewReviewPhotoUrl, setPreviewReviewPhotoUrl] = useState<string | null>(null);
  const [publishingDraftId, setPublishingDraftId] = useState<string | null>(null);
  const [appealTarget, setAppealTarget] = useState<
    | {
        mode: 'review';
        review: ReviewItem;
      }
    | {
        mode: 'penalty';
        penaltyEventId?: string;
        reportId?: string;
        points: number;
        title: string;
      }
    | null
  >(null);
  const [appealExplanation, setAppealExplanation] = useState<string>('');
  const [appealEvidenceUrl, setAppealEvidenceUrl] = useState<string>('');
  const [isProcessingAppealPhoto, setIsProcessingAppealPhoto] = useState<boolean>(false);
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState<boolean>(false);
  const appealFileInputRef = useRef<HTMLInputElement | null>(null);

  const openReviewAppealModal = (review: ReviewItem) => {
    setAppealTarget({ mode: 'review', review });
    setAppealExplanation('');
    setAppealEvidenceUrl('');
  };

  const openPenaltyAppealModal = (params: {
    penaltyEventId?: string;
    reportId?: string;
    points: number;
    title: string;
  }) => {
    setAppealTarget({ mode: 'penalty', ...params });
    setAppealExplanation('');
    setAppealEvidenceUrl('');
  };

  const handleAppealEvidenceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isProcessingAppealPhoto) return;
    if (!file.type.startsWith('image/')) {
      onShowToast?.(lang === 'zh' ? '請選擇圖片檔案' : 'Please select an image file');
      return;
    }
    setIsProcessingAppealPhoto(true);
    try {
      const compressed = await compressAppealEvidenceImage(file);
      if (compressed.length > 240000) {
        onShowToast?.(
          lang === 'zh' ? '圖片容量過大，請選擇較小的截圖' : 'Image too large, pick a smaller screenshot'
        );
        return;
      }
      setAppealEvidenceUrl(compressed);
    } catch {
      onShowToast?.(lang === 'zh' ? '圖片處理失敗，請再試一次' : 'Failed to process image');
    } finally {
      setIsProcessingAppealPhoto(false);
    }
  };

  const handleSubmitAppealForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealTarget || isSubmittingAppeal || isProcessingAppealPhoto) return;
    const cleanExp = appealExplanation.trim();
    if (!cleanExp) {
      onShowToast?.(lang === 'zh' ? '請簡述您的上訴理由' : 'Please provide an explanation');
      return;
    }
    setIsSubmittingAppeal(true);
    try {
      let ok = false;
      if (appealTarget.mode === 'review' && onSubmitReviewAppeal) {
        ok = Boolean(
          await onSubmitReviewAppeal({
            review: appealTarget.review,
            explanation: cleanExp,
            evidenceUrl: appealEvidenceUrl || undefined,
          })
        );
      } else if (appealTarget.mode === 'penalty' && onSubmitPenaltyAppeal) {
        ok = Boolean(
          await onSubmitPenaltyAppeal({
            penaltyEventId: appealTarget.penaltyEventId,
            reportId: appealTarget.reportId,
            points: appealTarget.points,
            title: appealTarget.title,
            explanation: cleanExp,
            evidenceUrl: appealEvidenceUrl || undefined,
          })
        );
      }
      if (ok) {
        setAppealTarget(null);
        setAppealExplanation('');
        setAppealEvidenceUrl('');
      }
    } finally {
      setIsSubmittingAppeal(false);
    }
  };

  const bookmarkedTasksList = useMemo(() => {
    const ids = new Set(currentUser.bookmarkedTaskIds || []);
    if (ids.size === 0) return [];
    const pool = allPosts && allPosts.length > 0 ? allPosts : myPosts;
    return pool.filter((p) => ids.has(p.id));
  }, [currentUser.bookmarkedTaskIds, allPosts, myPosts]);

  // Edit Profile form states
  const [editAvatarUrl, setEditAvatarUrl] = useState<string>(currentUser.avatar || '');
  const [cropSourceImg, setCropSourceImg] = useState<HTMLImageElement | null>(null);
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const cropDragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  const [editNickname, setEditNickname] = useState<string>(currentUser.nickname || currentUser.name);
  const [editMajorGrade, setEditMajorGrade] = useState<string>(
    currentUser.majorGrade ||
      `${currentUser.department || ''}${currentUser.year ? ` ${currentUser.year}` : ''}`.trim()
  );
  const [editDoubleMajors, setEditDoubleMajors] = useState<string[]>(currentUser.doubleMajors || []);
  const [editDoubleMajorInput, setEditDoubleMajorInput] = useState<string>('');
  const [editMinors, setEditMinors] = useState<string[]>(currentUser.minors || []);
  const [editMinorInput, setEditMinorInput] = useState<string>('');
  const [editPrograms, setEditPrograms] = useState<string[]>(currentUser.programs || []);
  const [editProgramInput, setEditProgramInput] = useState<string>('');
  const [activeAcademicField, setActiveAcademicField] = useState<
    'doubleMajor' | 'minor' | 'program' | null
  >(null);
  const [editDepartment, setEditDepartment] = useState<string>(currentUser.department);
  const [editYear, setEditYear] = useState<string>(currentUser.year);
  const [editDormLocation, setEditDormLocation] = useState<string>(currentUser.dormLocation);
  const [editZone, setEditZone] = useState<CampusZone>(currentUser.zone);
  const [editBio, setEditBio] = useState<string>(currentUser.bio || '');
  const [editPaymentGateways, setEditPaymentGateways] = useState<string[]>(
    currentUser.boundPaymentGateways?.length ? currentUser.boundPaymentGateways : ['cash_meetup']
  );
  const [customPaymentInput, setCustomPaymentInput] = useState<string>('');

  // Sex change admin request modal state
  const [showSexChangeModal, setShowSexChangeModal] = useState<boolean>(false);
  const [sexChangeReason, setSexChangeReason] = useState<string>('');
  const [isSubmittingSexChange, setIsSubmittingSexChange] = useState<boolean>(false);

  const [newSkillText, setNewSkillText] = useState<string>('');
  const [newTagText, setNewTagText] = useState<string>('');

  const displayDepartment = useAutoTranslateText(
    currentUser.majorGrade || currentUser.department,
    lang
  );
  const displayYear = useAutoTranslateText(currentUser.majorGrade ? '' : currentUser.year, lang);
  const displayTutorSkills = useAutoTranslateArray(currentUser.canTutorSubjects, lang);
  const displayFollowedTags = useAutoTranslateArray(currentUser.subscribedTags, lang);

  // #27: Calculate total accumulated mutual-aid income
  const totalEarnedIncome = useMemo(() => {
    return orders.reduce((sum, o) => {
      if (o.status !== 'completed' || !o.taskPrice || o.taskPrice <= 0) return sum;
      const isPayee =
        (o.paymentDirection === 'creator_pays' && o.accepterUid === currentUser.id) ||
        (o.paymentDirection === 'accepter_pays' && o.creatorUid === currentUser.id);
      return isPayee ? sum + o.taskPrice : sum;
    }, 0);
  }, [orders, currentUser.id]);

  const handleToggleCalendarSync = (enabled: boolean) => {
    if (onToggleAutoCalendarSync) {
      onToggleAutoCalendarSync(enabled);
    } else {
      onUpdateProfile({ autoCalendarSync: enabled });
    }
  };

  // Draw 1:1 cropper canvas whenever source image, zoom, or offset updates
  useEffect(() => {
    const canvas = cropCanvasRef.current;
    if (!canvas || !cropSourceImg) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);
    const iw = cropSourceImg.naturalWidth || cropSourceImg.width || 1;
    const ih = cropSourceImg.naturalHeight || cropSourceImg.height || 1;
    const baseScale = Math.max(size / iw, size / ih);
    const drawW = iw * baseScale * cropZoom;
    const drawH = ih * baseScale * cropZoom;
    const dx = (size - drawW) / 2 + cropOffset.x;
    const dy = (size - drawH) / 2 + cropOffset.y;
    ctx.drawImage(cropSourceImg, dx, dy, drawW, drawH);

    // Subtle darkened corner mask outside circular crop
    ctx.save();
    ctx.fillStyle = 'rgba(18, 19, 22, 0.48)';
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }, [cropSourceImg, cropZoom, cropOffset]);

  const handleOpenAvatarCropper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast?.(lang === 'zh' ? '請選擇圖片檔案' : 'Please select an image file');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setCropSourceImg(img);
        setCropZoom(1);
        setCropOffset({ x: 0, y: 0 });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmAvatarCrop = () => {
    if (!cropSourceImg) return;
    const outSize = 320;
    const offscreen = document.createElement('canvas');
    offscreen.width = outSize;
    offscreen.height = outSize;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;
    const previewSize = 220;
    const ratio = outSize / previewSize;
    const iw = cropSourceImg.naturalWidth || cropSourceImg.width || 1;
    const ih = cropSourceImg.naturalHeight || cropSourceImg.height || 1;
    const baseScale = Math.max(outSize / iw, outSize / ih);
    const drawW = iw * baseScale * cropZoom;
    const drawH = ih * baseScale * cropZoom;
    const dx = (outSize - drawW) / 2 + cropOffset.x * ratio;
    const dy = (outSize - drawH) / 2 + cropOffset.y * ratio;
    ctx.drawImage(cropSourceImg, dx, dy, drawW, drawH);
    let dataUrl = offscreen.toDataURL('image/jpeg', 0.82);
    if (dataUrl.length > 200000) {
      dataUrl = offscreen.toDataURL('image/jpeg', 0.6);
    }
    setEditAvatarUrl(dataUrl);
    setCropSourceImg(null);
  };

  const handleOpenEditSubView = () => {
    setEditAvatarUrl(currentUser.avatar || '');
    setEditNickname(currentUser.nickname || currentUser.name);
    setEditMajorGrade(
      currentUser.majorGrade ||
        `${currentUser.department || ''}${currentUser.year ? ` ${currentUser.year}` : ''}`.trim()
    );
    setEditDoubleMajors(currentUser.doubleMajors || []);
    setEditDoubleMajorInput('');
    setEditMinors(currentUser.minors || []);
    setEditMinorInput('');
    setEditPrograms(currentUser.programs || []);
    setEditProgramInput('');
    setActiveAcademicField(null);
    setEditDepartment(currentUser.department);
    setEditYear(currentUser.year);
    setEditDormLocation(currentUser.dormLocation);
    setEditZone(currentUser.zone);
    setEditBio(currentUser.bio || '');
    setEditPaymentGateways(
      currentUser.boundPaymentGateways?.length ? currentUser.boundPaymentGateways : ['cash_meetup']
    );
    setCustomPaymentInput('');
    setEditProfileTab('basic');
    setActiveSubView('edit_profile');
  };

  const avgStarRating =
    receivedReviews.length > 0
      ? (
          receivedReviews.reduce((acc, rev) => acc + (rev.rating || 0), 0) /
          receivedReviews.length
        ).toFixed(1)
      : null;

  const handleAddTagToList = (
    raw: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    setInput: React.Dispatch<React.SetStateAction<string>>,
    maxCount: number
  ) => {
    const clean = raw.trim().slice(0, 48);
    if (!clean || list.includes(clean) || list.length >= maxCount) return;
    setList([...list, clean]);
    setInput('');
  };

  const togglePresetPaymentGateway = (id: string) => {
    if (editPaymentGateways.includes(id)) {
      if (editPaymentGateways.length <= 1) return;
      setEditPaymentGateways(editPaymentGateways.filter((g) => g !== id));
    } else if (editPaymentGateways.length < 10) {
      setEditPaymentGateways([...editPaymentGateways, id]);
    }
  };

  const handleAddCustomPaymentGateway = () => {
    const clean = customPaymentInput.trim().slice(0, 32);
    if (!clean || editPaymentGateways.includes(clean) || editPaymentGateways.length >= 10) return;
    setEditPaymentGateways([...editPaymentGateways, clean]);
    setCustomPaymentInput('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingProfile) return;
    const cleanNick = editNickname.trim() || currentUser.name;
    const cleanMajorGrade = editMajorGrade.trim() || editDepartment.trim() || '未填寫系級';
    const cleanBio = editBio.trim();
    const avatarChanged = Boolean(editAvatarUrl && editAvatarUrl !== currentUser.avatar);

    setIsSavingProfile(true);
    try {
      const modResult = await moderateProfileContent({
        nickname: cleanNick,
        bio: cleanBio,
        avatarDataUrl: avatarChanged ? editAvatarUrl : undefined,
      });
      if (modResult.flagged) {
        onModerationFlagged?.(
          lang === 'zh'
            ? modResult.reasonZh || '暱稱、自介或頭像疑似違反平台安全規範，系統已攔截並扣分。'
            : modResult.reasonEn || 'Nickname, bio, or avatar flagged by AI safety moderation.',
          lang === 'zh' ? '個人檔案與頭像審核' : 'Profile & Avatar Moderation'
        );
        return;
      }

      const finalDoubles =
        editDoubleMajorInput.trim() && !editDoubleMajors.includes(editDoubleMajorInput.trim())
          ? [...editDoubleMajors, editDoubleMajorInput.trim()]
          : editDoubleMajors;
      const finalMinors =
        editMinorInput.trim() && !editMinors.includes(editMinorInput.trim())
          ? [...editMinors, editMinorInput.trim()]
          : editMinors;
      const finalPrograms =
        editProgramInput.trim() && !editPrograms.includes(editProgramInput.trim())
          ? [...editPrograms, editProgramInput.trim()]
          : editPrograms;

      const finalPaymentGateways =
        customPaymentInput.trim() && !editPaymentGateways.includes(customPaymentInput.trim())
          ? [...editPaymentGateways, customPaymentInput.trim().slice(0, 32)]
          : editPaymentGateways;

      onUpdateProfile({
        ...(editAvatarUrl ? { avatar: editAvatarUrl } : {}),
        nickname: cleanNick,
        name: cleanNick,
        majorGrade: cleanMajorGrade,
        department: cleanMajorGrade,
        year: editYear.trim(),
        doubleMajors: finalDoubles,
        minors: finalMinors,
        programs: finalPrograms,
        dormLocation: editDormLocation.trim() || '山下校區',
        zone: editZone,
        bio: cleanBio,
        boundPaymentGateways:
          finalPaymentGateways.length > 0 ? finalPaymentGateways : ['cash_meetup'],
      });
      setActiveSubView('main');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSubmitSexChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRequestSexChange || !sexChangeReason.trim()) return;
    const targetSex: BiologicalSex = currentUser.biologicalSex === 'female' ? 'male' : 'female';
    setIsSubmittingSexChange(true);
    try {
      await onRequestSexChange(targetSex, sexChangeReason.trim());
      setSexChangeReason('');
      setShowSexChangeModal(false);
    } finally {
      setIsSubmittingSexChange(false);
    }
  };

  const handleSubmitSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newSkillText.trim();
    if (!cleaned) return;
    onAddTutorSkill(cleaned);
    setNewSkillText('');
  };

  const handleSubmitTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagText.trim();
    if (!cleaned) return;
    onAddFollowedTag(cleaned);
    setNewTagText('');
  };

  // Partition posts & orders for #31 / #32 3-tier My Tasks + Drafts
  const isPostClosedStatus = (p: PostItem) =>
    p.status === 'completed' || p.status === 'cancelled' || p.status === 'closed';

  const postedDraftPosts = myPosts.filter((p) => p.status === 'draft');

  const postedLobbyPosts = myPosts.filter((p) => {
    if (p.status === 'draft') return false;
    const paused = Boolean(underReviewTaskIds?.has(p.id));
    return !isPostClosedStatus(p) && !isPostExpired(p, nowMs, paused) && p.status !== 'refunded';
  });

  const postedClosedPosts = myPosts.filter((p) => p.status !== 'draft' && isPostClosedStatus(p));

  const postedExpiredPosts = myPosts.filter((p) => {
    if (p.status === 'draft') return false;
    const paused = Boolean(underReviewTaskIds?.has(p.id));
    return !isPostClosedStatus(p) && (isPostExpired(p, nowMs, paused) || p.status === 'refunded');
  });

  const acceptedPendingOrders = orders.filter(
    (o) =>
      o.accepterUid === currentUser.id &&
      (o.status === 'pending_approval' || o.status === 'pending_confirm')
  );

  const isCompletedOrTerminalOrder = (o: OrderItem) => {
    if (
      o.status === 'completed' ||
      o.status === 'cancelled' ||
      o.status === 'terminated_violation'
    ) {
      return true;
    }
    if (
      (o.status === 'reported' ||
        o.status === 'under_review' ||
        o.status === 'disputed') &&
      (o.preReportStatus === 'completed' ||
        Boolean(o.completedAtMs) ||
        (o.creatorDoneConfirmed && o.accepterDoneConfirmed))
    ) {
      return true;
    }
    return false;
  };

  const acceptedInProgressOrders = orders.filter(
    (o) =>
      o.accepterUid === currentUser.id &&
      (o.status === 'in_progress' ||
        o.status === 'under_review' ||
        o.status === 'reported') &&
      !isCompletedOrTerminalOrder(o)
  );

  const completedClaimedOrders = orders
    .filter(
      (o) => o.accepterUid === currentUser.id && isCompletedOrTerminalOrder(o)
    )
    .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));

  const completedPostedOrders = orders
    .filter(
      (o) => o.creatorUid === currentUser.id && isCompletedOrTerminalOrder(o)
    )
    .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));

  const academicSummaryList: string[] = [
    ...(currentUser.doubleMajors?.map((d) =>
      lang === 'zh' ? `雙主修 ${d}` : `2nd: ${d}`
    ) || []),
    ...(currentUser.minors?.map((m) => (lang === 'zh' ? `輔系 ${m}` : `Minor: ${m}`)) || []),
    ...(currentUser.programs || []),
  ];

  // Icon-only Sub-View Back Header (#13)
  const renderSubViewHeader = (title: string) => (
    <div className="flex items-center gap-2 pb-1 pt-[max(env(safe-area-inset-top),4px)]">
      <button
        type="button"
        onClick={() => setActiveSubView('main')}
        aria-label={lang === 'zh' ? '返回' : 'Back'}
        className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">{title}</h2>
    </div>
  );

  // SUB-VIEW 1: MY TASKS MANAGEMENT (#31, #32, #33)
  if (activeSubView === 'my_tasks') {
    const displayedPosted =
      postedSubTab === 'lobby'
        ? postedLobbyPosts
        : postedSubTab === 'closed'
          ? postedClosedPosts
          : postedSubTab === 'draft'
            ? postedDraftPosts
            : postedExpiredPosts;

    const displayedAccepted =
      acceptedSubTab === 'pending' ? acceptedPendingOrders : acceptedInProgressOrders;

    const displayedCompleted =
      completedSubTab === 'claimed' ? completedClaimedOrders : completedPostedOrders;

    return (
      <div className="space-y-3.5 pb-24 text-xs">
        {renderSubViewHeader(lang === 'zh' ? '我的任務管理' : 'My Tasks')}

        {/* Layered Skeuomorphic Folder Drawer Tabs */}
        <div className={FOLDER_TAB_RAIL}>
          {(
            [
              { id: 'posted' as const, label: lang === 'zh' ? '我發佈的' : 'Posted' },
              { id: 'accepted' as const, label: lang === 'zh' ? '我接單的' : 'Claimed' },
              { id: 'completed' as const, label: lang === 'zh' ? '已完成' : 'Completed' },
              { id: 'bookmarked' as const, label: lang === 'zh' ? '已收藏' : 'Saved' },
            ] as const
          ).map((tab) => {
            const isActive = myTasksTopTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMyTasksTopTab(tab.id)}
                className={`px-3 sm:px-4 py-2.5 rounded-t-2xl text-xs whitespace-nowrap transition-all duration-200 cursor-pointer select-none ${
                  isActive ? FOLDER_TAB_ACTIVE : FOLDER_TAB_INACTIVE
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Level 2 Sub-Bars (100%-Width, Monochrome Pill + Drafts) */}
        {myTasksTopTab === 'posted' && (
          <div className={`w-full grid grid-cols-4 gap-1 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
            {(
              [
                { id: 'lobby' as const, label: lang === 'zh' ? '大廳' : 'Lobby' },
                { id: 'closed' as const, label: lang === 'zh' ? '結案' : 'Closed' },
                { id: 'expired' as const, label: lang === 'zh' ? '過期' : 'Expired' },
                {
                  id: 'draft' as const,
                  label:
                    postedDraftPosts.length > 0
                      ? `${lang === 'zh' ? '草稿' : 'Drafts'} · ${postedDraftPosts.length}`
                      : lang === 'zh'
                        ? '草稿'
                        : 'Drafts',
                },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setPostedSubTab(sub.id)}
                className={`min-h-[32px] px-1.5 rounded-lg text-[11px] whitespace-nowrap transition-all cursor-pointer ${
                  postedSubTab === sub.id
                    ? GLASS_SEGMENTED_PILL_ACTIVE
                    : 'font-bold text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {myTasksTopTab === 'accepted' && (
          <div className={`w-full grid grid-cols-2 gap-1 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
            {(
              [
                { id: 'pending' as const, label: lang === 'zh' ? '待確認' : 'Pending' },
                { id: 'in_progress' as const, label: lang === 'zh' ? '進行中' : 'In Progress' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setAcceptedSubTab(sub.id)}
                className={`min-h-[32px] px-2 rounded-lg text-[11px] whitespace-nowrap transition-all cursor-pointer ${
                  acceptedSubTab === sub.id
                    ? GLASS_SEGMENTED_PILL_ACTIVE
                    : 'font-bold text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {myTasksTopTab === 'completed' && (
          <div className={`w-full grid grid-cols-2 gap-1 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
            {(
              [
                { id: 'claimed' as const, label: lang === 'zh' ? '我接單' : 'Claimed' },
                { id: 'posted' as const, label: lang === 'zh' ? '我發佈' : 'Posted' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setCompletedSubTab(sub.id)}
                className={`min-h-[32px] px-2 rounded-lg text-[11px] whitespace-nowrap transition-all cursor-pointer ${
                  completedSubTab === sub.id
                    ? GLASS_SEGMENTED_PILL_ACTIVE
                    : 'font-bold text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {/* Clean 5-Element Card List */}
        {myTasksTopTab === 'posted' && (
          <div className="space-y-3">
            {displayedPosted.length === 0 ? (
              <div className={`relative overflow-hidden rounded-2xl p-10 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
                {postedSubTab === 'draft'
                  ? lang === 'zh'
                    ? '目前沒有儲存的草稿'
                    : 'No saved drafts yet.'
                  : lang === 'zh'
                    ? '此分類目前沒有任務'
                    : 'No tasks in this category.'}
              </div>
            ) : (
              displayedPosted.map((post) => (
                <div key={post.id} className="space-y-2">
                  <CleanTaskCard
                    post={post}
                    currentUser={currentUser}
                    nowMs={nowMs}
                    onClick={() => (post.status === 'draft' && onEditPost ? onEditPost(post) : onSelectPost(post))}
                    isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
                    lang={lang}
                  />
                  {post.status === 'draft' && (
                    <div className="flex items-center justify-end gap-2 px-1">
                      {onEditPost && (
                        <button
                          type="button"
                          onClick={() => onEditPost(post)}
                          className="min-h-[34px] px-3.5 rounded-full border border-white/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.08] text-slate-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/[0.14] text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          <span>{lang === 'zh' ? '繼續編輯' : 'Resume Edit'}</span>
                        </button>
                      )}
                      {(onPublishDraft || onRepublishPost) && (
                        <button
                          type="button"
                          disabled={publishingDraftId === post.id}
                          onClick={async () => {
                            setPublishingDraftId(post.id);
                            try {
                              if (onPublishDraft) {
                                await onPublishDraft(post);
                              } else {
                                onRepublishPost?.(post.id);
                              }
                            } finally {
                              setPublishingDraftId(null);
                            }
                          }}
                          className={`min-h-[34px] px-3.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                        >
                          {publishingDraftId === post.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Rocket className="w-3.5 h-3.5" />
                          )}
                          <span>{lang === 'zh' ? '一鍵發佈' : 'Publish Now'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {myTasksTopTab === 'accepted' && (
          <div className="space-y-3">
            {displayedAccepted.length === 0 ? (
              <div className={`relative overflow-hidden rounded-2xl p-10 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
                {lang === 'zh' ? '此分類目前沒有接單紀錄' : 'No claimed orders in this category.'}
              </div>
            ) : (
              displayedAccepted.map((ord) => (
                <CleanOrderCard
                  key={ord.id}
                  order={ord}
                  currentUserId={currentUser.id}
                  nowMs={nowMs}
                  onSelect={onOpenOrder}
                  lang={lang}
                />
              ))
            )}
          </div>
        )}

        {myTasksTopTab === 'completed' && (
          <div className="space-y-3">
            {displayedCompleted.length === 0 ? (
              <div className={`relative overflow-hidden rounded-2xl p-10 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
                {lang === 'zh' ? '尚無已完成的歷史紀錄' : 'No completed history yet.'}
              </div>
            ) : (
              displayedCompleted.map((ord) => (
                <CleanOrderCard
                  key={ord.id}
                  order={ord}
                  currentUserId={currentUser.id}
                  nowMs={nowMs}
                  onSelect={onOpenOrder}
                  lang={lang}
                />
              ))
            )}
          </div>
        )}

        {/* Bookmarked Tasks Tab */}
        {myTasksTopTab === 'bookmarked' && (
          <div className="space-y-3">
            {bookmarkedTasksList.length === 0 ? (
              <div className={`relative overflow-hidden rounded-2xl p-10 text-center space-y-3 text-slate-500 dark:text-neutral-400 text-xs ${LIQUID_GLASS_CARD}`}>
                <p className="font-semibold text-slate-800 dark:text-neutral-100">
                  {lang === 'zh' ? '尚未收藏任何任務' : 'No bookmarked tasks yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => (onGoToLobby ? onGoToLobby() : setActiveSubView('main'))}
                  className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                >
                  {lang === 'zh' ? '前往任務大廳' : 'Browse Tasks'}
                </button>
              </div>
            ) : (
              bookmarkedTasksList.map((post) => {
                const isClosedOrExpired =
                  post.status === 'completed' ||
                  post.status === 'closed' ||
                  isPostExpired(post, nowMs);
                return (
                  <div key={post.id} className="relative group">
                    <CleanTaskCard
                      post={post}
                      currentUser={currentUser}
                      nowMs={nowMs}
                      onClick={() => onSelectPost(post)}
                      isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
                      isBookmarked={true}
                      onToggleBookmark={onToggleBookmark}
                      lang={lang}
                    />
                    {isClosedOrExpired && (
                      <div className="absolute top-3.5 left-3.5 z-10 px-2 py-0.5 rounded-full bg-white/85 dark:bg-[#18191D]/85 backdrop-blur-md text-[10px] font-bold text-slate-700 dark:text-neutral-300 border border-white/85 dark:border-white/20 shadow-xs pointer-events-none">
                        {lang === 'zh' ? '已結案 / 已過期' : 'Closed / Expired'}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  }

  // SUB-VIEW 2: EDIT PERSONAL PROFILE (with Folder Drawer Tabs)
  if (activeSubView === 'edit_profile') {
    const customGateways = editPaymentGateways.filter(
      (g) => !PAYMENT_GATEWAY_PRESETS.some((p) => p.id === g)
    );

    return (
      <div className="space-y-4 pb-24 text-xs">
        {renderSubViewHeader(lang === 'zh' ? '編輯個人資料' : 'Edit Profile')}

        {/* Layered Skeuomorphic Folder Drawer Tabs */}
        <div className={FOLDER_TAB_RAIL}>
          {(
            [
              { id: 'basic' as const, label: lang === 'zh' ? '基本學籍' : 'Academic & Bio' },
              { id: 'payment' as const, label: lang === 'zh' ? '收付款設定' : 'Payment' },
              { id: 'tags' as const, label: lang === 'zh' ? '關注標籤與專長' : 'Tags & Skills' },
            ] as const
          ).map((tab) => {
            const isActive = editProfileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEditProfileTab(tab.id)}
                className={`px-3.5 py-2.5 rounded-t-2xl text-xs whitespace-nowrap transition-all duration-200 cursor-pointer select-none ${
                  isActive ? FOLDER_TAB_ACTIVE : FOLDER_TAB_INACTIVE
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {(editProfileTab === 'basic' || editProfileTab === 'payment') && (
          <form
            onSubmit={handleSaveProfile}
            className={`relative overflow-hidden rounded-2xl p-4 sm:p-5 space-y-4 ${LIQUID_GLASS_CARD}`}
          >
            {editProfileTab === 'basic' && (
              <>
                {/* Circular Avatar Picker + 1:1 Cropper Trigger */}
                <div className="p-3 rounded-2xl bg-white/45 dark:bg-white/[0.04] border border-white/70 dark:border-white/12 flex items-center gap-3.5">
                  <div className="relative shrink-0">
                    <img
                      src={editAvatarUrl || currentUser.avatar}
                      alt={editNickname || currentUser.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-white/90 dark:border-white/25 shadow-sm"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-800 dark:text-neutral-100">
                      {lang === 'zh' ? '個人頭像（1:1 圓形裁切）' : 'Profile Avatar (1:1 Circle Crop)'}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={avatarFileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleOpenAvatarCropper}
                      />
                      <button
                        type="button"
                        onClick={() => avatarFileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 text-[11px] font-bold text-slate-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/[0.18] flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{lang === 'zh' ? '上傳並裁切頭像' : 'Upload & Crop'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1">
                      {lang === 'zh' ? '暱稱 (公開顯示)' : 'Nickname (Public)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={editNickname}
                      onChange={(e) => setEditNickname(e.target.value)}
                      placeholder={lang === 'zh' ? '輸入校園暱稱' : 'Enter nickname'}
                      className="w-full bg-white/50 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-slate-500 dark:text-neutral-400" />
                      <span>{lang === 'zh' ? '真實姓名（已鎖定）' : 'Real Name (Locked)'}</span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={currentUser.realName || currentUser.nickname}
                      className="w-full bg-black/5 dark:bg-white/[0.03] border border-black/10 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-500 dark:text-neutral-400 cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Concise Locked Biological Sex (#34) */}
                <div className="p-3 bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 rounded-xl flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
                    <span className="text-[11px] font-bold text-slate-800 dark:text-neutral-100">
                      {lang === 'zh' ? '生理性別（已鎖定）' : 'Biological Sex (Locked)'}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-white/70 dark:bg-white/[0.08] border border-black/10 dark:border-white/15 text-slate-900 dark:text-neutral-100 font-bold text-[11px]">
                      {currentUser.biologicalSex === 'male'
                        ? lang === 'zh'
                          ? '生理男'
                          : 'Male'
                        : lang === 'zh'
                          ? '生理女'
                          : 'Female'}
                    </span>
                  </div>

                  {onRequestSexChange && (
                    <button
                      type="button"
                      onClick={() => setShowSexChangeModal(true)}
                      className="text-[11px] font-bold text-slate-800 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white underline underline-offset-2 cursor-pointer"
                    >
                      {lang === 'zh' ? '申請變更' : 'Request Change'}
                    </button>
                  )}
                </div>

                {/* Academic Background Editing */}
                <div className="p-3 rounded-2xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1">
                      {lang === 'zh' ? '主修系級 (必填)' : 'Major & Grade (Required)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={editMajorGrade}
                      onChange={(e) => setEditMajorGrade(e.target.value)}
                      placeholder={
                        lang === 'zh'
                          ? '輸入系級，如：資管三、法律二'
                          : 'Enter major & grade, e.g. MIS Junior'
                      }
                      className="w-full bg-white/60 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          {
                            id: 'doubleMajor' as const,
                            zh: '+ 雙主修',
                            en: '+ Double Major',
                            count: editDoubleMajors.length,
                          },
                          {
                            id: 'minor' as const,
                            zh: '+ 輔系',
                            en: '+ Minor',
                            count: editMinors.length,
                          },
                          {
                            id: 'program' as const,
                            zh: '+ 學程',
                            en: '+ Program',
                            count: editPrograms.length,
                          },
                        ] as const
                      ).map((btn) => {
                        const isActive = activeAcademicField === btn.id;
                        return (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={() => setActiveAcademicField(isActive ? null : btn.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                              isActive
                                ? HIGH_CONTRAST_BUTTON
                                : 'border bg-white/60 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 border-white/70 dark:border-white/12 hover:bg-white/80 dark:hover:bg-white/[0.12]'
                            }`}
                          >
                            {lang === 'zh' ? btn.zh : btn.en}
                            {btn.count > 0 ? ` (${btn.count})` : ''}
                          </button>
                        );
                      })}
                    </div>

                    {activeAcademicField === 'doubleMajor' && (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={editDoubleMajorInput}
                          onChange={(e) => setEditDoubleMajorInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTagToList(
                                editDoubleMajorInput,
                                editDoubleMajors,
                                setEditDoubleMajors,
                                setEditDoubleMajorInput,
                                10
                              );
                            }
                          }}
                          placeholder={
                            lang === 'zh'
                              ? '輸入雙主修系所（按 Enter 或 + 可連續新增）'
                              : 'Enter double major'
                          }
                          className="flex-1 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleAddTagToList(
                              editDoubleMajorInput,
                              editDoubleMajors,
                              setEditDoubleMajors,
                              setEditDoubleMajorInput,
                              10
                            )
                          }
                          disabled={!editDoubleMajorInput.trim()}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-40 ${HIGH_CONTRAST_BUTTON}`}
                        >
                          +
                        </button>
                      </div>
                    )}

                    {activeAcademicField === 'minor' && (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={editMinorInput}
                          onChange={(e) => setEditMinorInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTagToList(
                                editMinorInput,
                                editMinors,
                                setEditMinors,
                                setEditMinorInput,
                                10
                              );
                            }
                          }}
                          placeholder={
                            lang === 'zh' ? '輸入輔系名稱（按 Enter 或 +）' : 'Enter minor'
                          }
                          className="flex-1 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleAddTagToList(
                              editMinorInput,
                              editMinors,
                              setEditMinors,
                              setEditMinorInput,
                              10
                            )
                          }
                          disabled={!editMinorInput.trim()}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-40 ${HIGH_CONTRAST_BUTTON}`}
                        >
                          +
                        </button>
                      </div>
                    )}

                    {activeAcademicField === 'program' && (
                      <div className="space-y-1.5">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={editProgramInput}
                            onChange={(e) => setEditProgramInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddTagToList(
                                  editProgramInput,
                                  editPrograms,
                                  setEditPrograms,
                                  setEditProgramInput,
                                  15
                                );
                              }
                            }}
                            placeholder={
                              lang === 'zh' ? '輸入學分學程 / 微學程' : 'Enter program'
                            }
                            className="flex-1 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleAddTagToList(
                                editProgramInput,
                                editPrograms,
                                setEditPrograms,
                                setEditProgramInput,
                                15
                              )
                            }
                            disabled={!editProgramInput.trim()}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-40 ${HIGH_CONTRAST_BUTTON}`}
                          >
                            +
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {PROGRAM_SUGGESTIONS.filter((s) => !editPrograms.includes(s)).map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => setEditPrograms([...editPrograms, sug])}
                              className="px-2 py-0.5 rounded-lg bg-white/60 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white text-[10px] cursor-pointer"
                            >
                              + {sug}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {(editDoubleMajors.length > 0 ||
                      editMinors.length > 0 ||
                      editPrograms.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {editDoubleMajors.map((dm) => (
                          <span
                            key={`dm-${dm}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/65 dark:bg-white/[0.08] border border-white/70 dark:border-white/12 text-slate-800 dark:text-neutral-100 text-[11px]"
                          >
                            <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-semibold">
                              {lang === 'zh' ? '[雙主修]' : '[2nd]'}
                            </span>
                            <span>{dm}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditDoubleMajors(editDoubleMajors.filter((x) => x !== dm))
                              }
                              className="text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                        {editMinors.map((mn) => (
                          <span
                            key={`mn-${mn}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/65 dark:bg-white/[0.08] border border-white/70 dark:border-white/12 text-slate-800 dark:text-neutral-100 text-[11px]"
                          >
                            <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-semibold">
                              {lang === 'zh' ? '[輔系]' : '[Minor]'}
                            </span>
                            <span>{mn}</span>
                            <button
                              type="button"
                              onClick={() => setEditMinors(editMinors.filter((x) => x !== mn))}
                              className="text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                        {editPrograms.map((pg) => (
                          <span
                            key={`pg-${pg}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] bg-white/75 dark:bg-white/[0.12] border border-white/85 dark:border-white/20 text-slate-900 dark:text-neutral-50"
                          >
                            <span className="text-[10px] opacity-80 font-semibold">
                              {lang === 'zh' ? '[學程]' : '[Prog]'}
                            </span>
                            <span>{pg}</span>
                            <button
                              type="button"
                              onClick={() => setEditPrograms(editPrograms.filter((x) => x !== pg))}
                              className="hover:opacity-75 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1">
                      {lang === 'zh' ? '常駐活動區域' : 'Frequent Area'}
                    </label>
                    <input
                      type="text"
                      value={editDormLocation}
                      onChange={(e) => setEditDormLocation(e.target.value)}
                      placeholder={lang === 'zh' ? '例如：莊敬外舍、總圖、自強十舍' : 'e.g. Main Library'}
                      className="w-full bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1">
                      {lang === 'zh' ? '主要校區定位' : 'Primary Campus Zone'}
                    </label>
                    <div className="w-full grid grid-cols-3 gap-1">
                      {[
                        { id: 'downhill', label: lang === 'zh' ? '山下' : 'Downhill' },
                        { id: 'uphill', label: lang === 'zh' ? '山上' : 'Uphill' },
                        { id: 'dorms', label: lang === 'zh' ? '舍區' : 'Dorms' },
                      ].map((z) => (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => setEditZone(z.id as CampusZone)}
                          className={`py-2 rounded-xl text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
                            editZone === z.id
                              ? HIGH_CONTRAST_BUTTON
                              : 'border bg-white/45 dark:bg-white/[0.05] border-white/70 dark:border-white/12 text-slate-600 dark:text-neutral-300'
                          }`}
                        >
                          {z.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1">
                    {lang === 'zh' ? '自我介紹簡述 (選填)' : 'Short Bio (Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder={
                      lang === 'zh'
                        ? '簡單介紹你的出沒時段、專長或平常可以幫忙的事項...'
                        : 'Briefly share your schedule or skills...'
                    }
                    className="w-full bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                  />
                </div>
              </>
            )}

            {editProfileTab === 'payment' && (
              <div className="p-3 rounded-2xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 space-y-3">
                <div className="flex items-center gap-1.5 text-slate-800 dark:text-neutral-100">
                  <CreditCard className="w-4 h-4 text-slate-800 dark:text-neutral-200" />
                  <span className="text-[11px] font-bold">
                    {lang === 'zh' ? '偏好收付款方式（可多選與自訂）' : 'Preferred Payment Methods'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_GATEWAY_PRESETS.map((preset) => {
                    const selected = editPaymentGateways.includes(preset.id);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => togglePresetPaymentGateway(preset.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer transition-all ${
                          selected
                            ? HIGH_CONTRAST_BUTTON
                            : 'border bg-white/60 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 border-white/70 dark:border-white/12'
                        }`}
                      >
                        {selected ? '✓ ' : ''}
                        {lang === 'zh' ? preset.zh : preset.en}
                      </button>
                    );
                  })}

                  {customGateways.map((cg) => (
                    <span
                      key={cg}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/75 dark:bg-white/[0.12] border border-white/85 dark:border-white/20 text-slate-900 dark:text-neutral-50"
                    >
                      <span>{formatGatewayDisplay(cg, lang)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (editPaymentGateways.length > 1) {
                            setEditPaymentGateways(editPaymentGateways.filter((x) => x !== cg));
                          }
                        }}
                        className="hover:opacity-75 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customPaymentInput}
                    onChange={(e) => setCustomPaymentInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomPaymentGateway();
                      }
                    }}
                    placeholder={
                      lang === 'zh'
                        ? '自訂方式（如：一卡通 MONEY、郵局匯款）'
                        : 'Custom method (e.g. iPASS MONEY)'
                    }
                    className="flex-1 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                  />
                  <button
                    type="button"
                    disabled={!customPaymentInput.trim()}
                    onClick={handleAddCustomPaymentGateway}
                    className={`px-3 py-1.5 disabled:opacity-40 rounded-xl text-[11px] font-bold cursor-pointer shrink-0 ${HIGH_CONTRAST_BUTTON}`}
                  >
                    {lang === 'zh' ? '+ 新增' : '+ Add'}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isSavingProfile}
                onClick={() => setActiveSubView('main')}
                className="min-h-[40px] px-4 border border-black/10 dark:border-white/12 rounded-full text-slate-600 dark:text-neutral-300 hover:bg-white/50 dark:hover:bg-white/[0.06] font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSavingProfile}
                className={`min-h-[40px] px-5 rounded-full font-bold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
              >
                {isSavingProfile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSavingProfile
                    ? lang === 'zh'
                      ? '審核與儲存中...'
                      : 'Checking...'
                    : lang === 'zh'
                      ? '儲存個人資料'
                      : 'Save Profile'}
                </span>
              </button>
            </div>
          </form>
        )}

        {editProfileTab === 'tags' && (
          <div className="space-y-4">
            {/* Tutoring & Skills */}
            <div className={`relative overflow-hidden rounded-2xl p-4 space-y-3 ${LIQUID_GLASS_CARD}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-slate-700 dark:text-neutral-200" />
                    <span>{lang === 'zh' ? '輔導項目 / 專長能力' : 'Tutoring & Skills'}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                    {lang === 'zh'
                      ? '可上傳修課證明截圖加強信任度'
                      : 'Upload transcript proof optionally'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenTranscriptVerify}
                  className="px-2.5 py-1.5 bg-white/60 dark:bg-white/[0.08] hover:bg-white/80 dark:hover:bg-white/[0.14] text-slate-800 dark:text-neutral-100 rounded-xl font-bold cursor-pointer shrink-0 text-[11px] flex items-center gap-1 border border-white/75 dark:border-white/12"
                >
                  <Upload className="w-3 h-3" />
                  <span>{lang === 'zh' ? '上傳修課截圖' : 'Upload Proof'}</span>
                </button>
              </div>

              <form onSubmit={handleSubmitSkill} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSkillText}
                  onChange={(e) => setNewSkillText(e.target.value)}
                  placeholder={
                    lang === 'zh'
                      ? '如：微積分(甲)、日文 N1、羽球陪練'
                      : 'e.g. Calculus, JLPT N1, Badminton...'
                  }
                  className="flex-1 bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                />
                <button
                  type="submit"
                  disabled={!newSkillText.trim()}
                  className={`px-3.5 py-2 disabled:opacity-40 rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1 shrink-0 ${HIGH_CONTRAST_BUTTON}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'zh' ? '新增' : 'Add'}</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {currentUser.canTutorSubjects.length === 0 ? (
                  <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                    {lang === 'zh' ? '尚未新增專長或輔導項目' : 'No skills added yet.'}
                  </span>
                ) : (
                  currentUser.canTutorSubjects.map((sub, idx) => (
                    <span
                      key={sub}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/75 dark:bg-white/[0.12] border border-white/85 dark:border-white/20 text-slate-900 dark:text-neutral-50"
                    >
                      <CheckCircle2 className="w-3 h-3 text-slate-600 dark:text-neutral-300 shrink-0" />
                      <span>{displayTutorSkills[idx] ?? sub}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveTutorSkill(sub)}
                        className="hover:text-rose-600 dark:hover:text-rose-400 rounded-full p-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Followed Tags */}
            <div className={`relative overflow-hidden rounded-2xl p-4 space-y-3 ${LIQUID_GLASS_CARD}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-900 dark:text-neutral-50">
                  <Bell className="w-4 h-4 text-slate-700 dark:text-neutral-200" />
                  <h3 className="text-sm font-bold">{lang === 'zh' ? '我的追蹤標籤' : 'Followed Tags'}</h3>
                </div>
                <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-medium">
                  {lang === 'zh' ? '即時同步大廳推薦' : 'Syncs with Feed'}
                </span>
              </div>

              <form onSubmit={handleSubmitTag} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTagText}
                  onChange={(e) => setNewTagText(e.target.value)}
                  placeholder={
                    lang === 'zh'
                      ? '+ 新增標籤（如：#法學院便當、#衛生棉）'
                      : '+ Add followed tag (e.g. #Leftovers)...'
                  }
                  className="flex-1 bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                />
                <button
                  type="submit"
                  disabled={!newTagText.trim()}
                  className={`px-3.5 py-2 disabled:opacity-40 rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1 shrink-0 ${HIGH_CONTRAST_BUTTON}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'zh' ? '追蹤' : 'Follow'}</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {currentUser.subscribedTags.length === 0 ? (
                  <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                    {lang === 'zh' ? '尚未追蹤任何標籤' : 'No followed tags yet.'}
                  </span>
                ) : (
                  currentUser.subscribedTags.map((tag, idx) => (
                    <span
                      key={tag}
                      className={`inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full text-[11px] font-mono font-medium ${HIGH_CONTRAST_BUTTON}`}
                    >
                      <span>{displayFollowedTags[idx] ?? tag}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveFollowedTag(tag)}
                        className="p-0.5 rounded-full opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 1:1 Circular Avatar Cropper Modal */}
        {cropSourceImg && (
          <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              className={`relative rounded-[28px] max-w-xs w-full p-5 space-y-4 overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                  {lang === 'zh' ? '調整圓形頭像' : 'Crop Circular Avatar'}
                </h3>
                <button
                  type="button"
                  onClick={() => setCropSourceImg(null)}
                  className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col items-center gap-3">
                <canvas
                  ref={cropCanvasRef}
                  width={220}
                  height={220}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    cropDragRef.current = {
                      active: true,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: cropOffset.x,
                      origY: cropOffset.y,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (!cropDragRef.current.active) return;
                    const dx = e.clientX - cropDragRef.current.startX;
                    const dy = e.clientY - cropDragRef.current.startY;
                    setCropOffset({
                      x: Math.max(-160, Math.min(160, cropDragRef.current.origX + dx)),
                      y: Math.max(-160, Math.min(160, cropDragRef.current.origY + dy)),
                    });
                  }}
                  onPointerUp={() => {
                    cropDragRef.current.active = false;
                  }}
                  onPointerCancel={() => {
                    cropDragRef.current.active = false;
                  }}
                  className="rounded-2xl cursor-grab active:cursor-grabbing touch-none border border-white/80 dark:border-white/15 shadow-sm"
                />

                <div className="w-full flex items-center gap-2.5 px-1">
                  <ZoomIn className="w-4 h-4 text-slate-500 dark:text-neutral-400 shrink-0" />
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={cropZoom}
                    onChange={(e) => setCropZoom(Number(e.target.value))}
                    className="flex-1 accent-slate-900 dark:accent-white cursor-pointer"
                  />
                  <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-neutral-300 w-9 text-right">
                    {cropZoom.toFixed(1)}x
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCropSourceImg(null)}
                  className="px-4 py-2 rounded-full border border-black/10 dark:border-white/12 text-slate-600 dark:text-neutral-300 font-semibold cursor-pointer"
                >
                  {lang === 'zh' ? '取消' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAvatarCrop}
                  className={`px-4 py-2 rounded-full font-bold flex items-center gap-1 cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{lang === 'zh' ? '確認裁切' : 'Apply'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Biological Sex Change Request Modal */}
        {showSexChangeModal && (
          <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              onSubmit={handleSubmitSexChange}
              className={`relative rounded-[28px] max-w-sm w-full px-5 pb-5 pt-[max(env(safe-area-inset-top),20px)] sm:pt-5 space-y-4 overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-slate-600 dark:text-neutral-300" />
                  <span>{lang === 'zh' ? '申請變更生理性別' : 'Request Biological Sex Change'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSexChangeModal(false)}
                  className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1">
                  {lang === 'zh' ? '申請異動說明 (必填)' : 'Reason for Change (Required)'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={sexChangeReason}
                  onChange={(e) => setSexChangeReason(e.target.value)}
                  placeholder={
                    lang === 'zh'
                      ? '例：首次建立資料時誤選，申請由管理員協助修正。'
                      : 'Explain why you need admin review...'
                  }
                  className="w-full bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/25 dark:focus:ring-white/30"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSexChangeModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/12 text-slate-600 dark:text-neutral-300 font-semibold cursor-pointer"
                >
                  {lang === 'zh' ? '取消' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSexChange || !sexChangeReason.trim()}
                  className={`px-4 py-2 rounded-full disabled:opacity-40 font-bold flex items-center gap-1.5 cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingSexChange ? '...' : lang === 'zh' ? '送出申請' : 'Submit'}</span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </div>
    );
  }

  // SUB-VIEW 3: SYSTEM & DISPLAY SETTINGS (#41 Onboarding Reset Mode)
  if (activeSubView === 'settings') {
    return (
      <div className="space-y-4 pb-24 text-xs">
        {renderSubViewHeader(lang === 'zh' ? '系統與顯示設定' : 'System & Settings')}

        <div className={`relative rounded-2xl divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden ${LIQUID_GLASS_CARD}`}>
          {/* Theme Mode Selector */}
          {onChangeThemePreference && (
            <div className="p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50">
                {lang === 'zh' ? '外觀顯示模式' : 'Appearance'}
              </h3>
              <div className={`w-full grid grid-cols-3 p-1 rounded-xl gap-1 ${GLASS_SEGMENTED_BAR}`}>
                {(
                  [
                    { id: 'system' as const, zh: '跟隨系統', en: 'System', Icon: Monitor },
                    { id: 'light' as const, zh: '淺色', en: 'Light', Icon: Sun },
                    { id: 'dark' as const, zh: '深色', en: 'Dark', Icon: Moon },
                  ] as const
                ).map(({ id, zh, en, Icon }) => {
                  const active = themePreference === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeThemePreference(id)}
                      className={`py-2 px-2 rounded-lg text-[11px] whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer transition-all ${
                        active
                          ? GLASS_SEGMENTED_PILL_ACTIVE
                          : 'font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'zh' ? zh : en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ZH / EN Language Switcher */}
          {onToggleLang && (
            <div className="p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Languages className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50">
                  {lang === 'zh' ? '介面語言與自動翻譯' : 'Language & Translation'}
                </h3>
              </div>
              <div className={`w-full grid grid-cols-2 p-1 rounded-xl gap-1 ${GLASS_SEGMENTED_BAR}`}>
                <button
                  type="button"
                  onClick={() => {
                    if (lang !== 'zh') onToggleLang();
                  }}
                  className={`py-2 px-3 rounded-lg text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                    lang === 'zh'
                      ? GLASS_SEGMENTED_PILL_ACTIVE
                      : 'font-bold text-slate-500 dark:text-slate-400'
                  }`}
                >
                  繁體中文
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (lang !== 'en') onToggleLang();
                  }}
                  className={`py-2 px-3 rounded-lg text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                    lang === 'en'
                      ? GLASS_SEGMENTED_PILL_ACTIVE
                      : 'font-bold text-slate-500 dark:text-slate-400'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          )}

          {/* PWA Install Row */}
          {onOpenPwaGuide && (
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                  {lang === 'zh' ? '加到手機／iPad 主畫面' : 'Add to Home Screen'}
                </h3>
              </div>
              {isInstalled ? (
                <span className="px-2.5 py-1 rounded-full bg-white/75 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 text-[11px] font-semibold text-slate-600 dark:text-neutral-300 shrink-0">
                  {lang === 'zh' ? '已安裝' : 'Installed'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onOpenPwaGuide}
                  className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer shrink-0 ${HIGH_CONTRAST_BUTTON}`}
                >
                  {lang === 'zh' ? '安裝教學' : 'Install Guide'}
                </button>
              )}
            </div>
          )}

          {/* #41: Reset Onboarding Experience Mode */}
          {onResetOnboardingExperience && (
            <button
              type="button"
              onClick={() => {
                setActiveSubView('main');
                onResetOnboardingExperience();
              }}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                  {lang === 'zh' ? '開啟新手體驗模式' : 'Replay Onboarding Tour'}
                </h3>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          )}
          {/* Blocked Users Management */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <Ban className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50">
                {lang === 'zh' ? '已封鎖名單' : 'Blocked Users'}
              </h3>
            </div>
            {blockedUsersList.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                {lang === 'zh' ? '目前沒有已封鎖的用戶' : 'No blocked users.'}
              </p>
            ) : (
              <div className="space-y-2">
                {blockedUsersList.map((blk) => (
                  <div
                    key={blk.id}
                    className="px-3 py-2 rounded-xl bg-white/50 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate">
                      {blk.blockedName || blk.blockedUid}
                    </span>
                    {onUnblockUser && (
                      <button
                        type="button"
                        onClick={() => void onUnblockUser(blk.blockedUid)}
                        className="px-2.5 py-1 rounded-full bg-white/75 dark:bg-white/[0.1] border border-white/60 dark:border-white/15 text-[11px] font-bold text-slate-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/[0.18] cursor-pointer shrink-0"
                      >
                        {lang === 'zh' ? '解除封鎖' : 'Unblock'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Log Out */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] bg-white/55 dark:bg-white/[0.06] border border-rose-200/80 dark:border-rose-400/30 hover:bg-rose-50/70 dark:hover:bg-rose-500/15 text-rose-700 dark:text-rose-300 rounded-2xl font-bold text-xs transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>
            {lang === 'zh' ? '登出帳號' : 'Log Out'}
          </span>
        </button>
      </div>
    );
  }

  // MAIN VIEW: NAMECARD (+ EARNED INCOME #27) + CLEAN MENU LIST
  return (
    <div className="space-y-4 pb-24 text-xs">
      {/* Unread System Notifications Alert Banner */}
      {unreadNotificationsCount > 0 && onOpenNotifications && (
        <button
          type="button"
          onClick={onOpenNotifications}
          className={`relative overflow-hidden w-full min-h-[52px] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer ${LIQUID_GLASS_CARD}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-white/60 dark:bg-white/[0.1] border border-white/60 dark:border-white/15 text-slate-900 dark:text-neutral-100 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <span className="font-semibold text-xs text-slate-900 dark:text-slate-50 truncate">
              {lang === 'zh'
                ? `您有 ${unreadNotificationsCount} 則未讀系統通知`
                : `${unreadNotificationsCount} unread system notification(s)`}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 dark:text-neutral-400 shrink-0" />
        </button>
      )}

      {/* Top: Minimalist Namecard */}
      <div className={`relative overflow-hidden rounded-2xl p-5 space-y-4 ${LIQUID_GLASS_CARD}`}>
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={currentUser.avatar}
            alt={currentUser.nickname || currentUser.name}
            className="w-14 h-14 rounded-full object-cover border border-white/80 dark:border-white/20 shrink-0 shadow-xs"
          />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                {currentUser.nickname || currentUser.name}
              </h2>
              <ShieldCheck
                className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0"
                aria-label={lang === 'zh' ? '政大實名驗證' : 'Verified NCCU Member'}
              />
            </div>

            {currentUser.realName && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                <Lock className="w-3 h-3 shrink-0 opacity-75" />
                <span className="truncate">
                  {currentUser.realName}
                  {currentUser.biologicalSex
                    ? ` · ${
                        currentUser.biologicalSex === 'female'
                          ? lang === 'zh'
                            ? '生理女'
                            : 'Female'
                          : lang === 'zh'
                            ? '生理男'
                            : 'Male'
                      }`
                    : ''}
                </span>
              </p>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {displayDepartment}
              {displayYear ? ` · ${displayYear}` : ''}
              {academicSummaryList.length > 0 ? ` · ${academicSummaryList.join(' · ')}` : ''}
            </p>
          </div>
        </div>

        {/* 3 Clean Aligned Metric Columns */}
        <div className="pt-4 border-t border-white/40 dark:border-white/10 grid grid-cols-3 divide-x divide-white/40 dark:divide-white/10 text-center">
          <button
            type="button"
            onClick={() => setShowTrustScoreModal(true)}
            className="py-1 px-1 flex flex-col items-center justify-center hover:bg-white/40 dark:hover:bg-white/[0.06] rounded-xl transition-colors cursor-pointer overflow-visible"
          >
            <span className={`text-2xl font-bold font-mono tabular-nums ${
              currentUser.trustScore < 60
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-neutral-50'
            }`}>
              <LiquidTrustScore
                score={currentUser.trustScore}
                storageKey={`nccu_loop_last_seen_trust_card_${currentUser.id}`}
              />
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'zh' ? '信任指數' : 'Trust Score'}</span>
              <ChevronRight className="w-3 h-3 opacity-60" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowReviewsModal(true)}
            className="py-1 px-1 flex flex-col items-center justify-center hover:bg-white/40 dark:hover:bg-white/[0.06] rounded-xl transition-colors cursor-pointer"
          >
            <span className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
              {avgStarRating ? `★ ${avgStarRating}` : '—'}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'zh' ? '平均星等' : 'Avg Rating'}</span>
              <ChevronRight className="w-3 h-3 opacity-60" />
            </span>
          </button>

          <div className="py-1 px-1 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-50 tabular-nums">
              {currentUser.helpCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'zh' ? '互助次數' : 'Help Count'}
            </span>
          </div>
        </div>

        {/* Monochrome Translucent Liquid Glass Earned Income Card */}
        <div className="relative overflow-hidden px-4 py-3.5 rounded-2xl bg-white/45 dark:bg-white/[0.06] backdrop-blur-2xl border border-white/60 dark:border-white/15 shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-slate-800 dark:text-neutral-200 font-semibold text-xs">
            <div className="w-8 h-8 rounded-xl bg-white/65 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 text-slate-800 dark:text-neutral-100 shrink-0" />
            </div>
            <span>{lang === 'zh' ? '累計互助收益' : 'Earned Income'}</span>
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-neutral-50 tabular-nums tracking-tight">
            NT$ {totalEarnedIncome.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Direct 3-Toggle Device & System Permissions Card */}
      <DevicePermissionsCard
        currentUser={currentUser}
        onUpdateLocation={onUpdateLocation}
        onToggleAutoCalendarSync={handleToggleCalendarSync}
        onOpenPwaGuide={onOpenPwaGuide}
        onShowToast={onShowToast}
        lang={lang}
      />

      {/* Bottom: Clean Menu List */}
      <div className={`relative rounded-2xl divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden ${LIQUID_GLASS_CARD}`}>
        <button
          type="button"
          onClick={() => setActiveSubView('my_tasks')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-neutral-50 truncate">
              {lang === 'zh' ? '我的任務管理' : 'My Tasks'}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-neutral-500 shrink-0" />
        </button>

        {/* #40: Personal Task Calendar */}
        {onOpenCalendar && (
          <button
            type="button"
            onClick={onOpenCalendar}
            className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/40 dark:hover:bg-white/[0.06] active:bg-white/60 dark:active:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-neutral-50 truncate">
                {lang === 'zh' ? '我的任務行事曆' : 'My Task Calendar'}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-neutral-500 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={handleOpenEditSubView}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/40 dark:hover:bg-white/[0.06] active:bg-white/60 dark:active:bg-white/[0.1] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
              <Pencil className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-neutral-50 truncate">
              {lang === 'zh' ? '編輯個人資料' : 'Edit Profile'}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-neutral-500 shrink-0" />
        </button>

        {onOpenFeedbackSupport && (
          <button
            type="button"
            onClick={onOpenFeedbackSupport}
            className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/40 dark:hover:bg-white/[0.06] active:bg-white/60 dark:active:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-neutral-50 truncate">
                {lang === 'zh' ? '意見回饋與聯繫管理員' : 'Feedback & Support'}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-neutral-500 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSubView('settings')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/40 dark:hover:bg-white/[0.06] active:bg-white/60 dark:active:bg-white/[0.1] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
              {lang === 'zh' ? '系統與顯示設定' : 'System & Settings'}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
        </button>
      </div>

      {/* Trust Score Breakdown Modal */}
      {showTrustScoreModal && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
          onClick={() => setShowTrustScoreModal(false)}
        >
            <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[82vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between ${CHARCOAL_MODAL_HEADER}`}>
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-slate-800 dark:text-neutral-100" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                  {lang === 'zh' ? '信任指數明細' : 'Trust Score Breakdown'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTrustScoreModal(false)}
                className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-4 rounded-2xl bg-white/45 dark:bg-white/[0.05] border border-white/60 dark:border-white/15 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-neutral-400 block">
                    {lang === 'zh' ? '目前信任指數' : 'Current Trust Score'}
                  </span>
                  <span className={`text-2xl font-bold font-mono tabular-nums ${
                    currentUser.trustScore < 60
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-neutral-50'
                  }`}>
                    <LiquidTrustScore
                      score={currentUser.trustScore}
                      storageKey={`nccu_loop_last_seen_trust_modal_${currentUser.id}`}
                      suffix=" / 100"
                    />
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-neutral-400 text-right">
                  {lang === 'zh' ? '初始基準：90 分' : 'Baseline: 90 pts'}
                </span>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 dark:text-neutral-100">
                  {lang === 'zh' ? '分數變動紀錄' : 'Score History'}
                </h4>

                {(() => {
                  const reviewAppealByReviewId = new Map<string, FeedbackItem>();
                  const reportAppealByReportId = new Map<string, FeedbackItem>();
                  const penaltyAppealByEventId = new Map<string, FeedbackItem>();
                  myFeedbacks.forEach((f) => {
                    if (f.category === 'review_appeal' && f.reviewId && !reviewAppealByReviewId.has(f.reviewId)) {
                      reviewAppealByReviewId.set(f.reviewId, f);
                    }
                    if (f.category === 'appeal' && f.reportId && !reportAppealByReportId.has(f.reportId)) {
                      reportAppealByReportId.set(f.reportId, f);
                    }
                    if (
                      f.category === 'appeal' &&
                      f.penaltyEventId &&
                      !penaltyAppealByEventId.has(f.penaltyEventId)
                    ) {
                      penaltyAppealByEventId.set(f.penaltyEventId, f);
                    }
                  });

                  const legacyRestoredAppeals = myFeedbacks.filter(
                    (f) =>
                      f.category === 'appeal' &&
                      Boolean(f.appealRestored) &&
                      !f.penaltyEventId &&
                      !f.reportId
                  );
                  const activeModPenalty = currentUser.moderationPenaltyPoints ?? 0;
                  const trackedUnrestoredModSum = moderationPenalties
                    .filter((p) => !p.restored)
                    .reduce((acc, p) => acc + p.points, 0);
                  const legacyModRemainder = Math.max(0, activeModPenalty - trackedUnrestoredModSum);
                  const visibleReviews = receivedReviews.filter(
                    (r) => r.scoreDelta !== 0 || r.rating <= 3
                  );

                  const hasAnyEntries =
                    visibleReviews.length > 0 ||
                    reportsAgainstMe.length > 0 ||
                    moderationPenalties.length > 0 ||
                    legacyModRemainder > 0 ||
                    legacyRestoredAppeals.length > 0;

                  if (!hasAnyEntries) {
                    return (
                      <p className="text-[11px] text-slate-400 dark:text-neutral-500 py-4 text-center bg-white/40 dark:bg-white/[0.04] rounded-xl">
                        {lang === 'zh'
                          ? '目前維持初始 90 分，尚無加減分紀錄。'
                          : 'Currently at baseline 90 with no score changes yet.'}
                      </p>
                    );
                  }

                  return (
                    <div className="divide-y divide-black/5 dark:divide-white/10 border border-white/60 dark:border-white/15 rounded-xl overflow-hidden">
                      {moderationPenalties.map((pen) => {
                        const linkedAppeal =
                          penaltyAppealByEventId.get(pen.id) ||
                          (pen.appealFeedbackId
                            ? myFeedbacks.find((f) => f.id === pen.appealFeedbackId)
                            : undefined);
                        const isRestored = pen.restored || Boolean(linkedAppeal?.appealRestored);
                        const tsText = formatTimestampDateTime(pen.createdAtMs);
                        return (
                          <div
                            key={`modpen_${pen.id}`}
                            className={`px-3.5 py-2.5 flex items-start justify-between gap-2 ${
                              isRestored
                                ? 'bg-emerald-50/55 dark:bg-emerald-950/30'
                                : 'bg-rose-50/50 dark:bg-rose-950/30'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <p
                                className={`font-semibold truncate ${
                                  isRestored
                                    ? 'text-emerald-800 dark:text-emerald-300'
                                    : 'text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {lang === 'zh'
                                  ? `安全審查違規扣分｜${pen.contextLabel}`
                                  : `Safety Violation｜${pen.contextLabel}`}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2">
                                {tsText ? `${tsText} · ` : ''}
                                {pen.reason}
                              </p>
                              <div className="pt-0.5">
                                {isRestored ? (
                                  <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                    {lang === 'zh' ? '上訴核准已撤銷' : 'Appeal Approved'}
                                  </span>
                                ) : pen.appealed || linkedAppeal ? (
                                  <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                    {linkedAppeal?.status === 'resolved'
                                      ? lang === 'zh'
                                        ? '上訴已結案'
                                        : 'Appeal Closed'
                                      : lang === 'zh'
                                        ? '上訴審核中'
                                        : 'Appeal Pending'}
                                  </span>
                                ) : (
                                  onSubmitPenaltyAppeal && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPenaltyAppealModal({
                                          penaltyEventId: pen.id,
                                          points: pen.points,
                                          title:
                                            lang === 'zh'
                                              ? `安全審查違規扣分（${pen.contextLabel}｜${tsText}）`
                                              : `Safety Violation (${pen.contextLabel})`,
                                        })
                                      }
                                      className="px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-white/[0.1] border border-rose-300/80 dark:border-rose-500/40 text-[10px] font-bold text-rose-700 dark:text-rose-200 hover:bg-white cursor-pointer"
                                    >
                                      {lang === 'zh' ? '提出上訴' : 'Submit Appeal'}
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                            <span
                              className={`font-mono font-bold tabular-nums shrink-0 ${
                                isRestored
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {isRestored ? `+${pen.points}` : `-${pen.points}`}
                            </span>
                          </div>
                        );
                      })}

                      {legacyModRemainder > 0 && (
                        <div className="px-3.5 py-2.5 flex items-start justify-between gap-2 bg-rose-50/50 dark:bg-rose-950/30">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="font-semibold text-rose-700 dark:text-rose-300 truncate">
                              {lang === 'zh'
                                ? '安全審查違規扣分（既有紀錄）'
                                : 'Safety Moderation Penalty (Legacy)'}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {lang === 'zh'
                                ? '若為誤判可點擊下方提出上訴覆核'
                                : 'Submit an appeal for admin review'}
                            </p>
                            {onSubmitPenaltyAppeal && (
                              <button
                                type="button"
                                onClick={() =>
                                  openPenaltyAppealModal({
                                    points: legacyModRemainder,
                                    title:
                                      lang === 'zh'
                                        ? '安全審查違規扣分（既有紀錄）'
                                        : 'Safety Moderation Penalty',
                                  })
                                }
                                className="px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-white/[0.1] border border-rose-300/80 dark:border-rose-500/40 text-[10px] font-bold text-rose-700 dark:text-rose-200 hover:bg-white cursor-pointer"
                              >
                                {lang === 'zh' ? '提出上訴' : 'Submit Appeal'}
                              </button>
                            )}
                          </div>
                          <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                            -{legacyModRemainder}
                          </span>
                        </div>
                      )}

                      {legacyRestoredAppeals.map((fb) => {
                        const pts = typeof fb.penaltyPoints === 'number' ? fb.penaltyPoints : 5;
                        return (
                          <div
                            key={`appeal_restored_${fb.id}`}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-emerald-50/55 dark:bg-emerald-950/30"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-emerald-800 dark:text-emerald-300 truncate">
                                {lang === 'zh'
                                  ? '管理員核准上訴，已恢復信任分數'
                                  : 'Appeal Approved — Trust Score Restored'}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {fb.createdAt}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                              +{pts}
                            </span>
                          </div>
                        );
                      })}

                      {reportsAgainstMe.map((rep) => {
                        const repAppeal = reportAppealByReportId.get(rep.id);
                        const isWaived = Boolean(repAppeal?.appealRestored);
                        return (
                          <div
                            key={rep.id}
                            className={`px-3.5 py-2.5 flex items-start justify-between gap-2 ${
                              isWaived
                                ? 'bg-emerald-50/55 dark:bg-emerald-950/30'
                                : 'bg-rose-50/50 dark:bg-rose-950/30'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <p
                                className={`font-semibold truncate ${
                                  isWaived
                                    ? 'text-emerald-800 dark:text-emerald-300'
                                    : 'text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {lang === 'zh'
                                  ? `違規裁決扣分｜${rep.taskTitle || '校園互助'}`
                                  : `Violation Penalty｜${rep.taskTitle || 'Order'}`}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {rep.createdAt}
                              </p>
                              <div className="pt-0.5">
                                {isWaived ? (
                                  <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                    {lang === 'zh' ? '上訴核准已撤銷' : 'Appeal Approved'}
                                  </span>
                                ) : repAppeal ? (
                                  <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                    {repAppeal.status === 'resolved'
                                      ? lang === 'zh'
                                        ? '上訴已結案'
                                        : 'Appeal Closed'
                                      : lang === 'zh'
                                        ? '上訴審核中'
                                        : 'Appeal Pending'}
                                  </span>
                                ) : (
                                  onSubmitPenaltyAppeal && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPenaltyAppealModal({
                                          reportId: rep.id,
                                          points: 10,
                                          title:
                                            lang === 'zh'
                                              ? `違規裁決扣分（${rep.taskTitle || '校園互助'}｜${rep.createdAt}）`
                                              : `Violation Penalty (${rep.taskTitle || 'Order'})`,
                                        })
                                      }
                                      className="px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-white/[0.1] border border-rose-300/80 dark:border-rose-500/40 text-[10px] font-bold text-rose-700 dark:text-rose-200 hover:bg-white cursor-pointer"
                                    >
                                      {lang === 'zh' ? '提出上訴' : 'Submit Appeal'}
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                            <span
                              className={`font-mono font-bold tabular-nums shrink-0 ${
                                isWaived
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {isWaived ? '+10' : '-10'}
                            </span>
                          </div>
                        );
                      })}

                      {visibleReviews.map((rev) => {
                        const isLowStar = rev.rating <= 3;
                        const revAppeal = reviewAppealByReviewId.get(rev.id);
                        const isWaived = Boolean(revAppeal?.appealRestored);
                        const revTime = formatTimestampDateTime(rev.createdAtMs);
                        const displayDelta =
                          rev.scoreDelta > 0
                            ? `+${rev.scoreDelta}`
                            : rev.scoreDelta < 0
                              ? `${rev.scoreDelta}`
                              : isLowStar
                                ? '-1'
                                : '+1';

                        return (
                          <div
                            key={rev.id}
                            className={`px-3.5 py-2.5 flex items-start justify-between gap-2 ${
                              isWaived ? 'bg-emerald-50/45 dark:bg-emerald-950/20' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {isLowStar
                                  ? lang === 'zh'
                                    ? `收到低星評價（★1～★3）｜${rev.taskTitle || rev.reviewerName}`
                                    : `Low Rating (★${rev.rating})｜${rev.taskTitle || rev.reviewerName}`
                                  : lang === 'zh'
                                    ? `獲得好評（★${rev.rating}）｜${rev.taskTitle || rev.reviewerName}`
                                    : `Positive Review (★${rev.rating})｜${rev.taskTitle || rev.reviewerName}`}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                ★ {rev.rating} · {rev.reviewerName}
                                {revTime ? ` · ${revTime}` : ''}
                              </p>
                              {isLowStar && (
                                <div className="pt-0.5">
                                  {isWaived ? (
                                    <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                      {lang === 'zh' ? '上訴核准已撤銷' : 'Appeal Approved'}
                                    </span>
                                  ) : revAppeal ? (
                                    <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                      {revAppeal.status === 'resolved'
                                        ? lang === 'zh'
                                          ? '評價上訴已結案'
                                          : 'Appeal Closed'
                                        : lang === 'zh'
                                          ? '評價上訴審核中'
                                          : 'Appeal Pending'}
                                    </span>
                                  ) : (
                                    onSubmitReviewAppeal && (
                                      <button
                                        type="button"
                                        onClick={() => openReviewAppealModal(rev)}
                                        className="px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-white/[0.1] border border-slate-300/80 dark:border-white/20 text-[10px] font-bold text-slate-800 dark:text-neutral-100 hover:bg-white cursor-pointer"
                                      >
                                        {lang === 'zh' ? '對此評價提出上訴' : 'Appeal Review'}
                                      </button>
                                    )
                                  )}
                                </div>
                              )}
                            </div>
                            <span
                              className={`font-mono font-bold tabular-nums shrink-0 ${
                                isWaived
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : isLowStar || rev.scoreDelta < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-900 dark:text-neutral-100'
                              }`}
                            >
                              {isWaived
                                ? `+${Math.max(1, Math.abs(rev.scoreDelta || 1))}`
                                : displayDelta}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              <div className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.04] text-[11px] text-slate-500 dark:text-neutral-400 space-y-1 leading-relaxed">
                <p>
                  {lang === 'zh'
                    ? '• 4–5 星好評：+1 分｜1–3 星低分評價：-1 分（可附截圖提出上訴）'
                    : '• 4–5★ review: +1 pt | 1–3★ review: -1 pt (appealable with screenshot)'}
                </p>
                <p>
                  {lang === 'zh'
                    ? '• 安全審查違規：每次獨立紀錄 -5 分｜管理員裁決違規：-10 分（皆可逐筆上訴）'
                    : '• Safety violation: -5 pts per event | Confirmed report: -10 pts (appealable)'}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Received Reviews Modal */}
      {showReviewsModal && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
          onClick={() => setShowReviewsModal(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[82vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between ${CHARCOAL_MODAL_HEADER}`}>
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                  {lang === 'zh' ? '互助評價紀錄' : 'Received Reviews'}
                </h3>
                {avgStarRating && (
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    ★ {avgStarRating}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowReviewsModal(false)}
                className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {receivedReviews.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-xs">
                  {lang === 'zh'
                    ? '尚無評價紀錄。完成校園互助並獲好評即可累積評價！'
                    : 'No reviews yet. Complete campus orders to earn reviews!'}
                </div>
              ) : (
                receivedReviews.map((rev) => {
                  const appealFb = myFeedbacks.find(
                    (f) => f.category === 'review_appeal' && f.reviewId === rev.id
                  );
                  return (
                    <ReceivedReviewCard
                      key={rev.id}
                      rev={rev}
                      appealFeedback={appealFb}
                      onOpenAppeal={onSubmitReviewAppeal ? openReviewAppealModal : undefined}
                      onPreviewPhoto={(url) => setPreviewReviewPhotoUrl(url)}
                      lang={lang}
                    />
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Individual Review / Penalty Appeal Modal (with Screenshot Evidence) */}
      {appealTarget && (
        <div
          className={`fixed inset-0 z-[65] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
          onClick={() => setAppealTarget(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[86vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between ${CHARCOAL_MODAL_HEADER}`}>
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50 truncate">
                  {appealTarget.mode === 'review'
                    ? lang === 'zh'
                      ? '對此評價提出上訴'
                      : 'Appeal Low-Star Review'
                    : lang === 'zh'
                      ? '提出信任扣分上訴'
                      : 'Appeal Trust Deduction'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAppealTarget(null)}
                className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitAppealForm} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-1.5">
                {appealTarget.mode === 'review' ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-neutral-50 truncate">
                        {appealTarget.review.taskTitle || appealTarget.review.reviewerName}
                      </span>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0">
                        ★ {appealTarget.review.rating} · {appealTarget.review.scoreDelta < 0 ? appealTarget.review.scoreDelta : -1}
                      </span>
                    </div>
                    {appealTarget.review.comment && (
                      <p className="text-[11px] text-slate-600 dark:text-neutral-300 leading-relaxed">
                        {appealTarget.review.comment}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-neutral-50">
                      {appealTarget.title}
                    </span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0">
                      -{appealTarget.points}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700 dark:text-neutral-200">
                  {lang === 'zh' ? '上訴說明（必填）' : 'Appeal Explanation (Required)'}
                </label>
                <textarea
                  rows={4}
                  maxLength={500}
                  required
                  value={appealExplanation}
                  onChange={(e) => setAppealExplanation(e.target.value)}
                  placeholder={
                    appealTarget.mode === 'review'
                      ? lang === 'zh'
                        ? '請說明實際履約過程、為何該評價與事實不符，管理員核實後將撤銷扣分並恢復信任分數...'
                        : 'Explain what happened and why this review deduction should be waived...'
                      : lang === 'zh'
                        ? '請說明為何該筆扣分屬誤判或請求人工覆核的原因...'
                        : 'Explain why this deduction should be reviewed by an admin...'
                  }
                  className="w-full rounded-2xl bg-white/65 dark:bg-white/[0.07] border border-white/80 dark:border-white/15 p-3 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-slate-700 dark:text-neutral-200">
                  {lang === 'zh' ? '佐證截圖（選填，建議附上對話或面交證明）' : 'Evidence Screenshot (Optional)'}
                </label>
                <input
                  ref={appealFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleAppealEvidenceFileChange(e)}
                />
                {appealEvidenceUrl ? (
                  <div className="relative inline-block rounded-2xl overflow-hidden border border-white/80 dark:border-white/15 bg-white/50 dark:bg-white/[0.06] p-1.5">
                    <img
                      src={appealEvidenceUrl}
                      alt="Appeal evidence"
                      className="max-h-40 rounded-xl object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setAppealEvidenceUrl('')}
                      aria-label={lang === 'zh' ? '移除截圖' : 'Remove screenshot'}
                      className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isProcessingAppealPhoto}
                    onClick={() => appealFileInputRef.current?.click()}
                    className="w-full py-3 rounded-2xl border border-dashed border-slate-300/90 dark:border-white/20 bg-white/45 dark:bg-white/[0.04] hover:bg-white/75 dark:hover:bg-white/[0.08] text-slate-700 dark:text-neutral-200 font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isProcessingAppealPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                    <span>
                      {isProcessingAppealPhoto
                        ? lang === 'zh'
                          ? '圖片壓縮中...'
                          : 'Processing...'
                        : lang === 'zh'
                          ? '上傳佐證截圖'
                          : 'Upload Screenshot'}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAppealTarget(null)}
                  className="flex-1 py-2.5 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 font-semibold text-slate-700 dark:text-neutral-200 hover:bg-white cursor-pointer"
                >
                  {lang === 'zh' ? '取消' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAppeal || isProcessingAppealPhoto}
                  className={`flex-1 py-2.5 px-4 rounded-full font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                >
                  {isSubmittingAppeal ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'zh' ? '送出上訴申請' : 'Submit Appeal'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {previewReviewPhotoUrl && (
        <div
          className={`fixed inset-0 z-[70] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
          onClick={() => setPreviewReviewPhotoUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewReviewPhotoUrl(null)}
            aria-label={lang === 'zh' ? '關閉圖片' : 'Close'}
            className="absolute top-[max(env(safe-area-inset-top),16px)] right-4 w-10 h-10 rounded-full bg-[#18191D]/80 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewReviewPhotoUrl}
            alt="Review photo"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
