import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import { GLASS_MODAL_BACKDROP, LIQUID_GLASS_CARD, SPRING_PHYSICS } from '../utils/glass';
import {
  UserProfile,
  Language,
  PostItem,
  OrderItem,
  CampusZone,
  ReviewItem,
  ReportItem,
  BiologicalSex,
  ThemePreference,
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
import {
  ShieldCheck,
  GraduationCap,
  Bell,
  CheckCircle2,
  CreditCard,
  LogOut,
  Clock,
  Plus,
  Minus,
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
  Shield,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ProfileViewProps {
  currentUser: UserProfile;
  myPosts: PostItem[];
  orders?: OrderItem[];
  receivedReviews: ReviewItem[];
  reportsAgainstMe?: ReportItem[];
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
  onSelectPost: (post: PostItem) => void;
  onEditPost?: (post: PostItem) => void;
  onDeletePost?: (post: PostItem) => void;
  onAdjustRemainingQuota?: (postId: string, nextRemaining: number) => Promise<void> | void;
  onShowToast?: (msg: string) => void;
  onOpenTranscriptVerify: () => void;
  onLogout: () => void;
  nowMs?: number;
  lang: Language;
}

type ProfileSubView = 'main' | 'my_tasks' | 'edit_profile' | 'settings';
type MyTasksTopTab = 'posted' | 'accepted' | 'completed';
type PostedSubTab = 'lobby' | 'closed' | 'expired';
type AcceptedSubTab = 'pending' | 'in_progress';
type CompletedSubTab = 'claimed' | 'posted';
type PermissionStatusState = 'granted' | 'denied' | 'prompt' | 'unsupported';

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

const ReceivedReviewCard: React.FC<{ rev: ReviewItem; lang: Language }> = ({ rev, lang }) => {
  const displayTaskTitle = useAutoTranslateText(rev.taskTitle, lang);
  const displayComment = useAutoTranslateText(rev.comment, lang);
  const displayTags = useAutoTranslateArray(
    rev.tags.map((tg) => localizeReviewTag(tg, lang)),
    lang
  );

  return (
    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 space-y-1.5">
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
              className="px-2 py-0.5 bg-sky-50/80 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-sky-400/30 rounded-full text-[10px] font-medium"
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
    </div>
  );
};

// Clean 5-Element Card for Order items (matches CleanTaskCard #12 & #33)
const CleanOrderCard: React.FC<{
  order: OrderItem;
  nowMs: number;
  onSelect?: (order: OrderItem) => void;
  lang: Language;
}> = ({ order, nowMs, onSelect, lang }) => {
  const displayTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const localizedLoc = useAutoTranslateLocation(
    order.taskLocation,
    lang,
    order.taskLocationEn
  );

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
              ? '審查中'
              : 'Review'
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
      className={`w-full text-left rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer active:scale-[0.99] shadow-2xs ${
        isEmergency
          ? 'bg-rose-50/45 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-900/60 hover:border-rose-300 dark:hover:border-rose-700'
          : 'bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 leading-snug line-clamp-2 min-w-0 flex-1">
          {displayTitle}
        </h3>
        <span
          className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
            order.taskPrice === 0
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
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
    </button>
  );
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  myPosts,
  orders = [],
  receivedReviews,
  reportsAgainstMe = [],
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
  onUpdateProfile,
  onRequestSexChange,
  onOpenPwaGuide,
  onAddTutorSkill,
  onRemoveTutorSkill,
  onAddFollowedTag,
  onRemoveFollowedTag,
  onSelectPost,
  onAdjustRemainingQuota,
  onShowToast,
  onOpenTranscriptVerify,
  onLogout,
  nowMs = Date.now(),
  lang,
}) => {
  const { isInstalled } = usePWAInstall();

  const [activeSubView, setActiveSubView] = useState<ProfileSubView>('main');
  const [myTasksTopTab, setMyTasksTopTab] = useState<MyTasksTopTab>('posted');
  const [postedSubTab, setPostedSubTab] = useState<PostedSubTab>('lobby');
  const [acceptedSubTab, setAcceptedSubTab] = useState<AcceptedSubTab>('pending');
  const [completedSubTab, setCompletedSubTab] = useState<CompletedSubTab>('claimed');
  const [showTrustScoreModal, setShowTrustScoreModal] = useState<boolean>(false);
  const [showReviewsModal, setShowReviewsModal] = useState<boolean>(false);
  const [showPermissionsModal, setShowPermissionsModal] = useState<boolean>(false);
  const [geoPermStatus, setGeoPermStatus] = useState<PermissionStatusState>('prompt');
  const [notifPermStatus, setNotifPermStatus] = useState<PermissionStatusState>('prompt');
  const [isRequestingGeo, setIsRequestingGeo] = useState<boolean>(false);
  const [isRequestingNotif, setIsRequestingNotif] = useState<boolean>(false);

  // Edit Profile form states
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

  // #7: Inspect live browser Geolocation & Notification permission states when modal opens
  useEffect(() => {
    if (!showPermissionsModal) return;

    if (typeof window !== 'undefined' && 'Notification' in window) {
      const p = Notification.permission;
      setNotifPermStatus(p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt');
    } else {
      setNotifPermStatus('unsupported');
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoPermStatus('unsupported');
      return;
    }

    let permStatusObj: PermissionStatus | null = null;
    let active = true;

    const queryGeoPerm = async () => {
      try {
        if (navigator.permissions?.query) {
          permStatusObj = await navigator.permissions.query({
            name: 'geolocation' as PermissionName,
          });
          if (!active) return;
          setGeoPermStatus(
            permStatusObj.state === 'granted'
              ? 'granted'
              : permStatusObj.state === 'denied'
                ? 'denied'
                : 'prompt'
          );
          permStatusObj.onchange = () => {
            if (!active || !permStatusObj) return;
            setGeoPermStatus(
              permStatusObj.state === 'granted'
                ? 'granted'
                : permStatusObj.state === 'denied'
                  ? 'denied'
                  : 'prompt'
            );
          };
        } else {
          setGeoPermStatus('prompt');
        }
      } catch {
        if (active) setGeoPermStatus('prompt');
      }
    };

    void queryGeoPerm();

    return () => {
      active = false;
      if (permStatusObj) {
        permStatusObj.onchange = null;
      }
    };
  }, [showPermissionsModal]);

  const handleRequestGeoPermission = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoPermStatus('unsupported');
      onShowToast?.(
        lang === 'zh'
          ? '目前瀏覽器不支援手機定位功能。'
          : 'Geolocation is not supported in this browser.'
      );
      return;
    }
    setIsRequestingGeo(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        setGeoPermStatus('granted');
        setIsRequestingGeo(false);
        onShowToast?.(
          lang === 'zh' ? '📍 已取得手機定位權限！' : '📍 Location permission granted!'
        );
      },
      (err) => {
        if (err.code === 1) {
          setGeoPermStatus('denied');
          onShowToast?.(
            lang === 'zh'
              ? '定位權限已被封鎖，請至系統／瀏覽器設定中手動開啟。'
              : 'Location permission blocked. Please enable it in browser settings.'
          );
        } else {
          onShowToast?.(
            lang === 'zh'
              ? '暫時無法取得 GPS 訊號，請確認定位服務已開啟。'
              : 'Unable to fetch GPS signal right now.'
          );
        }
        setIsRequestingGeo(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleRequestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermStatus('unsupported');
      onShowToast?.(
        lang === 'zh'
          ? 'iPhone Safari 需先「加到主畫面」後才能開啟推播通知。'
          : 'On iPhone Safari, add to Home Screen first to enable notifications.'
      );
      return;
    }
    setIsRequestingNotif(true);
    try {
      const result = await Notification.requestPermission();
      const mapped: PermissionStatusState =
        result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'prompt';
      setNotifPermStatus(mapped);
      onShowToast?.(
        mapped === 'granted'
          ? lang === 'zh'
            ? '🔔 已開啟手機通知權限！'
            : '🔔 Notification permission granted!'
          : mapped === 'denied'
            ? lang === 'zh'
              ? '通知權限已被封鎖，請至瀏覽器／系統設定手動開啟。'
              : 'Notification permission blocked in settings.'
            : lang === 'zh'
              ? '尚未授權通知權限。'
              : 'Notification permission not granted yet.'
      );
    } catch {
      onShowToast?.(
        lang === 'zh' ? '無法請求通知權限。' : 'Failed to request notification permission.'
      );
    } finally {
      setIsRequestingNotif(false);
    }
  };

  const handleOpenEditSubView = () => {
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

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNick = editNickname.trim() || currentUser.name;
    const cleanMajorGrade = editMajorGrade.trim() || editDepartment.trim() || '未填寫系級';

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
      bio: editBio.trim(),
      boundPaymentGateways:
        finalPaymentGateways.length > 0 ? finalPaymentGateways : ['cash_meetup'],
    });
    setActiveSubView('main');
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

  // Partition posts & orders for #31 / #32 3-tier My Tasks
  const isPostClosedStatus = (p: PostItem) =>
    p.status === 'completed' || p.status === 'cancelled' || p.status === 'closed';

  const postedLobbyPosts = myPosts.filter((p) => {
    const paused = Boolean(underReviewTaskIds?.has(p.id));
    return !isPostClosedStatus(p) && !isPostExpired(p, nowMs, paused) && p.status !== 'refunded';
  });

  const postedClosedPosts = myPosts.filter((p) => isPostClosedStatus(p));

  const postedExpiredPosts = myPosts.filter((p) => {
    const paused = Boolean(underReviewTaskIds?.has(p.id));
    return !isPostClosedStatus(p) && (isPostExpired(p, nowMs, paused) || p.status === 'refunded');
  });

  const acceptedPendingOrders = orders.filter(
    (o) =>
      o.accepterUid === currentUser.id &&
      (o.status === 'pending_approval' || o.status === 'pending_confirm')
  );

  const acceptedInProgressOrders = orders.filter(
    (o) =>
      o.accepterUid === currentUser.id &&
      (o.status === 'in_progress' ||
        o.status === 'under_review' ||
        o.status === 'reported')
  );

  const completedClaimedOrders = orders
    .filter(
      (o) =>
        o.accepterUid === currentUser.id &&
        (o.status === 'completed' ||
          o.status === 'cancelled' ||
          o.status === 'terminated_violation')
    )
    .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));

  const completedPostedOrders = orders
    .filter(
      (o) =>
        o.creatorUid === currentUser.id &&
        (o.status === 'completed' ||
          o.status === 'cancelled' ||
          o.status === 'terminated_violation')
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
          : postedExpiredPosts;

    const displayedAccepted =
      acceptedSubTab === 'pending' ? acceptedPendingOrders : acceptedInProgressOrders;

    const displayedCompleted =
      completedSubTab === 'claimed' ? completedClaimedOrders : completedPostedOrders;

    return (
      <div className="space-y-3.5 pb-24 text-xs">
        {renderSubViewHeader(lang === 'zh' ? '我的任務管理' : 'My Tasks')}

        {/* Level 1: 100%-Width 3-Tab Segmented Bar */}
        <div className="w-full grid grid-cols-3 gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 rounded-2xl">
          {(
            [
              { id: 'posted' as const, label: lang === 'zh' ? '我發佈的' : 'Posted' },
              { id: 'accepted' as const, label: lang === 'zh' ? '我接單的' : 'Claimed' },
              { id: 'completed' as const, label: lang === 'zh' ? '已完成' : 'Completed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMyTasksTopTab(tab.id)}
              className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                myTasksTopTab === tab.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Level 2 Sub-Bars (100%-Width, whitespace-nowrap) */}
        {myTasksTopTab === 'posted' && (
          <div className="w-full grid grid-cols-3 gap-1 p-1 bg-stone-100 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 rounded-xl">
            {(
              [
                { id: 'lobby' as const, label: lang === 'zh' ? '大廳' : 'Lobby' },
                { id: 'closed' as const, label: lang === 'zh' ? '結案' : 'Closed' },
                { id: 'expired' as const, label: lang === 'zh' ? '過期' : 'Expired' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setPostedSubTab(sub.id)}
                className={`min-h-[32px] px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  postedSubTab === sub.id
                    ? 'bg-sky-500 text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {myTasksTopTab === 'accepted' && (
          <div className="w-full grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 rounded-xl">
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
                className={`min-h-[32px] px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  acceptedSubTab === sub.id
                    ? 'bg-sky-500 text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {myTasksTopTab === 'completed' && (
          <div className="w-full grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 rounded-xl">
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
                className={`min-h-[32px] px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  completedSubTab === sub.id
                    ? 'bg-sky-500 text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {/* Clean 5-Element Card List (#33) + Inline Remaining Quota Stepper (#12) */}
        {myTasksTopTab === 'posted' && (
          <div className="space-y-3">
            {displayedPosted.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-10 text-center text-slate-400 text-xs">
                {lang === 'zh' ? '此分類目前沒有任務' : 'No tasks in this category.'}
              </div>
            ) : (
              displayedPosted.map((post) => {
                const canAdjustQuota =
                  Boolean(onAdjustRemainingQuota) &&
                  (postedSubTab === 'lobby' || postedSubTab === 'closed') &&
                  (post.status === 'open' || post.status === 'closed') &&
                  post.category !== 'emergency' &&
                  post.category !== 'lost_found';
                const currentRem = post.remainingQuota ?? (post.status === 'closed' ? 0 : 1);
                const currentTotal = Math.max(post.totalQuota ?? 1, currentRem);

                return (
                  <div key={post.id} className="space-y-1.5">
                    <CleanTaskCard
                      post={post}
                      currentUser={currentUser}
                      nowMs={nowMs}
                      onClick={() => onSelectPost(post)}
                      isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
                      lang={lang}
                    />
                    {canAdjustQuota && (
                      <div className="px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-800/85 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
                          <span>{lang === 'zh' ? '✏️ 調整剩餘數量' : '✏️ Adjust Quota'}</span>
                          <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                            ({currentRem}/{currentTotal})
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={currentRem <= 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              void onAdjustRemainingQuota?.(post.id, Math.max(0, currentRem - 1));
                            }}
                            aria-label={lang === 'zh' ? '減少剩餘數量' : 'Decrease quota'}
                            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[44px] text-center font-mono text-xs font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                            {currentRem}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onAdjustRemainingQuota?.(post.id, currentRem + 1);
                            }}
                            aria-label={lang === 'zh' ? '增加剩餘數量' : 'Increase quota'}
                            className="w-7 h-7 rounded-lg border border-sky-200 dark:border-sky-400/30 bg-sky-50/80 dark:bg-sky-500/20 hover:bg-sky-100 dark:hover:bg-sky-500/30 flex items-center justify-center text-sky-700 dark:text-sky-300 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {myTasksTopTab === 'accepted' && (
          <div className="space-y-3">
            {displayedAccepted.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-10 text-center text-slate-400 text-xs">
                {lang === 'zh' ? '此分類目前沒有接單紀錄' : 'No claimed orders in this category.'}
              </div>
            ) : (
              displayedAccepted.map((ord) => (
                <CleanOrderCard
                  key={ord.id}
                  order={ord}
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
              <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-10 text-center text-slate-400 text-xs">
                {lang === 'zh' ? '尚無已完成的歷史紀錄' : 'No completed history yet.'}
              </div>
            ) : (
              displayedCompleted.map((ord) => (
                <CleanOrderCard
                  key={ord.id}
                  order={ord}
                  nowMs={nowMs}
                  onSelect={onOpenOrder}
                  lang={lang}
                />
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // SUB-VIEW 2: EDIT PERSONAL PROFILE
  if (activeSubView === 'edit_profile') {
    const customGateways = editPaymentGateways.filter(
      (g) => !PAYMENT_GATEWAY_PRESETS.some((p) => p.id === g)
    );

    return (
      <div className="space-y-4 pb-24 text-xs">
        {renderSubViewHeader(lang === 'zh' ? '編輯個人資料' : 'Edit Profile')}

        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'zh' ? '暱稱 (公開顯示)' : 'Nickname (Public)'}
              </label>
              <input
                type="text"
                required
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                placeholder={lang === 'zh' ? '輸入校園暱稱' : 'Enter nickname'}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1">
                <Lock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                <span>{lang === 'zh' ? '真實姓名（已鎖定）' : 'Real Name (Locked)'}</span>
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={currentUser.realName || currentUser.nickname}
                className="w-full bg-stone-100 dark:bg-slate-900/50 border border-stone-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Concise Locked Biological Sex (#34) */}
          <div className="p-3 bg-stone-100/90 dark:bg-slate-900/70 border border-stone-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {lang === 'zh' ? '生理性別（已鎖定）' : 'Biological Sex (Locked)'}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-stone-300 dark:border-slate-600 text-slate-900 dark:text-slate-100 font-bold text-[11px]">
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
                className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 underline underline-offset-2 cursor-pointer"
              >
                {lang === 'zh' ? '申請變更' : 'Request Change'}
              </button>
            )}
          </div>

          {/* Academic Background Editing */}
          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-700 space-y-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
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
                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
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
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-sky-500 text-white border-sky-500 dark:border-sky-400'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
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
                    className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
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
                    className="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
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
                    className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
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
                    className="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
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
                      className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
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
                      className="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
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
                        className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-[10px] cursor-pointer"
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
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px]"
                    >
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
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
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px]"
                    >
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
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
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50/80 dark:bg-sky-500/20 border border-sky-200/70 dark:border-sky-400/30 text-sky-800 dark:text-sky-200 text-[11px]"
                    >
                      <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold">
                        {lang === 'zh' ? '[學程]' : '[Prog]'}
                      </span>
                      <span>{pg}</span>
                      <button
                        type="button"
                        onClick={() => setEditPrograms(editPrograms.filter((x) => x !== pg))}
                        className="text-sky-600 dark:text-sky-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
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
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'zh' ? '常駐活動區域' : 'Frequent Area'}
              </label>
              <input
                type="text"
                value={editDormLocation}
                onChange={(e) => setEditDormLocation(e.target.value)}
                placeholder={lang === 'zh' ? '例如：莊敬外舍、總圖、自強十舍' : 'e.g. Main Library'}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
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
                    className={`py-2 rounded-xl border text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      editZone === z.id
                        ? 'bg-sky-50/80 dark:bg-sky-500/20 border-sky-400 dark:border-sky-400/50 text-sky-700 dark:text-sky-300'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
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
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
            />
          </div>

          {/* #35: Editable Preferred Payment Methods + Custom Addable */}
          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
              <CreditCard className="w-4 h-4 text-sky-600 dark:text-sky-400" />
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
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
                      selected
                        ? 'bg-sky-500 text-white border-sky-500 dark:border-sky-400'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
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
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-500 text-white text-[11px] font-semibold"
                >
                  <span>{formatGatewayDisplay(cg, lang)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (editPaymentGateways.length > 1) {
                        setEditPaymentGateways(editPaymentGateways.filter((x) => x !== cg));
                      }
                    }}
                    className="text-sky-100 hover:text-white cursor-pointer"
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
                className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
              <button
                type="button"
                disabled={!customPaymentInput.trim()}
                onClick={handleAddCustomPaymentGateway}
                className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
              >
                {lang === 'zh' ? '+ 新增' : '+ Add'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveSubView('main')}
              className="min-h-[40px] px-4 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold cursor-pointer"
            >
              {lang === 'zh' ? '取消' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '儲存個人資料' : 'Save Profile'}</span>
            </button>
          </div>
        </form>

        {/* Tutoring & Skills */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-4 shadow-2xs space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>{lang === 'zh' ? '輔導項目 / 專長能力' : 'Tutoring & Skills'}</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'zh'
                  ? '可上傳修課證明截圖加強信任度'
                  : 'Upload transcript proof optionally'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTranscriptVerify}
              className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 rounded-xl font-bold cursor-pointer shrink-0 text-[11px] flex items-center gap-1 border border-slate-200 dark:border-slate-600"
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
              className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
            />
            <button
              type="submit"
              disabled={!newSkillText.trim()}
              className="px-3.5 py-2 bg-sky-500 hover:bg-sky-600 dark:hover:bg-sky-400 disabled:opacity-40 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '新增' : 'Add'}</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {currentUser.canTutorSubjects.length === 0 ? (
              <span className="text-[11px] text-slate-400">
                {lang === 'zh' ? '尚未新增專長或輔導項目' : 'No skills added yet.'}
              </span>
            ) : (
              currentUser.canTutorSubjects.map((sub, idx) => (
                <span
                  key={sub}
                  className="inline-flex items-center gap-1.5 bg-sky-50/80 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-200/70 dark:border-sky-400/30 px-2.5 py-1 rounded-full text-[11px] font-medium"
                >
                  <CheckCircle2 className="w-3 h-3 text-sky-500 dark:text-sky-400 shrink-0" />
                  <span>{displayTutorSkills[idx] ?? sub}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveTutorSkill(sub)}
                    className="text-sky-600 dark:text-sky-300 hover:text-rose-600 dark:hover:text-rose-400 rounded-full p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Followed Tags */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-slate-900 dark:text-slate-50">
              <Bell className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-bold">{lang === 'zh' ? '我的追蹤標籤' : 'Followed Tags'}</h3>
            </div>
            <span className="text-[10px] text-sky-600 dark:text-sky-400 font-medium">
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
              className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
            <button
              type="submit"
              disabled={!newTagText.trim()}
              className="px-3.5 py-2 bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '追蹤' : 'Follow'}</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {currentUser.subscribedTags.length === 0 ? (
              <span className="text-[11px] text-slate-400">
                {lang === 'zh' ? '尚未追蹤任何標籤' : 'No followed tags yet.'}
              </span>
            ) : (
              currentUser.subscribedTags.map((tag, idx) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 bg-slate-900 dark:bg-slate-700 text-white pl-3 pr-1.5 py-1 rounded-full text-[11px] font-mono font-medium"
                >
                  <span>{displayFollowedTags[idx] ?? tag}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveFollowedTag(tag)}
                    className="p-0.5 rounded-full text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Biological Sex Change Request Modal */}
        {showSexChangeModal && (
          <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              onSubmit={handleSubmitSexChange}
              className={`relative rounded-3xl max-w-sm w-full px-5 pb-5 pt-[max(env(safe-area-inset-top),20px)] sm:pt-5 space-y-4 overflow-hidden ${LIQUID_GLASS_CARD}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  <span>{lang === 'zh' ? '申請變更生理性別' : 'Request Biological Sex Change'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSexChangeModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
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
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSexChangeModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  {lang === 'zh' ? '取消' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSexChange || !sexChangeReason.trim()}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 dark:hover:bg-sky-400 disabled:opacity-40 text-white font-bold flex items-center gap-1.5 cursor-pointer"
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

        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
          {/* Theme Mode Selector */}
          {onChangeThemePreference && (
            <div className="p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50">
                {lang === 'zh' ? '外觀顯示模式' : 'Appearance'}
              </h3>
              <div className="w-full grid grid-cols-3 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-1">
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
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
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
              <div className="w-full grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (lang !== 'zh') onToggleLang();
                  }}
                  className={`py-2 px-3 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    lang === 'zh'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  繁體中文
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (lang !== 'en') onToggleLang();
                  }}
                  className={`py-2 px-3 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    lang === 'en'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          )}

          {/* #7: Device Permissions Management Row */}
          <button
            type="button"
            onClick={() => setShowPermissionsModal(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                  {lang === 'zh' ? '🔐 裝置權限設定' : '🔐 Device Permissions'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {lang === 'zh'
                    ? '檢視與手動開啟手機定位及推播通知權限'
                    : 'Manage location & push notification permissions'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {/* PWA Install Row */}
          {onOpenPwaGuide && (
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                    {lang === 'zh' ? '加到手機／iPad 主畫面' : 'Add to Home Screen'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {isInstalled
                      ? lang === 'zh'
                        ? '已安裝為獨立桌面 App'
                        : 'Installed as standalone PWA'
                      : lang === 'zh'
                        ? '獲得全螢幕快速開啟體驗'
                        : 'Install standalone app on iOS / Android'}
                  </p>
                </div>
              </div>
              {!isInstalled && (
                <button
                  type="button"
                  onClick={onOpenPwaGuide}
                  className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 dark:hover:bg-sky-400 text-white rounded-xl font-bold text-[11px] cursor-pointer shrink-0"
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
                <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                    {lang === 'zh'
                      ? '🎓 開啟新手體驗模式（重置教學提示）'
                      : '🎓 Replay Onboarding & Contextual Tips'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {lang === 'zh'
                      ? '重新顯示 3 頁核心導覽並重置各頁面首次教學卡'
                      : 'Replay the 3-step feature tour & reset page tips'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          )}
        </div>

        {/* Log Out */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-700 dark:text-rose-300 rounded-2xl font-bold text-xs transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>
            {lang === 'zh' ? '登出帳號' : 'Log Out'}
          </span>
        </button>

        {/* #7: Device Permissions Liquid Glass Modal */}
        {showPermissionsModal && (
          <div
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
            onClick={() => setShowPermissionsModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              onClick={(e) => e.stopPropagation()}
              className={`relative rounded-3xl max-w-md w-full overflow-hidden text-xs flex flex-col ${LIQUID_GLASS_CARD}`}
            >
              <div className="px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 border-b border-slate-200/70 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {lang === 'zh' ? '🔐 裝置權限設定' : '🔐 Device Permissions'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPermissionsModal(false)}
                  aria-label={lang === 'zh' ? '關閉' : 'Close'}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[72vh] overflow-y-auto">
                {/* Step 1: iPhone Safari PWA Prerequisite */}
                <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-700/60 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      {lang === 'zh'
                        ? '⚠️ iPhone 重要前提（步驟 1）'
                        : '⚠️ iPhone Prerequisite (Step 1)'}
                    </span>
                    {!isInstalled && onOpenPwaGuide && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowPermissionsModal(false);
                          onOpenPwaGuide();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white font-bold text-[10px] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {lang === 'zh' ? '圖文安裝教學' : 'Install Guide'}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-amber-900/90 dark:text-amber-100/90 leading-relaxed">
                    {lang === 'zh'
                      ? '若您使用 iPhone Safari，請務必先點擊下方「分享 ⬆️」→「加入主畫面」，並從「桌面圖示」開啟 App 後才能請求通知權限。'
                      : 'On iPhone Safari, tap Share ⬆️ -> "Add to Home Screen" first, then open the App from your Home Screen icon to enable push notifications.'}
                  </p>
                </div>

                {/* Step 2: One-Tap Permission Requests */}
                <div className="space-y-3">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    {lang === 'zh' ? '步驟 2（一鍵授權）' : 'Step 2 (One-Tap Authorization)'}
                  </div>

                  {(['geo', 'notif'] as const).map((itemKey) => {
                    const isGeo = itemKey === 'geo';
                    const status = isGeo ? geoPermStatus : notifPermStatus;
                    const statusLabel =
                      status === 'granted'
                        ? lang === 'zh'
                          ? '已開啟'
                          : 'Enabled'
                        : status === 'denied'
                          ? lang === 'zh'
                            ? '已被系統封鎖，請至手機設定開啟'
                            : 'Blocked — open Device Settings'
                          : status === 'unsupported'
                            ? lang === 'zh'
                              ? '尚未開啟（請先加入主畫面）'
                              : 'Not Enabled (Add to Home Screen)'
                            : lang === 'zh'
                              ? '尚未開啟'
                              : 'Not Enabled';

                    const badgeClass =
                      status === 'granted'
                        ? 'bg-sky-50/80 dark:bg-sky-500/20 border-sky-200/70 dark:border-sky-400/30 text-sky-700 dark:text-sky-300'
                        : status === 'denied'
                          ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300';

                    return (
                      <div
                        key={itemKey}
                        className="p-3.5 rounded-2xl bg-white/75 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
                              {isGeo ? (
                                <MapPin className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                              ) : (
                                <Bell className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                              )}
                              <span>
                                {isGeo
                                  ? lang === 'zh'
                                    ? '手機定位服務 (GPS)'
                                    : 'Device Location (GPS)'
                                  : lang === 'zh'
                                    ? '手機推播通知'
                                    : 'Push Notifications'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                              {isGeo
                                ? lang === 'zh'
                                  ? '用於「地點分頁」距離排序與校園地圖定位。'
                                  : 'Used for nearby task distance sorting & campus map.'
                                : lang === 'zh'
                                  ? '即時接收私訊、新接單申請、追蹤標籤與任務倒數通知。'
                                  : 'Receive live DM, application, tag & reminder alerts.'}
                            </p>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold shrink-0 max-w-[155px] text-right leading-tight ${badgeClass}`}
                          >
                            {statusLabel}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isGeo ? isRequestingGeo : isRequestingNotif}
                          onClick={() => {
                            if (isGeo) {
                              handleRequestGeoPermission();
                            } else {
                              void handleRequestNotifPermission();
                            }
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 dark:hover:bg-sky-400 disabled:opacity-50 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <span>
                            {isGeo
                              ? isRequestingGeo
                                ? lang === 'zh'
                                  ? '請求定位授權中...'
                                  : 'Requesting...'
                                : lang === 'zh'
                                  ? '📍 請求手機定位權限'
                                  : '📍 Request Location Permission'
                              : isRequestingNotif
                                ? lang === 'zh'
                                  ? '請求通知授權中...'
                                  : 'Requesting...'
                                : lang === 'zh'
                                  ? '🔔 請求手機通知權限'
                                  : '🔔 Request Notification Permission'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="px-5 pb-4">
                <button
                  type="button"
                  onClick={() => setShowPermissionsModal(false)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold cursor-pointer"
                >
                  {lang === 'zh' ? '關閉' : 'Close'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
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
          className="w-full min-h-[52px] bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-950 dark:text-rose-100 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold text-xs truncate">
              {lang === 'zh'
                ? `您有 ${unreadNotificationsCount} 則未讀系統通知`
                : `${unreadNotificationsCount} unread system notification(s)`}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-rose-500 shrink-0" />
        </button>
      )}

      {/* Top: Minimalist Namecard */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={currentUser.avatar}
            alt={currentUser.nickname || currentUser.name}
            className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                {currentUser.nickname || currentUser.name}
              </h2>
              <ShieldCheck
                className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0"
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
        <div className="pt-4 border-t border-slate-100 dark:border-slate-700/80 grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-700/80 text-center">
          <button
            type="button"
            onClick={() => setShowTrustScoreModal(true)}
            className="py-1 px-1 flex flex-col items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700/40 rounded-xl transition-colors cursor-pointer"
          >
            <span className="text-xl font-bold font-mono text-sky-600 dark:text-sky-400 tabular-nums">
              {currentUser.trustScore}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'zh' ? '信任指數' : 'Trust Score'}</span>
              <ChevronRight className="w-3 h-3 opacity-60" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowReviewsModal(true)}
            className="py-1 px-1 flex flex-col items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700/40 rounded-xl transition-colors cursor-pointer"
          >
            <span className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
              {avgStarRating ? `★ ${avgStarRating}` : '—'}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'zh' ? '平均星等' : 'Avg Rating'}</span>
              <ChevronRight className="w-3 h-3 opacity-60" />
            </span>
          </button>

          <div className="py-1 px-1 flex flex-col items-center justify-center">
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-50 tabular-nums">
              {currentUser.helpCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'zh' ? '互助次數' : 'Help Count'}
            </span>
          </div>
        </div>

        {/* #27: Accumulated Mutual-Aid Income Banner */}
        <div className="px-3.5 py-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-500/15 border border-sky-200/70 dark:border-sky-400/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sky-900 dark:text-sky-200 font-semibold">
            <Wallet className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>{lang === 'zh' ? '💰 累計互助收益' : '💰 Earned Income'}</span>
          </div>
          <span className="font-mono text-sm font-bold text-sky-700 dark:text-sky-300 tabular-nums">
            NT$ {totalEarnedIncome.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Bottom: Clean Menu List */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveSubView('my_tasks')}
          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                {lang === 'zh' ? '📋 我的任務管理' : '📋 My Tasks'}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                {lang === 'zh'
                  ? '查看我發佈、接單與已完成的任務'
                  : 'Manage posted, claimed & completed tasks'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
        </button>

        {/* #40: Personal Task Calendar */}
        {onOpenCalendar && (
          <button
            type="button"
            onClick={onOpenCalendar}
            className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                  {lang === 'zh' ? '📅 我的任務行事曆' : '📅 My Task Calendar'}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                  {lang === 'zh'
                    ? '時間軸清單與月曆排程檢視'
                    : 'Agenda timeline & monthly schedule view'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={handleOpenEditSubView}
          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <Pencil className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                {lang === 'zh' ? '✏️ 編輯個人資料' : '✏️ Edit Profile'}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                {lang === 'zh'
                  ? '系級學籍、收付款方式、專長與標籤'
                  : 'Major, payment methods, skills & tags'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
        </button>

        {onOpenFeedbackSupport && (
          <button
            type="button"
            onClick={onOpenFeedbackSupport}
            className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-50/80 dark:bg-sky-500/20 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                  {lang === 'zh' ? '💬 意見回饋與聯繫管理員' : '💬 Feedback & Support'}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                  {lang === 'zh'
                    ? 'AI 客服即時解答 · 轉接管理員'
                    : 'AI instant Q&A · Direct message to admin'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSubView('settings')}
          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                {lang === 'zh' ? '⚙️ 系統與顯示設定' : '⚙️ System & Settings'}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                {lang === 'zh'
                  ? '深淺色、中英文、新手體驗模式、登出'
                  : 'Theme, language, onboarding tour & log out'}
              </div>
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
            className={`relative rounded-3xl max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[82vh] ${LIQUID_GLASS_CARD}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {lang === 'zh' ? '信任指數明細' : 'Trust Score Breakdown'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTrustScoreModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-4 rounded-2xl bg-stone-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    {lang === 'zh' ? '目前信任指數' : 'Current Trust Score'}
                  </span>
                  <span className="text-2xl font-bold font-mono text-sky-600 dark:text-sky-400 tabular-nums">
                    {currentUser.trustScore} / 100
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 text-right">
                  {lang === 'zh' ? '初始基準：90 分' : 'Baseline: 90 pts'}
                </span>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'zh' ? '分數變動紀錄' : 'Score History'}
                </h4>

                {receivedReviews.filter((r) => r.scoreDelta !== 0).length === 0 &&
                reportsAgainstMe.length === 0 ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 py-4 text-center bg-slate-50 dark:bg-slate-900/50 rounded-xl">
                    {lang === 'zh'
                      ? '目前維持初始 90 分，尚無加減分紀錄。'
                      : 'Currently at baseline 90 with no score changes yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-700/70 border border-slate-200/80 dark:border-slate-700 rounded-xl overflow-hidden">
                    {reportsAgainstMe.map((rep) => (
                      <div
                        key={rep.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-rose-50/50 dark:bg-rose-950/30"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-rose-700 dark:text-rose-300 truncate">
                            {rep.taskTitle || (lang === 'zh' ? '違規裁決扣分' : 'Violation Penalty')}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {rep.createdAt}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                          -10
                        </span>
                      </div>
                    ))}

                    {receivedReviews
                      .filter((r) => r.scoreDelta !== 0)
                      .map((rev) => (
                        <div
                          key={rev.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {rev.taskTitle || rev.reviewerName}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              ★ {rev.rating} · {rev.reviewerName}
                            </p>
                          </div>
                          <span
                            className={`font-mono font-bold tabular-nums shrink-0 ${
                              rev.scoreDelta > 0
                                ? 'text-sky-600 dark:text-sky-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {rev.scoreDelta > 0 ? `+${rev.scoreDelta}` : rev.scoreDelta}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-[11px] text-slate-500 dark:text-slate-400 space-y-1 leading-relaxed">
                <p>
                  {lang === 'zh'
                    ? '• 4–5 星好評：一般任務 +1 分，緊急／剩食／免費互助 +2 分'
                    : '• 4–5★ review: +1 pt (+2 pts for SOS/Leftovers/Free Aid)'}
                </p>
                <p>
                  {lang === 'zh'
                    ? '• 1–2 星負評：-3 分 · 違規裁決成立：-10 分（最高上限 100 分）'
                    : '• 1–2★ review: -3 pts · Confirmed violation: -10 pts (cap 100)'}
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
            className={`relative rounded-3xl max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[82vh] ${LIQUID_GLASS_CARD}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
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
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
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
                receivedReviews.map((rev) => (
                  <ReceivedReviewCard key={rev.id} rev={rev} lang={lang} />
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
