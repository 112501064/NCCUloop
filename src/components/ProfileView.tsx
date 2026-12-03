import React, { useState } from 'react';
import {
  UserProfile,
  Language,
  PostItem,
  CampusZone,
  ReviewItem,
  BiologicalSex,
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
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ProfileViewProps {
  currentUser: UserProfile;
  myPosts: PostItem[];
  receivedReviews: ReviewItem[];
  isAdmin?: boolean;
  pendingReportsCount?: number;
  unreadNotificationsCount?: number;
  underReviewTaskIds?: Set<string>;
  onOpenNotifications?: () => void;
  onOpenAdminReview?: () => void;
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

const PROGRAM_SUGGESTIONS = ['金融科技學程', '創意實驗室', '人工智慧微學程', '大數據分析學程'];

const ReceivedReviewCard: React.FC<{ rev: ReviewItem; lang: Language }> = ({ rev, lang }) => {
  const displayTaskTitle = useAutoTranslateText(rev.taskTitle, lang);
  const displayComment = useAutoTranslateText(rev.comment, lang);
  const displayTags = useAutoTranslateArray(
    rev.tags.map((tg) => localizeReviewTag(tg, lang)),
    lang
  );

  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-slate-900 truncate">{rev.reviewerName}</span>
          {displayTaskTitle && (
            <span className="text-[10px] text-slate-500 truncate max-w-[160px]">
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
              className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-[10px] font-medium"
            >
              {tg}
            </span>
          ))}
        </div>
      )}

      {displayComment && (
        <p className="text-[11px] text-slate-700 leading-relaxed">{displayComment}</p>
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
    <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div onClick={() => onSelectPost(post)} className="min-w-0 cursor-pointer group">
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                isPausedByReview
                  ? 'bg-slate-200 text-slate-800'
                  : isExpired
                    ? 'bg-slate-200 text-slate-600'
                    : isClosed
                      ? 'bg-emerald-100 text-emerald-800'
                      : post.status === 'in_progress'
                        ? 'bg-sky-100 text-sky-800'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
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
            <span className="text-[11px] text-slate-500">{localizedLoc}</span>
            {isQuotaCat && post.totalQuota !== undefined && post.totalQuota > 1 && (
              <span className="text-[10px] font-mono bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                {lang === 'zh'
                  ? `剩 ${post.remainingQuota}/${post.totalQuota} 份`
                  : `${post.remainingQuota}/${post.totalQuota} left`}
              </span>
            )}
          </div>
          <h4 className="font-bold text-slate-900 text-xs group-hover:underline line-clamp-1">
            {displayTitle}
          </h4>
        </div>

        <div className="text-right shrink-0">
          <span className="font-mono font-bold text-emerald-800 text-xs block tabular-nums">
            {post.rewardAmount === 0
              ? lang === 'zh'
                ? '免費'
                : 'Free'
              : `NT$ ${post.rewardAmount}`}
          </span>
          <span className="text-[10px] font-mono text-slate-500 flex items-center justify-end gap-0.5 mt-0.5 tabular-nums">
            <Clock className="w-3 h-3" />
            {displayTime}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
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
                    className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{lang === 'zh' ? '重新上架' : 'Republish'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtendTime(post.id, 30)}
                    className="px-2 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-bold text-[11px] flex items-center gap-0.5 cursor-pointer transition-colors"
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
                    className="px-2 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg font-bold text-[11px] flex items-center gap-0.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{lang === 'zh' ? 'NT$10 加價' : '+NT$10'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtendTime(post.id, 30)}
                    className="px-2 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-bold text-[11px] flex items-center gap-0.5 cursor-pointer transition-colors"
                  >
                    <Clock className="w-3 h-3" />
                    <span>{lang === 'zh' ? '+30m' : '+30m'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onEditPost(post)}
                className="px-2 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Pencil className="w-3 h-3" />
                <span>{lang === 'zh' ? '編輯' : 'Edit'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onDeletePost(post)}
            className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>{lang === 'zh' ? '刪除' : 'Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  myPosts,
  receivedReviews,
  isAdmin = false,
  pendingReportsCount = 0,
  unreadNotificationsCount = 0,
  underReviewTaskIds,
  onOpenNotifications,
  onOpenAdminReview,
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
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [editNickname, setEditNickname] = useState<string>(currentUser.nickname || currentUser.name);
  const [editRealName, setEditRealName] = useState<string>(currentUser.realName || '');
  const [editMajorGrade, setEditMajorGrade] = useState<string>(
    currentUser.majorGrade || `${currentUser.department || ''}${currentUser.year ? ` ${currentUser.year}` : ''}`.trim()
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

  const displayDepartment = useAutoTranslateText(currentUser.majorGrade || currentUser.department, lang);
  const displayYear = useAutoTranslateText(currentUser.majorGrade ? '' : currentUser.year, lang);
  const displayDormLocation = useAutoTranslateLocation(
    currentUser.dormLocation,
    lang,
    currentUser.dormLocationEn
  );
  const displayBio = useAutoTranslateText(currentUser.bio, lang);
  const displayTutorSkills = useAutoTranslateArray(currentUser.canTutorSubjects, lang);
  const displayFollowedTags = useAutoTranslateArray(currentUser.subscribedTags, lang);

  const handleOpenEdit = () => {
    setEditNickname(currentUser.nickname || currentUser.name);
    setEditRealName(currentUser.realName || '');
    setEditMajorGrade(
      currentUser.majorGrade || `${currentUser.department || ''}${currentUser.year ? ` ${currentUser.year}` : ''}`.trim()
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
    setIsEditingProfile(true);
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
    const cleanReal = editRealName.trim() || currentUser.realName || cleanNick;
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
      realName: cleanReal,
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
    setIsEditingProfile(false);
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

  return (
    <div className="space-y-4 pb-24 text-xs">
      {/* Unread System Notifications Alert Banner */}
      {unreadNotificationsCount > 0 && onOpenNotifications && (
        <div className="bg-rose-50 border border-rose-200 text-rose-950 rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-rose-700" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-xs truncate">
                {lang === 'zh'
                  ? `您有 ${unreadNotificationsCount} 則未讀系統通知`
                  : `You have ${unreadNotificationsCount} unread system notification(s)`}
              </p>
              <p className="text-[11px] text-rose-700 truncate">
                {lang === 'zh'
                  ? '包含裁決與平台安全通知，請點擊右側查看'
                  : 'Includes resolution & safety updates'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold text-[11px] cursor-pointer shrink-0"
          >
            {lang === 'zh' ? '立即查看' : 'View'}
          </button>
        </div>
      )}

      {/* Admin Console Entry (ONLY visible for whitelisted Admin emails) */}
      {isAdmin && onOpenAdminReview && (
        <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <span>{lang === 'zh' ? '🛡️ 案件審核後台' : '🛡️ Admin Review Console'}</span>
                {pendingReportsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold">
                    {pendingReportsCount} {lang === 'zh' ? '件待審' : 'pending'}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                {lang === 'zh'
                  ? '審核檢舉佐證截圖、聊天紀錄與 AI 違規風險評估'
                  : 'Review evidence screenshots, chat logs & AI risk summaries'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAdminReview}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs cursor-pointer shrink-0 transition-colors"
          >
            {lang === 'zh' ? '進入審核' : 'Open'}
          </button>
        </div>
      )}

      {/* Student Profile Card (Nickname + Real Name Dual-Track + Biological Sex) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={currentUser.avatar}
              alt={currentUser.nickname || currentUser.name}
              className="w-13 h-13 rounded-2xl object-cover border-2 border-emerald-600/30 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {currentUser.nickname || currentUser.name}
                </h2>
                <span className="font-mono text-slate-400 text-[11px]">{currentUser.studentId}</span>
                {currentUser.biologicalSex && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-stone-100 text-slate-800 border border-stone-300 inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5 text-slate-500" />
                    <span>
                      {currentUser.biologicalSex === 'female'
                        ? lang === 'zh'
                          ? '生理女'
                          : 'Female'
                        : lang === 'zh'
                          ? '生理男'
                          : 'Male'}
                    </span>
                  </span>
                )}
              </div>
              {currentUser.realName && (
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                  {lang === 'zh'
                    ? `本名：${currentUser.realName}（僅雙向解除匿名或宿區實名任務時顯示）`
                    : `Real Name: ${currentUser.realName} (shown only on mutual reveal)`}
                </p>
              )}
              <p className="text-slate-500 text-[11px] mt-0.5 truncate">
                {displayDepartment}
                {displayYear ? ` · ${displayYear}` : ''} · {displayDormLocation}
              </p>

              {/* Academic Badges (Double Major / Minor / Programs) */}
              {((currentUser.doubleMajors && currentUser.doubleMajors.length > 0) ||
                (currentUser.minors && currentUser.minors.length > 0) ||
                (currentUser.programs && currentUser.programs.length > 0)) && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {currentUser.doubleMajors?.map((dm) => (
                    <span
                      key={`dm_${dm}`}
                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-medium"
                    >
                      {lang === 'zh' ? `雙主修：${dm}` : `Double: ${dm}`}
                    </span>
                  ))}
                  {currentUser.minors?.map((mn) => (
                    <span
                      key={`mn_${mn}`}
                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-medium"
                    >
                      {lang === 'zh' ? `輔系：${mn}` : `Minor: ${mn}`}
                    </span>
                  ))}
                  {currentUser.programs?.map((pg) => (
                    <span
                      key={`pg_${pg}`}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-medium"
                    >
                      {pg}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-bold font-mono mt-1 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{currentUser.nccuEmail}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            {!isEditingProfile && (
              <button
                type="button"
                onClick={handleOpenEdit}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
              >
                <Pencil className="w-3 h-3" />
                <span>{lang === 'zh' ? '編輯資料' : 'Edit Profile'}</span>
              </button>
            )}
            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-bold">
              {lang === 'zh' ? '政大實名驗證' : 'VERIFIED'}
            </span>
          </div>
        </div>

        {/* Bio display */}
        {!isEditingProfile && displayBio && (
          <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2 leading-relaxed">
            {displayBio}
          </p>
        )}

        {/* Inline Editable Profile Form */}
        {isEditingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="pt-3 border-t border-slate-100 space-y-3 animate-in fade-in duration-150"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {lang === 'zh' ? '暱稱 (公開顯示)' : 'Nickname (Public)'}
                </label>
                <input
                  type="text"
                  required
                  value={editNickname}
                  onChange={(e) => setEditNickname(e.target.value)}
                  placeholder="輸入校園暱稱"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {lang === 'zh' ? '真實姓名 (解除匿名時顯示)' : 'Real Name (Mutual Reveal)'}
                </label>
                <input
                  type="text"
                  required
                  value={editRealName}
                  onChange={(e) => setEditRealName(e.target.value)}
                  placeholder="輸入真實姓名"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                />
              </div>
            </div>

            {/* Locked Biological Sex (Read-Only + Admin Change Request) */}
            <div className="p-3 bg-stone-100/90 border border-stone-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-slate-600 shrink-0" />
                  <div>
                    <span className="text-[11px] font-bold text-slate-800 block">
                      {lang === 'zh' ? '生理性別（已鎖定）' : 'Biological Sex (Locked)'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {lang === 'zh'
                        ? '為維護宿舍任務安全，不可自行更改'
                        : 'Locked for dorm safety; cannot be self-edited'}
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-slate-900 font-bold text-xs">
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
                  className="text-[11px] font-bold text-slate-700 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                >
                  {lang === 'zh' ? '申請變更（聯絡管理員）' : 'Request Change (Contact Admin)'}
                </button>
              )}
            </div>

            {/* Academic Background Editing (Clean text Major + Collapsible Chips) */}
            <div className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/90 space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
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
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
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
                        onClick={() =>
                          setActiveAcademicField(isActive ? null : btn.id)
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {lang === 'zh' ? btn.zh : btn.en}
                        {btn.count > 0 ? ` (${btn.count})` : ''}
                      </button>
                    );
                  })}
                </div>

                {activeAcademicField === 'doubleMajor' && (
                  <div className="flex gap-1.5 animate-in fade-in duration-150">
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
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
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
                      className="px-2.5 py-1.5 bg-slate-900 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      +
                    </button>
                  </div>
                )}

                {activeAcademicField === 'minor' && (
                  <div className="flex gap-1.5 animate-in fade-in duration-150">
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
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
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
                      className="px-2.5 py-1.5 bg-slate-900 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      +
                    </button>
                  </div>
                )}

                {activeAcademicField === 'program' && (
                  <div className="space-y-1.5 animate-in fade-in duration-150">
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
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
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
                        className="px-2.5 py-1.5 bg-slate-900 disabled:opacity-40 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {PROGRAM_SUGGESTIONS.filter((s) => !editPrograms.includes(s)).map(
                        (sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => setEditPrograms([...editPrograms, sug])}
                            className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-300 text-[10px] cursor-pointer"
                          >
                            + {sug}
                          </button>
                        )
                      )}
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
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-800 text-[11px]"
                      >
                        <span className="text-[10px] text-slate-500 font-semibold">
                          {lang === 'zh' ? '[雙主修]' : '[2nd]'}
                        </span>
                        <span>{dm}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditDoubleMajors(editDoubleMajors.filter((x) => x !== dm))
                          }
                          className="text-slate-400 hover:text-slate-800 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    {editMinors.map((mn) => (
                      <span
                        key={`mn-${mn}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-800 text-[11px]"
                      >
                        <span className="text-[10px] text-slate-500 font-semibold">
                          {lang === 'zh' ? '[輔系]' : '[Minor]'}
                        </span>
                        <span>{mn}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditMinors(editMinors.filter((x) => x !== mn))
                          }
                          className="text-slate-400 hover:text-slate-800 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    {editPrograms.map((pg) => (
                      <span
                        key={`pg-${pg}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]"
                      >
                        <span className="text-[10px] text-emerald-700 font-semibold">
                          {lang === 'zh' ? '[學程]' : '[Prog]'}
                        </span>
                        <span>{pg}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditPrograms(editPrograms.filter((x) => x !== pg))
                          }
                          className="text-emerald-700 hover:text-slate-900 cursor-pointer"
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
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {lang === 'zh' ? '常駐活動區域' : 'Frequent Area'}
                </label>
                <input
                  type="text"
                  value={editDormLocation}
                  onChange={(e) => setEditDormLocation(e.target.value)}
                  placeholder="例如：莊敬外舍、總圖、自強十舍"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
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
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'zh' ? '自我介紹簡述 (選填)' : 'Short Bio (Optional)'}
              </label>
              <textarea
                rows={2}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="簡單介紹你的出沒時段、專長或平常可以幫忙的事項..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="px-3.5 py-1.5 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{lang === 'zh' ? '儲存個人資料' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Metric Badges */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-50 p-2.5 rounded-xl">
            <span className="text-slate-400 text-[10px] block">
              {lang === 'zh' ? '信任指數' : 'Trust Score'}
            </span>
            <span className="text-base font-bold font-mono text-emerald-800 tabular-nums">
              {currentUser.trustScore}
            </span>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-xl">
            <span className="text-slate-400 text-[10px] block">
              {lang === 'zh' ? '平均星等' : 'Avg Rating'}
            </span>
            <span className="text-base font-bold font-mono text-amber-600 tabular-nums">
              {avgStarRating ? `★ ${avgStarRating}` : '—'}
            </span>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-xl">
            <span className="text-slate-400 text-[10px] block">
              {lang === 'zh' ? '互助次數' : 'Help Count'}
            </span>
            <span className="text-base font-bold font-mono text-slate-900 tabular-nums">
              {currentUser.helpCount} {lang === 'zh' ? '次' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Received Mutual Reviews Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
            <span>{lang === 'zh' ? '互助評價紀錄' : 'Received Reviews'}</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-600 font-semibold">
            {avgStarRating ? `★ ${avgStarRating} · ` : ''}
            {receivedReviews.length} {lang === 'zh' ? '則評價' : 'reviews'}
          </span>
        </div>

        {receivedReviews.length === 0 ? (
          <div className="p-4 bg-slate-50 rounded-xl text-center text-slate-400 text-[11px]">
            {lang === 'zh'
              ? '尚無評價紀錄。完成校園任務與互助並獲好評即可累積信任指數！'
              : 'No reviews yet. Complete campus orders to earn trust points!'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {receivedReviews.map((rev) => (
              <ReceivedReviewCard key={rev.id} rev={rev} lang={lang} />
            ))}
          </div>
        )}
      </div>

      {/* Free-text Tutoring / Skills Input */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-emerald-700" />
              <span>
                {lang === 'zh' ? '欲認證輔導項目 / 專長能力' : 'Tutoring & Skills'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === 'zh'
                ? '自由輸入任何學科、檢定或實作技能；可另行上傳修課證明截圖加強信任度。'
                : 'Type any subject, certificate, or skill. Upload transcript proof optionally.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTranscriptVerify}
            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold cursor-pointer shrink-0 text-[11px] flex items-center gap-1 border border-slate-200"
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
                ? '自由輸入項目（如：微積分(甲)、日文 N1 檢定、羽球陪練）'
                : 'e.g. Calculus, JLPT N1, Badminton coaching...'
            }
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!newSkillText.trim()}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1 shrink-0"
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
                className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-1 rounded-full text-[11px] font-medium"
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>{displayTutorSkills[idx] ?? sub}</span>
                <button
                  type="button"
                  onClick={() => onRemoveTutorSkill(sub)}
                  className="text-emerald-700 hover:text-rose-600 rounded-full p-0.5 cursor-pointer transition-colors"
                  title={lang === 'zh' ? '移除此項目' : 'Remove'}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Editable Followed Tags */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-slate-900">
            <Bell className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-bold">
              {lang === 'zh' ? '我的追蹤標籤' : 'Followed Tags'}
            </h3>
          </div>
          <span className="text-[10px] text-emerald-700 font-medium">
            {lang === 'zh' ? '即時同步大廳「追蹤推薦」' : 'Syncs with Feed'}
          </span>
        </div>

        <form onSubmit={handleSubmitTag} className="flex items-center gap-2">
          <input
            type="text"
            value={newTagText}
            onChange={(e) => setNewTagText(e.target.value)}
            placeholder={
              lang === 'zh'
                ? '+ 新增追蹤標籤（如：#法學院便當、#女宿衛生棉）'
                : '+ Add followed tag (e.g. #Leftovers, #Economics)...'
            }
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-700 focus:bg-white"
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
                className="inline-flex items-center gap-1 bg-slate-900 text-white pl-3 pr-1.5 py-1 rounded-full text-[11px] font-mono font-medium"
              >
                <span>{displayFollowedTags[idx] ?? tag}</span>
                <button
                  type="button"
                  onClick={() => onRemoveFollowedTag(tag)}
                  className="p-0.5 rounded-full text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer transition-colors"
                  title={lang === 'zh' ? '移除追蹤' : 'Unfollow tag'}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* My Published Tasks & Full Edit/Delete Management */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4 text-emerald-700" />
            <span>
              {lang === 'zh'
                ? `我的發布紀錄 (${myPosts.length})`
                : `My Published Tasks (${myPosts.length})`}
            </span>
          </h3>
          <span className="text-[11px] text-slate-400">
            {lang === 'zh' ? '編輯、刪除、加價與延時' : 'Edit, Delete & Manage'}
          </span>
        </div>

        {myPosts.length === 0 ? (
          <div className="p-5 bg-slate-50 rounded-xl text-center text-slate-400 text-xs">
            {lang === 'zh' ? '尚未發布任何校園任務' : 'No published tasks yet.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {myPosts.map((post) => (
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
          </div>
        )}
      </div>

      {/* Preferred Payment Methods */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-emerald-700" />
            <span>{lang === 'zh' ? '偏好收付款方式' : 'Preferred Payment Methods'}</span>
          </h3>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {(currentUser.boundPaymentGateways.length > 0
            ? currentUser.boundPaymentGateways
            : ['cash_meetup']
          ).map((gate) => (
            <span
              key={gate}
              className="px-3 py-1 bg-slate-100 text-slate-800 rounded-lg font-mono font-semibold text-[11px]"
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
            ? '採用面交現金或轉帳後雙方於聊天室確認，不儲存銀行或第三方金流密碼。'
            : 'Offline cash or bank transfer confirmed directly by both students in chat.'}
        </p>
      </div>

      {/* Optional PWA Install Card */}
      {!isInstalled && onOpenPwaGuide && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-slate-900 truncate">
                {lang === 'zh' ? '📲 加到手機／iPad 主畫面' : '📲 Add to Home Screen'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {lang === 'zh'
                  ? '安裝為獨立 PWA App，獲得全螢幕快速體驗'
                  : 'Install standalone app on iOS / Android'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPwaGuide}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-[11px] cursor-pointer shrink-0"
          >
            {lang === 'zh' ? '查看安裝教學' : 'Install Guide'}
          </button>
        </div>
      )}

      {/* Logout */}
      <div className="pt-2">
        <button
          onClick={onLogout}
          className="w-full py-3 bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 rounded-2xl font-bold text-xs transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>
            {lang === 'zh'
              ? '登出帳號（返回政大學生登入驗證）'
              : 'Log Out (Return to NCCU Sign-In)'}
          </span>
        </button>
      </div>

      {/* Biological Sex Change Request Modal */}
      {showSexChangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitSexChange}
            className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-slate-600" />
                <span>{lang === 'zh' ? '申請變更生理性別' : 'Request Biological Sex Change'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowSexChangeModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed bg-stone-100 border border-stone-200 rounded-xl p-3">
              {lang === 'zh'
                ? '為維護宿區任務安全，生理性別一經註冊即鎖定。若註冊時誤選，請說明原因提交管理員人工覆核。'
                : 'Biological sex is locked after registration for dorm safety. Submit a reason if you selected it by mistake.'}
            </p>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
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
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSexChangeModal(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSubmittingSexChange || !sexChangeReason.trim()}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingSexChange ? '...' : lang === 'zh' ? '送出申請' : 'Submit Request'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
