import React, { useState } from 'react';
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
  formatPaymentMethodLabel,
  localizeReviewTag,
  isPostExpired,
  getLiveRemainingMinutes,
} from '../utils/formatters';
import {
  useAutoTranslateText,
  useAutoTranslateLocation,
  useAutoTranslateArray,
} from '../hooks/useAutoTranslate';
import {
  ShieldCheck,
  GraduationCap,
  Bell,
  CheckCircle2,
  CreditCard,
  LogOut,
  Clock,
  Plus,
  RotateCcw,
  ClipboardList,
  Pencil,
  Trash2,
  X,
  Check,
  Upload,
  Star,
  ShieldAlert,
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
  onOpenOrder?: (order: OrderItem) => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onRequestSexChange?: (requestedSex: BiologicalSex, reason: string) => Promise<void> | void;
  onOpenPwaGuide?: () => void;
  onAddTutorSkill: (skill: string) => void;
  onRemoveTutorSkill: (skill: string) => void;
  onAddFollowedTag: (tag: string) => void;
  onRemoveFollowedTag: (tag: string) => void;
  onAddReward: (postId: string, delta: number) => void;
  onExtendTime: (postId: string, minutes: number) => void;
  onRepublishPost: (postId: string) => void;
  onSelectPost: (post: PostItem) => void;
  onEditPost: (post: PostItem) => void;
  onDeletePost: (post: PostItem) => void;
  onOpenTranscriptVerify: () => void;
  onLogout: () => void;
  nowMs?: number;
  lang: Language;
}

type ProfileSubView = 'main' | 'my_tasks' | 'edit_profile' | 'settings';
type MyTasksTab = 'posted' | 'accepted' | 'history';

const PROGRAM_SUGGESTIONS = ['金融科技學程', '創意實驗室', '人工智慧微學程', '大數據分析學程'];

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
              className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-[10px] font-medium"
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

const MyPostCard: React.FC<{
  post: PostItem;
  onSelectPost: (post: PostItem) => void;
  onRepublishPost: (postId: string) => void;
  onAddReward: (postId: string, delta: number) => void;
  onExtendTime: (postId: string, minutes: number) => void;
  onEditPost: (post: PostItem) => void;
  onDeletePost: (post: PostItem) => void;
  nowMs: number;
  isPausedByReview?: boolean;
  lang: Language;
}> = ({
  post,
  onSelectPost,
  onRepublishPost,
  onAddReward,
  onExtendTime,
  onEditPost,
  onDeletePost,
  nowMs,
  isPausedByReview = false,
  lang,
}) => {
  const isClosed =
    post.status === 'completed' ||
    post.status === 'cancelled' ||
    post.status === 'closed';
  const isExpired =
    !isClosed && (isPostExpired(post, nowMs, isPausedByReview) || post.status === 'refunded');
  const liveMins = getLiveRemainingMinutes(post, nowMs);
  const displayTime = isPausedByReview
    ? lang === 'zh'
      ? '⏸️ 安全確認中'
      : '⏸️ Paused'
    : liveMins !== undefined
      ? formatRemainingMinutes(liveMins, lang)
      : post.timeRemainingText || post.expiresAt;
  const isQuotaCat = post.category === 'leftovers' || post.category === 'group_buy';
  const localizedLoc = useAutoTranslateLocation(post.locationName, lang, post.locationNameEn);
  const displayTitle = useAutoTranslateText(post.title, lang, post.titleEn);

  return (
    <div className="p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-2.5 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <div onClick={() => onSelectPost(post)} className="min-w-0 cursor-pointer group">
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                isPausedByReview
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                  : isExpired
                    ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    : isClosed
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                      : post.status === 'in_progress'
                        ? 'bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              }`}
            >
              {isPausedByReview
                ? lang === 'zh'
                  ? '安全確認中 · 暫停計時'
                  : 'Safety Check · Paused'
                : isExpired
                  ? lang === 'zh'
                    ? '已過期'
                    : 'Expired'
                  : isClosed
                    ? lang === 'zh'
                      ? '已額滿 / 結案'
                      : 'Closed'
                    : post.status === 'in_progress'
                      ? lang === 'zh'
                        ? '進行中'
                        : 'In Progress'
                      : lang === 'zh'
                        ? '大廳推流中'
                        : 'Live in Feed'}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{localizedLoc}</span>
            {isQuotaCat && post.totalQuota !== undefined && post.totalQuota > 1 && (
              <span className="text-[10px] font-mono bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded">
                {lang === 'zh'
                  ? `剩 ${post.remainingQuota}/${post.totalQuota} 份`
                  : `${post.remainingQuota}/${post.totalQuota} left`}
              </span>
            )}
          </div>
          <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs group-hover:underline line-clamp-1">
            {displayTitle}
          </h4>
        </div>

        <div className="text-right shrink-0">
          <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400 text-xs block tabular-nums">
            {post.rewardAmount === 0
              ? lang === 'zh'
                ? '免費'
                : 'Free'
              : `NT$ ${post.rewardAmount}`}
          </span>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center justify-end gap-0.5 mt-0.5 tabular-nums">
            <Clock className="w-3 h-3" />
            {displayTime}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
        <span className="text-[10px] text-slate-400 truncate">
          {formatPaymentMethodLabel(post.paymentMethod, lang)}
        </span>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {!isClosed && (
            <>
              {isExpired ? (
                <>
                  <button
                    type="button"
                    onClick={() => onRepublishPost(post.id)}
                    className="px-2.5 py-1.5 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{lang === 'zh' ? '重新上架' : 'Republish'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtendTime(post.id, 30)}
                    className="px-2 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-lg font-bold text-[11px] flex items-center gap-0.5 cursor-pointer transition-colors"
                  >
                    <Clock className="w-3 h-3" />
                    <span>+30m</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onAddReward(post.id, 10)}
                    className="px-2 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-lg font-bold text-[11px] flex items-center gap-0.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{lang === 'zh' ? 'NT$10 加價' : '+NT$10'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtendTime(post.id, 30)}
                    className="px-2 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-lg font-bold text-[11px] flex items-center gap-0.5 cursor-pointer transition-colors"
                  >
                    <Clock className="w-3 h-3" />
                    <span>+30m</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onEditPost(post)}
                className="px-2 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Pencil className="w-3 h-3" />
                <span>{lang === 'zh' ? '編輯' : 'Edit'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onDeletePost(post)}
            className="px-2 py-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>{lang === 'zh' ? '刪除' : 'Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const OrderSummaryRow: React.FC<{
  order: OrderItem;
  currentUserId: string;
  onSelect?: (order: OrderItem) => void;
  lang: Language;
}> = ({ order, currentUserId, onSelect, lang }) => {
  const isCreator = order.creatorUid === currentUserId;
  const displayTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const localizedLoc = useAutoTranslateLocation(
    order.taskLocation,
    lang,
    order.taskLocationEn
  );

  const isUnderReview = order.status === 'under_review';
  const statusText =
    order.status === 'completed'
      ? lang === 'zh'
        ? '已完成'
        : 'Completed'
      : order.status === 'cancelled'
        ? lang === 'zh'
          ? '已取消'
          : 'Cancelled'
        : order.status === 'terminated_violation'
          ? lang === 'zh'
            ? '已終止'
            : 'Terminated'
          : isUnderReview
            ? lang === 'zh'
              ? '安全確認中'
              : 'Safety Check'
            : order.status === 'pending_approval' || order.status === 'pending_confirm'
              ? lang === 'zh'
                ? '待確認'
                : 'Pending'
              : lang === 'zh'
                ? '進行中'
                : 'Active';

  return (
    <button
      type="button"
      onClick={() => onSelect?.(order)}
      className="w-full min-h-[64px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            {statusText}
          </span>
          <span>·</span>
          <span>
            {isCreator
              ? lang === 'zh'
                ? '我發布'
                : 'Creator'
              : lang === 'zh'
                ? '我接單'
                : 'Accepter'}
          </span>
          <span>·</span>
          <span className="truncate">{localizedLoc}</span>
        </div>
        <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
          {displayTitle}
        </h4>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        <span className="font-mono font-bold text-xs text-slate-700 dark:text-slate-200 tabular-nums">
          {order.taskPrice === 0 ? (lang === 'zh' ? '免費' : 'Free') : `NT$ ${order.taskPrice}`}
        </span>
        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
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
  isAdmin = false,
  pendingReportsCount = 0,
  unreadNotificationsCount = 0,
  underReviewTaskIds,
  myFeedbacksCount = 0,
  themePreference = 'system',
  onChangeThemePreference,
  onToggleLang,
  onOpenFeedbackSupport,
  onOpenNotifications,
  onOpenAdminReview,
  onOpenOrder,
  onUpdateProfile,
  onRequestSexChange,
  onOpenPwaGuide,
  onAddTutorSkill,
  onRemoveTutorSkill,
  onAddFollowedTag,
  onRemoveFollowedTag,
  onAddReward,
  onExtendTime,
  onRepublishPost,
  onSelectPost,
  onEditPost,
  onDeletePost,
  onOpenTranscriptVerify,
  onLogout,
  nowMs = Date.now(),
  lang,
}) => {
  const { isInstalled } = usePWAInstall();

  const [activeSubView, setActiveSubView] = useState<ProfileSubView>('main');
  const [activeTaskTab, setActiveTaskTab] = useState<MyTasksTab>('posted');
  const [showTrustScoreModal, setShowTrustScoreModal] = useState<boolean>(false);
  const [showReviewsModal, setShowReviewsModal] = useState<boolean>(false);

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

  // Partition orders & posts for My Tasks sub-view
  const activePostedTasks = myPosts.filter(
    (p) => p.status !== 'completed' && p.status !== 'cancelled'
  );
  const closedPostedTasks = myPosts.filter(
    (p) => p.status === 'completed' || p.status === 'cancelled'
  );
  const acceptedActiveOrders = orders.filter(
    (o) =>
      o.accepterUid === currentUser.id &&
      (o.status === 'pending_approval' ||
        o.status === 'pending_confirm' ||
        o.status === 'in_progress' ||
        o.status === 'under_review')
  );
  const historyOrders = orders
    .filter(
      (o) =>
        (o.creatorUid === currentUser.id || o.accepterUid === currentUser.id) &&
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

  // Sub-View Back Header
  const renderSubViewHeader = (title: string) => (
    <div className="flex items-center justify-between gap-2 pb-1">
      <button
        type="button"
        onClick={() => setActiveSubView('main')}
        className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>{lang === 'zh' ? '返回個人主頁' : 'Back to Profile'}</span>
      </button>
      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">{title}</h2>
    </div>
  );

  // SUB-VIEW 1: MY TASKS MANAGEMENT
  if (activeSubView === 'my_tasks') {
    return (
      <div className="space-y-4 pb-24 text-xs">
        {renderSubViewHeader(lang === 'zh' ? '我的任務管理' : 'My Tasks')}

        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl">
          {(
            [
              {
                id: 'posted' as const,
                label: lang === 'zh' ? `我發布的 (${activePostedTasks.length})` : `Posted (${activePostedTasks.length})`,
              },
              {
                id: 'accepted' as const,
                label: lang === 'zh' ? `我接單的 (${acceptedActiveOrders.length})` : `Claimed (${acceptedActiveOrders.length})`,
              },
              {
                id: 'history' as const,
                label:
                  lang === 'zh'
                    ? `歷史紀錄 (${historyOrders.length + closedPostedTasks.length})`
                    : `History (${historyOrders.length + closedPostedTasks.length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTaskTab(tab.id)}
              className={`min-h-[38px] rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                activeTaskTab === tab.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTaskTab === 'posted' && (
          <div className="space-y-3">
            {activePostedTasks.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-10 text-center text-slate-400 text-xs">
                {lang === 'zh' ? '目前沒有進行中或推流中的發布任務' : 'No active posted tasks.'}
              </div>
            ) : (
              activePostedTasks.map((post) => (
                <MyPostCard
                  key={post.id}
                  post={post}
                  onSelectPost={onSelectPost}
                  onRepublishPost={onRepublishPost}
                  onAddReward={onAddReward}
                  onExtendTime={onExtendTime}
                  onEditPost={onEditPost}
                  onDeletePost={onDeletePost}
                  nowMs={nowMs}
                  isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
                  lang={lang}
                />
              ))
            )}
          </div>
        )}

        {activeTaskTab === 'accepted' && (
          <div className="space-y-3">
            {acceptedActiveOrders.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-10 text-center text-slate-400 text-xs">
                {lang === 'zh' ? '目前沒有接單中的任務' : 'No active claimed orders.'}
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
                {acceptedActiveOrders.map((ord) => (
                  <OrderSummaryRow
                    key={ord.id}
                    order={ord}
                    currentUserId={currentUser.id}
                    onSelect={onOpenOrder}
                    lang={lang}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTaskTab === 'history' && (
          <div className="space-y-3">
            {historyOrders.length === 0 && closedPostedTasks.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-10 text-center text-slate-400 text-xs">
                {lang === 'zh' ? '尚無已結案或已取消的歷史紀錄' : 'No completed or cancelled history yet.'}
              </div>
            ) : (
              <>
                {historyOrders.length > 0 && (
                  <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
                    {historyOrders.map((ord) => (
                      <OrderSummaryRow
                        key={ord.id}
                        order={ord}
                        currentUserId={currentUser.id}
                        onSelect={onOpenOrder}
                        lang={lang}
                      />
                    ))}
                  </div>
                )}
                {closedPostedTasks.map((post) => (
                  <MyPostCard
                    key={post.id}
                    post={post}
                    onSelectPost={onSelectPost}
                    onRepublishPost={onRepublishPost}
                    onAddReward={onAddReward}
                    onExtendTime={onExtendTime}
                    onEditPost={onEditPost}
                    onDeletePost={onDeletePost}
                    nowMs={nowMs}
                    isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
                    lang={lang}
                  />
                ))}
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  // SUB-VIEW 2: EDIT PERSONAL PROFILE
  if (activeSubView === 'edit_profile') {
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
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1">
                <Lock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                <span>{lang === 'zh' ? '真實姓名（註冊後已鎖定）' : 'Real Name (Locked)'}</span>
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

          {/* Locked Biological Sex (Read-Only + Admin Change Request) */}
          <div className="p-3 bg-stone-100/90 dark:bg-slate-900/70 border border-stone-200 dark:border-slate-700 rounded-xl space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <div>
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 block">
                    {lang === 'zh' ? '生理性別（已鎖定）' : 'Biological Sex (Locked)'}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {lang === 'zh'
                      ? '為維護宿舍任務安全，不可自行更改'
                      : 'Locked for dorm safety; cannot be self-edited'}
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-stone-300 dark:border-slate-600 text-slate-900 dark:text-slate-100 font-bold text-xs">
                {currentUser.biologicalSex === 'male'
                  ? lang === 'zh'
                    ? '生理男'
                    : 'Biological Male'
                  : lang === 'zh'
                    ? '生理女'
                    : 'Biological Female'}
              </span>
            </div>

            {onRequestSexChange && (
              <button
                type="button"
                onClick={() => setShowSexChangeModal(true)}
                className="text-[11px] font-bold text-slate-700 dark:text-emerald-400 hover:text-slate-900 dark:hover:text-emerald-300 underline underline-offset-2 cursor-pointer"
              >
                {lang === 'zh' ? '申請變更（聯絡管理員）' : 'Request Change (Contact Admin)'}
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
                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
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
                          ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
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
                        : 'Enter double major (Enter or + to add)'
                    }
                    className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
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
                    className="px-2.5 py-1.5 bg-slate-900 dark:bg-emerald-600 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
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
                      lang === 'zh'
                        ? '輸入輔系名稱（按 Enter 或 + 可連續新增）'
                        : 'Enter minor (Enter or + to add)'
                    }
                    className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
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
                    className="px-2.5 py-1.5 bg-slate-900 dark:bg-emerald-600 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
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
                        lang === 'zh'
                          ? '輸入學分學程 / 微學程（按 Enter 或 + 可連續新增）'
                          : 'Enter program (Enter or + to add)'
                      }
                      className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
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
                      className="px-2.5 py-1.5 bg-slate-900 dark:bg-emerald-600 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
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
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-[11px]"
                    >
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                        {lang === 'zh' ? '[學程]' : '[Prog]'}
                      </span>
                      <span>{pg}</span>
                      <button
                        type="button"
                        onClick={() => setEditPrograms(editPrograms.filter((x) => x !== pg))}
                        className="text-emerald-700 dark:text-emerald-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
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
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'zh' ? '主要校區定位' : 'Primary Campus Zone'}
              </label>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'downhill', label: lang === 'zh' ? '山下' : 'Downhill' },
                  { id: 'uphill', label: lang === 'zh' ? '山上' : 'Uphill' },
                  { id: 'dorms', label: lang === 'zh' ? '舍區' : 'Dorms' },
                ].map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setEditZone(z.id as CampusZone)}
                    className={`py-2 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                      editZone === z.id
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 text-emerald-900 dark:text-emerald-300'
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
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
            />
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
              className="min-h-[40px] px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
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
                <GraduationCap className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{lang === 'zh' ? '輔導項目 / 專長能力' : 'Tutoring & Skills'}</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'zh'
                  ? '自由輸入專長項目，並可上傳修課證明截圖加強信任度'
                  : 'Add subjects or skills; upload transcript proof optionally'}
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
              className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={!newSkillText.trim()}
              className="px-3.5 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1 shrink-0"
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
                  className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-full text-[11px] font-medium"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{displayTutorSkills[idx] ?? sub}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveTutorSkill(sub)}
                    className="text-emerald-700 dark:text-emerald-300 hover:text-rose-600 dark:hover:text-rose-400 rounded-full p-0.5 cursor-pointer"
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
              <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-sm font-bold">{lang === 'zh' ? '我的追蹤標籤' : 'Followed Tags'}</h3>
            </div>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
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
                  ? '+ 新增標籤（如：#法學院便當、#女宿衛生棉）'
                  : '+ Add followed tag (e.g. #Leftovers)...'
              }
              className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
            <button
              type="submit"
              disabled={!newTagText.trim()}
              className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1 shrink-0"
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

        {/* Preferred Payment Methods */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-4 shadow-2xs space-y-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>{lang === 'zh' ? '偏好收付款方式' : 'Preferred Payment Methods'}</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {(currentUser.boundPaymentGateways.length > 0
              ? currentUser.boundPaymentGateways
              : ['cash_meetup']
            ).map((gate) => (
              <span
                key={gate}
                className="px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg font-mono font-semibold text-[11px]"
              >
                ✓{' '}
                {gate === 'line_pay'
                  ? 'Line Pay'
                  : gate === 'jko_pay'
                    ? lang === 'zh'
                      ? '街口支付'
                      : 'JKOPAY'
                    : gate === 'taiwan_pay'
                      ? lang === 'zh'
                        ? '台灣 Pay'
                        : 'Taiwan Pay'
                      : gate === 'cash_meetup'
                        ? lang === 'zh'
                          ? '面交現金'
                          : 'Cash'
                        : lang === 'zh'
                          ? '線下轉帳'
                          : 'Bank Transfer'}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-slate-400">
            {lang === 'zh'
              ? '採用面交現金或線下轉帳後雙方於聊天室確認，不儲存銀行或第三方金流密碼。'
              : 'Offline cash or bank transfer confirmed directly by both students in chat.'}
          </p>
        </div>

        {/* Biological Sex Change Request Modal */}
        {showSexChangeModal && (
          <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              onSubmit={handleSubmitSexChange}
              className={`relative rounded-3xl max-w-sm w-full p-5 space-y-4 overflow-hidden ${LIQUID_GLASS_CARD}`}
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

              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed bg-stone-100 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-xl p-3">
                {lang === 'zh'
                  ? '為維護宿區任務安全，生理性別一經註冊即鎖定。若註冊時誤選，請說明原因提交管理員人工覆核。'
                  : 'Biological sex is locked after registration for dorm safety. Submit a reason if you selected it by mistake.'}
              </p>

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
                      ? '例：首次建立資料時誤選，申請由管理員協助修正為生理男／生理女。'
                      : 'Explain why you need admin review...'
                  }
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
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
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-40 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingSexChange ? '...' : lang === 'zh' ? '送出申請' : 'Submit Request'}</span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </div>
    );
  }

  // SUB-VIEW 3: SYSTEM & DISPLAY SETTINGS
  if (activeSubView === 'settings') {
    return (
      <div className="space-y-4 pb-24 text-xs">
        {renderSubViewHeader(lang === 'zh' ? '系統與顯示設定' : 'System & Settings')}

        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
          {/* Theme Mode Selector */}
          {onChangeThemePreference && (
            <div className="p-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50">
                  {lang === 'zh' ? '外觀顯示模式' : 'Appearance'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'zh'
                    ? '預設跟隨裝置系統自動切換深色／淺色'
                    : 'Follows device OS appearance by default'}
                </p>
              </div>
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-1">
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
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{lang === 'zh' ? zh : en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ZH / EN Language Switcher */}
          {onToggleLang && (
            <div className="p-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0 flex items-center gap-2.5">
                <Languages className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50">
                    {lang === 'zh' ? '介面語言與自動翻譯' : 'Language & Translation'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {lang === 'zh'
                      ? '切換英文模式將自動翻譯任務與對話內容'
                      : 'English mode auto-translates tasks and chat messages'}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (lang !== 'zh') onToggleLang();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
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
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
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

          {/* PWA Install Row */}
          {onOpenPwaGuide && (
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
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
                  className="px-3 py-1.5 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-xl font-bold text-[11px] cursor-pointer shrink-0"
                >
                  {lang === 'zh' ? '安裝教學' : 'Install Guide'}
                </button>
              )}
            </div>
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
            {lang === 'zh'
              ? '登出帳號（返回政大學生登入驗證）'
              : 'Log Out (Return to NCCU Sign-In)'}
          </span>
        </button>
      </div>
    );
  }

  // MAIN VIEW: MINIMALIST NAMECARD + 4-ITEM MENU LIST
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

      {/* Admin Console Entry (ONLY visible for whitelisted Admin emails) */}
      {isAdmin && onOpenAdminReview && (
        <button
          type="button"
          onClick={onOpenAdminReview}
          className="w-full min-h-[56px] bg-slate-900 dark:bg-slate-800 border border-slate-800 dark:border-slate-700 text-white rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer shadow-2xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-xs font-bold truncate">
              {lang === 'zh' ? '🛡️ 案件審核後台' : '🛡️ Admin Review Console'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {pendingReportsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold tabular-nums">
                {pendingReportsCount}
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </div>
        </button>
      )}

      {/* Top: Minimalist Namecard */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-5 shadow-2xs space-y-5">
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
                className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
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
            <span className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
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
      </div>

      {/* Bottom: 4-Item Clean Menu List */}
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
                  ? `發布 ${activePostedTasks.length} · 接單 ${acceptedActiveOrders.length} · 歷史紀錄`
                  : `${activePostedTasks.length} posted · ${acceptedActiveOrders.length} claimed · History`}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
        </button>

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
                  ? '系級學籍、專長認證、追蹤標籤'
                  : 'Major, skills verification & followed tags'}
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
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate flex items-center gap-1.5">
                  <span>
                    {lang === 'zh' ? '💬 意見回饋與聯繫管理員' : '💬 Feedback & Support'}
                  </span>
                  {myFeedbacksCount > 0 && (
                    <span className="text-[11px] font-mono text-slate-400">
                      ({myFeedbacksCount})
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                  {lang === 'zh'
                    ? 'AI 客服即時解答 · 轉接政大圈圈管理員'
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
                  ? '深淺色模式、中英文切換、PWA 安裝、登出'
                  : 'Theme, language, PWA install & sign out'}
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
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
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
                  <span className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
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
                                ? 'text-emerald-700 dark:text-emerald-400'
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
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {lang === 'zh' ? '互助評價紀錄' : 'Received Reviews'}
                </h3>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {avgStarRating ? `★ ${avgStarRating} · ` : ''}
                  {receivedReviews.length}
                </span>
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
